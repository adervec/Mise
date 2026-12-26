import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { t } from "@/i18n";
import { skip, stop, togglePause, useStudy } from "./study";

/** The listening bar. It lives in the app shell so the voice carries on while you browse. */
export default function PodBar() {
  const { queue, idx, paused, failed } = useStudy();
  const { pathname } = useLocation();
  const cooking = pathname.endsWith("/cook");
  // cooking has its own voice and controls, so listening gives way to it
  useEffect(() => { if (cooking) stop(); }, [cooking]);

  if (failed)
    return (
      <div className="pod-bar" role="alert">
        <span className="pod-now">{t("Speech is not available in this browser.")}</span>
        <button className="text-btn" onClick={() => useStudy.setState({ failed: false })}>{t("Close")}</button>
      </div>
    );
  if (!queue.length) return null;
  return (
    <div className="pod-bar" role="region" aria-label={t("Listen")}>
      <span className="pod-now">
        <b>{queue[idx].label}</b> <small>{idx + 1} / {queue.length}</small>
      </span>
      <button className="text-btn" onClick={togglePause}>{paused ? t("Play") : t("Pause")}</button>
      <button className="text-btn" onClick={skip}>{t("Skip")}</button>
      <button className="text-btn" onClick={stop}>{t("Stop")}</button>
    </div>
  );
}
