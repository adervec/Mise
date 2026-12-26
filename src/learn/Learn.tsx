import { useState } from "react";
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { itemById } from "@/data/catalog";
import { t } from "@/i18n";
import { COURSE, LESSONS, type Lesson } from "./course";
import { GLOSSARY, type Term } from "./glossary";
import { listen, setRead, useStudy, type Entry } from "./study";

const lessonKey = (l: Lesson) => "lesson:" + l.id;
const termKey = (g: Term) => "term:" + g.term;
const lessonEntry = (l: Lesson): Entry => ({ key: lessonKey(l), label: l.title, text: [l.title + ".", ...l.body, "Try it. " + l.tryIt].join(" ") });
const termEntry = (g: Term): Entry => ({ key: termKey(g), label: g.term, text: `${g.term}${g.aka ? `, also known as ${g.aka}` : ""}. ${g.def}` });

export default function Learn() {
  return (
    <div className="wrap learn">
      <Routes>
        <Route index element={<Course />} />
        <Route path="glossary" element={<Glossary />} />
        <Route path=":id" element={<LessonPage />} />
      </Routes>
    </div>
  );
}

function Head({ title, on }: { title: string; on: "course" | "glossary" }) {
  return (
    <>
      <div className="learn-row learn-top">
        <Link className="text-btn" to="/">← {t("Browse")}</Link>
        <Link className={"chip" + (on === "course" ? " active" : "")} to="/learn">{t("Course")}</Link>
        <Link className={"chip" + (on === "glossary" ? " active" : "")} to="/learn/glossary">{t("Glossary")}</Link>
      </div>
      <div className="detail-head"><h2>{title}</h2></div>
    </>
  );
}

function ListenUnread({ entries }: { entries: Entry[] }) {
  return (
    <>
      <button className="btn-primary" disabled={!entries.length} onClick={() => listen(entries)}>{t("Listen to unread")}</button>
      <span className="count" aria-live="polite">{entries.length ? t("{n} unread", { n: entries.length }) : t("All caught up.")}</span>
    </>
  );
}

function ReadToggle({ k }: { k: string }) {
  const on = useStudy((s) => !!s.read[k]);
  return <button className="text-btn" onClick={() => setRead(k, on ? null : "tap")}>{on ? t("Mark as unread") : t("Mark as read")}</button>;
}

function Course() {
  const read = useStudy((s) => s.read);
  return (
    <>
      <Head title={t("Learn to cook")} on="course" />
      <div className="learn-row"><ListenUnread entries={LESSONS.filter((l) => !read[lessonKey(l)]).map(lessonEntry)} /></div>
      {COURSE.map((u) => (
        <section key={u.title}>
          <h3 className="learn-h">{u.title}</h3>
          <div className="lesson-grid">
            {u.lessons.map((l) => (
              <Link key={l.id} className="lesson-tile" to={`/learn/${l.id}`}>
                <span>{l.title}</span>
                {read[lessonKey(l)] && <span role="img" aria-label={t("Done")}>✓</span>}
              </Link>
            ))}
          </div>
        </section>
      ))}
      <footer><div className="ornament">Mise</div></footer>
    </>
  );
}

function ItemLinks({ title, ids }: { title: string; ids: string[] }) {
  return (
    <section>
      <h3 className="learn-h">{title}</h3>
      <div className="lesson-grid">
        {ids.map((id) => itemById.get(id)).map((it) => it && <Link key={it.id} className="lesson-tile" to={`/i/${it.id}`}>{it.title}</Link>)}
      </div>
    </section>
  );
}

function LessonPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const at = LESSONS.findIndex((l) => l.id === id);
  const l = LESSONS[at];
  if (!l) return <><Head title={t("Learn to cook")} on="course" /><div className="empty">{t("Not found.")}</div></>;
  const next = LESSONS[at + 1];
  return (
    <>
      <Head title={l.title} on="course" />
      <div className="learn-row">
        <button className="btn-primary" onClick={() => listen([lessonEntry(l)])}>{t("Listen")}</button>
        <ReadToggle k={lessonKey(l)} />
      </div>
      <div key={l.id} className="recipe-body" data-clamp style={{ paddingBottom: 0 }}>
        {l.body.map((p) => <p key={p}>{p}</p>)}
      </div>
      <div className="recipe-body" style={{ padding: 0 }}>
        <div className="callout"><b>{t("Try it")}</b><br />{l.tryIt}</div>
      </div>
      <h3 className="learn-h">{t("Words to know")}</h3>
      <div className="learn-row">
        {l.terms.map((w) => <Link key={w} className="chip" to={`/learn/glossary?q=${encodeURIComponent(w)}`}>{w}</Link>)}
      </div>
      <ItemLinks title={t("Cook these")} ids={l.practice} />
      <ItemLinks title={t("Go deeper")} ids={l.more} />
      {next && (
        <div className="learn-row learn-next">
          {/* reaching the end and moving on counts as reading it */}
          <button className="btn-primary" onClick={() => { setRead(lessonKey(l), "tap"); navigate(`/learn/${next.id}`); }}>{t("Next lesson")}: {next.title}</button>
        </div>
      )}
      <footer><div className="ornament">Mise</div></footer>
    </>
  );
}

function Glossary() {
  const read = useStudy((s) => s.read);
  const [params, setParams] = useSearchParams();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const q = params.get("q") ?? "";
  const needle = q.trim().toLowerCase();
  // a term match beats a mention in someone else's definition
  const rank = (g: Term) => { const n = `${g.term} ${g.aka ?? ""}`.toLowerCase(); return n.startsWith(needle) ? 0 : n.includes(needle) ? 1 : 2; };
  const hit = (g: Term) => !needle || `${g.term} ${g.aka ?? ""} ${g.def}`.toLowerCase().includes(needle);
  const all = GLOSSARY.flatMap((c) => c.terms).filter(hit);
  const unread = all.filter((g) => !read[termKey(g)]).map(termEntry);
  const shown = (terms: Term[]) => terms.filter((g) => hit(g) && (!unreadOnly || !read[termKey(g)]));

  const row = (g: Term) => (
    <div className="term" key={g.term}>
      <div>
        <h4>{g.term}{g.aka && <small> · {g.aka}</small>}</h4>
        <p>{g.def}</p>
      </div>
      <ReadToggle k={termKey(g)} />
    </div>
  );
  const matches = needle ? shown(all).sort((a, b) => rank(a) - rank(b)) : [];

  return (
    <>
      <Head title={t("Glossary")} on="glossary" />
      <div className="learn-row">
        <ListenUnread entries={shuffle ? unread.map((e) => [Math.random(), e] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]) : unread} />
        <button className={"chip" + (shuffle ? " active" : "")} aria-pressed={shuffle} onClick={() => setShuffle(!shuffle)}>{t("Shuffle")}</button>
        <button className={"chip" + (unreadOnly ? " active" : "")} aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>{t("Unread only")}</button>
      </div>
      <input
        className="learn-search"
        type="search"
        enterKeyHint="search"
        placeholder={t("Search the glossary")}
        aria-label={t("Search the glossary")}
        value={q}
        onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
      />
      {needle
        ? matches.length ? matches.map(row) : <div className="empty">{t("No matches. Try clearing a filter.")}</div>
        : GLOSSARY.map((c) => {
            const terms = shown(c.terms);
            const left = c.terms.filter((g) => !read[termKey(g)]).length;
            return terms.length > 0 && (
              <details key={c.title} className="term-group">
                <summary><span>{c.title}</span><small>{left ? t("{n} unread", { n: left }) : "✓"}</small></summary>
                {terms.map(row)}
              </details>
            );
          })}
      <footer><div className="ornament">Mise</div></footer>
    </>
  );
}
