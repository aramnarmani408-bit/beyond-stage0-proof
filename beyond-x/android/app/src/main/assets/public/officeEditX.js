// Office Phase 1 (JD35): apply a local command + the real
// officeCommand (replaces the lazyload6.js stub after load). Parser
// is officeEdit.js. No inner markup, no fetch, no eval, no window object.
function officeEditApply(art, cmd) {
  if (!art || !cmd) return null;
  var box = officeEditBox(art), data = art.data;
  if (cmd.op === "undo") {
    if (!officeUndo(art.id)) return "بېرته کېدای نشي — هېڅ بدلون نشته";
    var back = officeLoad(art.id);
    if (back) { art.data = back.data; art.rev = back.rev; art.title = back.title; }
    officeEditRender(art);
    return "بېرته شو";
  }
  if (cmd.op === "save") { officeSave(art); return "خوندي شو"; }
  if (cmd.op === "copy") {
    if (art.type === "document") officeDocCopy(officeDocToMd(art));
    else if (art.type === "table") officeDocCopy(officeTableToTsv(art));
    else officeDocCopy(officeDeckToOutline(art));
    return "کاپي شو";
  }
  if (cmd.op === "print") { if (typeof print === "function") print(); return "چاپ کېږي"; }
  if (cmd.op === "export") {
    if (typeof histDownload !== "function") return "صادرول نشته";
    var fmt = cmd.arg || "md", t = null;
    if (art.type === "document") t = fmt === "html" ? officeDocToHtml(art) : officeDocToMd(art);
    else if (art.type === "table") t = fmt === "csv" ? officeTableToCsv(art) : fmt === "json" ? officeToJson(art) : officeTableToMd(art);
    else t = fmt === "html" ? officeDeckToHtml(art) : officeDeckToJson(art);
    officeMarkExport(art, fmt);
    histDownload(officeFileName(art, fmt), t);
    return "صادر شو";
  }
  if (art.type === "table" && cmd.op === "addRow") { officeTableAddRow(data); officeSave(art); officeEditRender(art); return "قطار ور اضافه شو"; }
  if (art.type === "table" && cmd.op === "addCol") {
    if (!officeTableAddCol(data)) return "۸ کالمونه ډک شول";
    officeSave(art); officeEditRender(art); return "کالم ور اضافه شو";
  }
  if (art.type === "table" && cmd.op === "totals") { data.totals = !data.totals; officeSave(art); officeEditRender(art); return data.totals ? "مجموع وښودل شو" : "مجموع پټ شو"; }
  if (art.type === "slides" && cmd.op === "next") { data.idx = Math.min(data.slides.length - 1, data.idx + 1); officeSave(art); officeEditRender(art); return "بل سلایډ"; }
  if (art.type === "slides" && cmd.op === "prev") { data.idx = Math.max(0, data.idx - 1); officeSave(art); officeEditRender(art); return "مخکېنی سلایډ"; }
  if (art.type === "slides" && cmd.op === "addSlide") { data.slides.push(officeDeckSlide("", [])); data.idx = data.slides.length - 1; officeSave(art); officeEditRender(art); return "سلایډ ور اضافه شو"; }
  if (art.type === "slides" && cmd.op === "addBullet") {
    var sl = data.slides[data.idx];
    if (!sl) return null;
    sl.bullets.push(""); officeSave(art); officeEditRender(art); return "نقطه ور اضافه شوه";
  }
  if (art.type === "slides" && cmd.op === "present") { if (box) officeDeckPresent(box, art); return "وړاندې کېږي"; }
  if (art.type === "document" && (cmd.op === "mark" || cmd.op === "kind" || cmd.op === "color" || cmd.op === "addBlock")) {
    var idx = box ? officeDocFocusedIdx(box) : 0;
    var b = data.blocks[idx];
    if (!b) return null;
    if (cmd.op === "addBlock") { data.blocks.splice(idx + 1, 0, officeDocBlock("p", "")); officeSave(art); officeEditRender(art); return "بلاک ور اضافه شو"; }
    if (cmd.op === "mark") { b.marks = officeDocMarksOf(b.marks); b.marks[cmd.arg] = !b.marks[cmd.arg]; }
    else if (cmd.op === "kind") b.k = cmd.arg;
    else if (cmd.op === "color") { b.marks = officeDocMarksOf(b.marks); b.marks.c = (b.marks.c === cmd.arg) ? null : cmd.arg; }
    officeSave(art); officeEditRender(art);
    return "بدل شو";
  }
  return null;
}
function officeCommand(q) {
  var cmd = officeEditParse(q);
  if (cmd.kind === "content") {
    if (typeof addMessage === "function") addMessage("زه اوس په دې نسخه کې نوی دفتر نه شم جوړولی — یوازې هغه سندونه ژوندي کولای شم چې په ځواب کې دي. د نوي دفتر جوړول د gateway کار دی.", "ai");
    return true;
  }
  if (cmd.kind !== "local") return false;
  var art = officeLatest();
  if (!art) {
    if (typeof showToast === "function") showToast("لومړی یو سند یا جدول یا سلایډونه په ځواب کې وغواړه");
    return true;
  }
  var msg = officeEditApply(art, cmd);
  if (msg === null) {
    if (typeof showToast === "function") showToast("دا امر په دې سند نه کېږي");
    return true;
  }
  if (typeof showToast === "function") showToast(msg);
  return true;
}
