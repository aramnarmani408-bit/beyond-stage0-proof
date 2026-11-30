// Office Phase 1 (JD35): document exports + the «سند یې کړه» upgrade.
// Export names are honest: .md is Markdown, .html is a web page (it
// prints to PDF from the browser) — never "Word". No inner markup,
// no fetch, no eval, no window object., no backticks.
function officeDocFromText(text) {
  var blocks = [], lines = String(text || "").split("\n");
  var pre = [["### ", "h3", 4], ["## ", "h2", 3], ["# ", "h1", 2], ["> ", "quote", 2], ["- ", "ul", 2], ["• ", "ul", 2]];
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i].trim();
    if (!ln) continue;
    var done = false;
    for (var j = 0; j < pre.length; j++) {
      if (ln.indexOf(pre[j][0]) === 0) { blocks.push(officeDocBlock(pre[j][1], ln.slice(pre[j][2]))); done = true; break; }
    }
    if (done) continue;
    if (/^\d+\. /.test(ln)) blocks.push(officeDocBlock("ol", ln.replace(/^\d+\. /, "")));
    else blocks.push(officeDocBlock("p", ln.replace(/\*\*/g, "")));
  }
  return officeDocNew("", blocks.slice(0, 50));
}
function officeDocMarkMd(m, t) {
  var s = t;
  if (m.u) s = "__" + s + "__";
  if (m.i) s = "*" + s + "*";
  if (m.b) s = "**" + s + "**";
  return s;
}
function officeDocToMd(art) {
  var out = "# " + (art.title || "") + "\n\n", blocks = art.data.blocks || [];
  var pre = { h1: "# ", h2: "## ", h3: "### ", ul: "- ", quote: "> " };
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i], t = officeDocMarkMd(officeDocMarksOf(b.marks), b.text || "");
    if (pre[b.k]) out += pre[b.k] + t + "\n" + ((b.k === "ul") ? "" : "\n");
    else if (b.k === "ol") out += (i + 1) + ". " + t + "\n";
    else if (b.k === "code" || b.k === "math") out += "    " + (b.text || "").split("\n").join("\n    ") + "\n\n";
    else out += t + "\n\n";
  }
  return out;
}
function officeDocEsc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function officeDocToHtml(art) {
  var out = "<!DOCTYPE html><html lang=\"ps\" dir=\"rtl\"><head><meta charset=\"utf-8\"><title>" + officeDocEsc(art.title) + "</title></head><body><h1>" + officeDocEsc(art.title) + "</h1>", blocks = art.data.blocks || [];
  var tag = { h1: "h1", h2: "h2", h3: "h3", quote: "blockquote", p: "p" };
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i], m = officeDocMarksOf(b.marks), t = officeDocEsc(b.text);
    if (m.b) t = "<b>" + t + "</b>";
    if (m.i) t = "<i>" + t + "</i>";
    if (m.u) t = "<u>" + t + "</u>";
    if (m.c) t = "<span style=\"color:" + m.c + "\">" + t + "</span>";
    if (m.hl) t = "<mark>" + t + "</mark>";
    if (tag[b.k]) out += "<" + tag[b.k] + ">" + t + "</" + tag[b.k] + ">";
    else if (b.k === "ul") out += "<ul><li>" + t + "</li></ul>";
    else if (b.k === "ol") out += "<ol><li>" + t + "</li></ol>";
    else out += "<pre>" + officeDocEsc(b.text) + "</pre>";
  }
  return out + "</body></html>";
}
