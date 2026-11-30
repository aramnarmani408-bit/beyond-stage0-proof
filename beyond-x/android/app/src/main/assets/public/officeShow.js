// Office Phase 1 (JD35): dispatcher + anchor + hook. Office boxes
// PERSIST in the chat like messages (they are documents — LAE boxes
// are removed by laeHideAll on the next answer, office boxes are
// not). The box id is "office-" + artifact id. The anchor is the
// nearest preceding "msg ai" text + occurrence index. Upgrades +
// re-attach are officeShowX.js. No inner markup, no fetch, no eval.
function officeChatArea() {
  if (typeof document === "undefined" || !document.getElementById) return null;
  return document.getElementById("chatArea");
}
function officeIsAiMsg(el) {
  return el && el.className && (el.className === "msg ai" || el.className.indexOf("msg ai") !== -1);
}
function officeChildIdx(el) {
  var area = officeChatArea();
  if (!area) return -1;
  var kids = area.children;
  for (var i = 0; i < kids.length; i++) if (kids[i] === el) return i;
  return -1;
}
function officeInsertAfter(el, node) {
  var area = officeChatArea();
  if (!area) return;
  var idx = officeChildIdx(el), kids = area.children;
  area.insertBefore(node, (idx >= 0 && kids[idx + 1]) ? kids[idx + 1] : null);
}
// Anchor of a box: nearest preceding "msg ai" + occurrence index.
function officeAnchorOf(box) {
  var area = officeChatArea();
  if (!area) return { anchor: "", anchorIdx: 0 };
  var kids = area.children, bi = officeChildIdx(box);
  if (bi < 0) return { anchor: "", anchorIdx: 0 };
  for (var j = bi - 1; j >= 0; j--) {
    if (!officeIsAiMsg(kids[j])) continue;
    var text = kids[j].textContent || "", idx = 0;
    for (var k = 0; k < j; k++) if (officeIsAiMsg(kids[k]) && (kids[k].textContent || "") === text) idx++;
    return { anchor: text, anchorIdx: idx };
  }
  return { anchor: "", anchorIdx: 0 };
}
function officeAnchorFind(anchor, anchorIdx) {
  var area = officeChatArea();
  if (!area) return null;
  var kids = area.children, seen = 0;
  for (var i = 0; i < kids.length; i++) {
    if (!officeIsAiMsg(kids[i]) || (kids[i].textContent || "") !== anchor) continue;
    if (seen === anchorIdx) return kids[i];
    seen++;
  }
  return null;
}
function officeRenderInto(box, art) {
  if (art.type === "document") officeDocRender(box, art);
  else if (art.type === "table") officeTableRender(box, art);
  else if (art.type === "slides") officeDeckRender(box, art);
}
function officeShow(box, doing) {
  if (!box || !doing) return null;
  var type = doing.type, spec = doing.spec || {}, title = doing.title || spec.title || "";
  var data = null;
  if (type === "document" && officeDocValidSpec(spec)) data = officeDocNew(title, spec.blocks);
  else if (type === "table" && officeTableValidSpec(spec)) data = officeTableNew(title, spec.cols, spec.rows);
  else if (type === "slides" && officeDeckValidSpec(spec)) data = officeDeckNew(title, spec.slides, spec.videoRequested);
  if (!data) {
    if (typeof showToast === "function") showToast("سند سم نه دی — بیا هڅه وکړه");
    return null;
  }
  var anc = officeAnchorOf(box);
  var art = officeNew(type, title, data, (typeof AppState !== "undefined" && AppState.convId) || "", anc.anchor, anc.anchorIdx);
  if (!officeSave(art)) return null;
  box.id = "office-" + art.id;
  officeRenderInto(box, art);
  return art;
}
// Upgrades + re-attach are officeShowX.js.
// askBeyond-wrap entry: true when office handled the question.
function officeHook(q) {
  if (typeof officeCommand === "function") return officeCommand(q);
  return false;
}
