// Office Phase 1 (JD35): Pashto chat commands. A question (ends in
// ؟/? or has څه/ولې/څنګه/کله/چېرې) is NOT a command — it falls through
// to the gateway. «بېرته» routes to office ONLY when no theme words
// are present (بګراونډ/رنګ/فونټ/غږ). «دفتر»+«جوړ» and «نوی سند/
// جدول/سلایډ» are CONTENT commands (gateway, Phase 2) — Phase 1
// answers honestly that it cannot create one yet. Apply + the real
// officeCommand are officeEditX.js. No inner markup, no fetch, no eval.
var OFFICE_THEME_WORDS = ["بګراونډ", "رنګ", "فونټ", "غږ"];
var OFFICE_COLOR_WORDS = [["شین", "#2C67C5"], ["زرغون", "#16A34A"], ["سور", "#DC2626"], ["نارنجي", "#EA580C"], ["ارغواني", "#7C3AED"], ["تور", "#0D0D0D"]];
function officeEditIsQuestion(q) {
  if (/[؟?]\s*$/.test(q)) return true;
  return /(څه|ولې|څنګه|کله|چېرې)/.test(q);
}
function officeEditHasTheme(q) {
  for (var i = 0; i < OFFICE_THEME_WORDS.length; i++) if (q.indexOf(OFFICE_THEME_WORDS[i]) !== -1) return true;
  return false;
}
// Returns {kind:"local"|"content"|"none", op, arg}.
function officeEditParse(q) {
  q = String(q || "").trim();
  if (!q || officeEditIsQuestion(q)) return { kind: "none" };
  if (q.indexOf("دفتر") !== -1 && q.indexOf("جوړ") !== -1) return { kind: "content", op: "create" };
  if (/نوی (سند|جدول|سلایډ)/.test(q)) return { kind: "content", op: "create" };
  if (q.indexOf("بېرته") !== -1 && !officeEditHasTheme(q)) return { kind: "local", op: "undo" };
  if (q.indexOf("خوندي کړه") !== -1) return { kind: "local", op: "save" };
  if (q.indexOf("کاپي کړه") !== -1) return { kind: "local", op: "copy" };
  if (q.indexOf("چاپ کړه") !== -1) return { kind: "local", op: "print" };
  if (q.indexOf("صادر") !== -1) {
    var fmt = "md";
    if (q.indexOf(".csv") !== -1 || q.indexOf("csv") !== -1) fmt = "csv";
    else if (q.indexOf(".json") !== -1 || q.indexOf("json") !== -1) fmt = "json";
    else if (q.indexOf(".html") !== -1 || q.indexOf("html") !== -1) fmt = "html";
    return { kind: "local", op: "export", arg: fmt };
  }
  if (q.indexOf("بولډ") !== -1 || q.indexOf("ټینګ") !== -1) return { kind: "local", op: "mark", arg: "b" };
  if (q.indexOf("ایټالیک") !== -1) return { kind: "local", op: "mark", arg: "i" };
  if (q.indexOf("انډرلاین") !== -1) return { kind: "local", op: "mark", arg: "u" };
  if (q.indexOf("روښانه") !== -1) return { kind: "local", op: "mark", arg: "hl" };
  if (q.indexOf("سرلیک ۳") !== -1) return { kind: "local", op: "kind", arg: "h3" };
  if (q.indexOf("سرلیک ۲") !== -1) return { kind: "local", op: "kind", arg: "h2" };
  if (q.indexOf("سرلیک") !== -1) return { kind: "local", op: "kind", arg: "h1" };
  if (q.indexOf("شمېرلی لیست") !== -1 || q.indexOf("نمبر لیست") !== -1) return { kind: "local", op: "kind", arg: "ol" };
  if (q.indexOf("لیست") !== -1) return { kind: "local", op: "kind", arg: "ul" };
  if (q.indexOf("قطار ور اضافه کړه") !== -1) return { kind: "local", op: "addRow" };
  if (q.indexOf("کالم ور اضافه کړه") !== -1) return { kind: "local", op: "addCol" };
  if (q.indexOf("مجموع") !== -1) return { kind: "local", op: "totals" };
  if (q.indexOf("بل سلایډ") !== -1) return { kind: "local", op: "next" };
  if (q.indexOf("مخکېنی سلایډ") !== -1) return { kind: "local", op: "prev" };
  if (q.indexOf("سلایډ ور اضافه کړه") !== -1) return { kind: "local", op: "addSlide" };
  if (q.indexOf("نقطه ور اضافه کړه") !== -1) return { kind: "local", op: "addBullet" };
  if (q.indexOf("وړاندې کړه") !== -1) return { kind: "local", op: "present" };
  if (q.indexOf("بلاک ور اضافه کړه") !== -1) return { kind: "local", op: "addBlock" };
  for (var i = 0; i < OFFICE_COLOR_WORDS.length; i++) {
    if (q.indexOf(OFFICE_COLOR_WORDS[i][0]) !== -1 && (q.indexOf("سند") !== -1 || q.indexOf("متن") !== -1 || q.indexOf("بلاک") !== -1))
      return { kind: "local", op: "color", arg: OFFICE_COLOR_WORDS[i][1] };
  }
  return { kind: "none" };
}
function officeLatest(convId) {
  var all = officeByConv(convId || (typeof AppState !== "undefined" ? AppState.convId : null));
  return all.length ? all[0] : null;
}
function officeEditBox(art) {
  if (typeof document === "undefined" || !document.getElementById) return null;
  return document.getElementById("office-" + art.id);
}
function officeEditRender(art) {
  var box = officeEditBox(art);
  if (!box) return;
  if (art.type === "document") officeDocRender(box, art);
  else if (art.type === "table") officeTableRender(box, art);
  else if (art.type === "slides") officeDeckRender(box, art);
}
