// Office Phase 1 (JD35): living document core. Marks are PER BLOCK
// in v1 (bold/italic/underline/1 of 6 colors/highlight) as style +
// dataset — never child elements, so the structure reads back exactly.
// Paste is plain text only. Block elements + toolbar are officeDocX.js;
// exports + the upgrade are officeDocY.js. No inner markup, no fetch,
// no eval, no window object., no backticks.
var OFFICE_COLORS = ["#2C67C5", "#16A34A", "#DC2626", "#EA580C", "#7C3AED", "#0D0D0D"];
var OFFICE_DOC_KINDS = ["p", "h1", "h2", "h3", "ul", "ol", "quote", "code", "math"];
function officeDocNew(title, blocks) {
  return { title: String(title || "").slice(0, 200), blocks: (blocks || []).slice(0, 50) };
}
function officeDocBlock(k, text, marks) {
  return { k: OFFICE_DOC_KINDS.indexOf(k) !== -1 ? k : "p", text: String(text || "").slice(0, 5000),
    marks: marks || { b: false, i: false, u: false, c: null, hl: false } };
}
function officeDocValidSpec(s) {
  if (!s || typeof s !== "object" || typeof s.title !== "string" || s.title.length > 200) return false;
  if (!Array.isArray(s.blocks) || s.blocks.length > 50) return false;
  for (var i = 0; i < s.blocks.length; i++) { var b = s.blocks[i];
    if (!b || OFFICE_DOC_KINDS.indexOf(b.k) === -1 || typeof b.text !== "string" || b.text.length > 5000) return false; }
  return true;
}
function officeDocMarksOf(m) {
  return { b: !!(m && m.b), i: !!(m && m.i), u: !!(m && m.u),
    c: (m && OFFICE_COLORS.indexOf(m.c) !== -1) ? m.c : null, hl: !!(m && m.hl) };
}
function officeDocApplyMarks(el, m) {
  var k = officeDocMarksOf(m);
  var S = [["fontWeight", k.b && "bold"], ["fontStyle", k.i && "italic"], ["textDecoration", k.u && "underline"], ["color", k.c], ["background", k.hl && "#FEF08A"]];
  for (var i = 0; i < S.length; i++) el.style[S[i][0]] = S[i][1] || "";
  el.dataset.marks = JSON.stringify(k);
}
function officeDocReadMarks(el) {
  try { return officeDocMarksOf(JSON.parse(el.dataset.marks || "{}")); }
  catch (e) { return { b: false, i: false, u: false, c: null, hl: false }; }
}
function officeDocRead(box, art) {
  var blocks = [], els = officeDocBlockEls(box);
  for (var i = 0; i < els.length; i++) blocks.push(officeDocBlock(els[i].dataset.k, els[i].textContent || "", officeDocReadMarks(els[i])));
  if (blocks.length) art.data.blocks = blocks;
  for (var j = 0; j < box.children.length; j++) { var t = box.children[j];
    if (t.dataset && t.dataset.role === "title" && t.textContent) art.title = t.textContent.slice(0, 200); }
  return art.data;
}
function officeDocRender(box, art) {
  wsClear(box);
  box.dir = "rtl";
  var timer = null, dl = (typeof histDownload === "function") ? function (f, t) { officeMarkExport(art, f.split(".").pop()); histDownload(f, t); } : null;
  var onEdit = function () { if (timer) clearTimeout(timer); timer = setTimeout(function () { officeDocRead(box, art); officeSave(art); }, 500); };
  var title = document.createElement("div");
  title.dataset.role = "title";
  title.contentEditable = "true";
  title.dir = "rtl";
  title.textContent = art.title || "";
  title.style.fontWeight = "bold";
  title.addEventListener("input", onEdit);
  box.appendChild(title);
  var render = function () { officeDocRender(box, art); };
  if (typeof officeDocToolbar === "function") box.appendChild(officeDocToolbar(box, art, render));
  var blocks = art.data.blocks || [];
  for (var i = 0; i < blocks.length; i++) box.appendChild(officeDocBlockEl(blocks[i], i, onEdit));
  [["خوندي کړه", function () { officeDocRead(box, art); if (officeSave(art)) showToast("خوندي شو"); }],
    ["کاپي", function () { officeDocRead(box, art); officeDocCopy(officeDocToMd(art)); }],
    ["صادر .md", function () { officeDocRead(box, art); if (dl) dl(officeFileName(art, "md"), officeDocToMd(art)); }],
    ["صادر .html", function () { officeDocRead(box, art); if (dl) dl(officeFileName(art, "html"), officeDocToHtml(art)); }],
    ["چاپ", function () { officeDocRead(box, art); if (typeof print === "function") print(); }]].forEach(function (b) {
    box.appendChild(wsBtn(b[0], b[1]));
  });
  return box;
}
