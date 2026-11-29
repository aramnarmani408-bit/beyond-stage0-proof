// BEYOND X part #208 (full): lazy loader part 5 — moved functions +
// pre-load registrations. reopenWorkspace moved from universelib.js
// (at the push limit) and settingsPerms from settings2.js (same).
// The doc/filews/ornate registrations + universeDirect/isUniverseCap
// wraps live here so chat routing finds them before their groups
// load; the groups overwrite with the same values on load (docws2.js,
// filews2.js, ornate2.js). reopenWorkspace loads the group first and
// reopens after; math resume is new (it returned false before).
// Loads after lazyload4.js. No fetch, no inline HTML, no backticks, no
// window, no U+060C literal, no backslash-u escape, no load listener.
function reopenWorkspace() {
  var cap = workspaceState.capability;
  if (!cap) return false;
  if (cap === "school") { showPanel("school"); return true; }
  if (cap === "math") {
    lazyCap("universe", function (ok) { if (ok && typeof ppOpenMath === "function") ppOpenMath(); });
    return true;
  }
  var caps = ["islamic", "books", "images", "voice", "games", "polyglot", "programming", "mobile"];
  if (caps.indexOf(cap) !== -1) {
    lazyCap(cap, function (ok) {
      if (!ok) return;
      var b = {};
      if (typeof buildIslamicPanel === "function") b.islamic = buildIslamicPanel;
      if (typeof buildBooksPanel === "function") b.books = buildBooksPanel;
      if (typeof buildImagesPanel === "function") b.images = buildImagesPanel;
      if (typeof buildVoicePanel === "function") b.voice = buildVoicePanel;
      if (typeof buildGamesPanel === "function") b.games = buildGamesPanel;
      if (typeof buildLanguagePanel === "function") b.polyglot = buildLanguagePanel;
      if (typeof buildCodePanel === "function") b.programming = buildCodePanel;
      if (typeof buildMobilePanel === "function") b.mobile = buildMobilePanel;
      if (b[cap]) { b[cap](); showPanel(cap === "polyglot" ? "language" : cap === "programming" ? "code" : cap); }
    });
    return true;
  }
  if (isUniverseCap(cap)) {
    lazyCap(cap, function (ok) { if (ok && typeof universeResume === "function") universeResume(cap); });
    return true;
  }
  return false;
}
function settingsPerms() {
  var d = { microphone: "—", camera: "—", notifications: "—", "usage-stats": "—", accessibility: "—", "screen-capture": "—" };
  if (typeof mobilePerm !== "function" || mobilePerm._lazyStub) return Promise.resolve(d);
  return Promise.all(["microphone", "camera", "notifications"].map(function (n) { return mobilePerm(n); })).then(function (s) {
    d.microphone = s[0]; d.camera = s[1]; d.notifications = s[2];
    if (typeof mobileStatus === "function") ["usage-stats", "accessibility", "screen-capture"].forEach(function (c) { d[c] = mobileStatus(c); });
    return d;
  });
}
if (typeof CAPABILITIES !== "undefined") {
  CAPABILITIES.doc = { name: "سند", status: "available", stage: 12 };
  CAPABILITIES.filews = { name: "فایلونه", status: "available", stage: 12 };
  CAPABILITIES.ornate = { name: "ښکلی کتاب", status: "available", stage: 3 };
}
if (typeof UNIVERSE_TYPES !== "undefined") {
  UNIVERSE_TYPES.doc = { cap: "doc", panel: "doc", name: "سند" };
  UNIVERSE_TYPES.filews = { cap: "filews", panel: "filews", name: "فایلونه" };
  UNIVERSE_TYPES.ornate = { cap: "ornate", panel: "ornate", name: "ښکلی کتاب" };
  UNIVERSE_HINTS.doc = "سند ولیکئ او وګورئ او کاپي او صادر یې کړئ";
  UNIVERSE_HINTS.filews = "متن فایل وګوره او لټون وکړه";
  UNIVERSE_HINTS.ornate = "کتاب په ښکلي کتاب کې ولوله";
}
var _lzDirect = universeDirect;
universeDirect = function (q) {
  q = q || "";
  if (q.indexOf("سند") !== -1 && (q.indexOf("جوړ") !== -1 || q.indexOf("لیک") !== -1 || q.indexOf("خلاص") !== -1)) return "doc";
  if (q.indexOf("فایل") !== -1 && (q.indexOf("خلاص") !== -1 || q.indexOf("وګوره") !== -1)) return "filews";
  if (q.indexOf("ښکلی کتاب") !== -1 || (q.indexOf("ولوله") !== -1 && (q.indexOf("کتاب") !== -1 || q.indexOf("قرآن") !== -1))) return "ornate";
  return _lzDirect(q);
};
var _lzIsCap = isUniverseCap;
isUniverseCap = function (c) { return c === "doc" || c === "filews" || _lzIsCap(c); };
