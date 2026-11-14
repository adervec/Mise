// House standard 22: catalogue HTML is outside text. Keep only the plain formatting tags the
// recipe bodies use, with no attributes but class, so nothing in the data can run script.
const KEEP = new Set(["H3", "H4", "H5", "P", "UL", "OL", "LI", "STRONG", "B", "EM", "I", "CODE", "DIV", "SPAN", "BR", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD"]);

export function safeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const walk = (el: Element) => {
    for (const c of [...el.children]) {
      if (!KEEP.has(c.tagName)) { c.replaceWith(...(/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE)$/.test(c.tagName) ? [] : [...c.childNodes])); continue; }
      for (const a of [...c.attributes]) if (a.name !== "class") c.removeAttribute(a.name);
      walk(c);
    }
  };
  // unwrapped children are re-walked by repeating until stable (unwrap can expose new elements)
  let prev = "";
  while (prev !== doc.body.innerHTML) { prev = doc.body.innerHTML; walk(doc.body); }
  return doc.body.innerHTML;
}
