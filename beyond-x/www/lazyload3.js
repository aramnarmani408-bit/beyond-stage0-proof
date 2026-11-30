// BEYOND X part #208 (full): lazy loader part 3 — capability registry.
// LAZY_GROUPS gains 14 groups (67 files); the first 18 LAZY_FILES stay
// first (photows pin, §59). LAZY_FILES is built from the groups in load
// order (images before vs: vsnlrun wraps the images panel). Loads after
// lazyload2.js. No fetch, no inline HTML, no backticks, no window, no
// U+060C literal, no backslash-u escape, no load listener.
LAZY_GROUPS.design3d = ["design3d.js"];
LAZY_GROUPS.islamic = ["islamic.js", "islamicask.js"];
LAZY_GROUPS.books = ["books.js", "bookslib.js", "ornate.js", "ornate2.js", "booksask.js", "bookcache.js"];
LAZY_GROUPS.images = ["images.js", "imageslib.js", "imagesgen.js", "imagestext.js", "imagestext2.js", "scenevideo.js", "scenevideo2.js", "scenevideo3.js"
];
LAZY_GROUPS.vs = ["vsedit.js", "vsrender.js", "vstext.js", "vslayer.js", "vsstore.js", "vsnl.js", "vsui.js", "vsuix.js", "vsroute.js", "vsnlrun.js"];
LAZY_GROUPS.voice = ["voice.js", "voicelib.js", "voicegen.js"];
LAZY_GROUPS.games = ["games.js", "gameslib.js", "gamesgen.js"];
LAZY_GROUPS.language = ["language.js", "languagelib.js", "languagegen.js"];
LAZY_GROUPS.code = ["code.js", "codelib.js", "codegen.js", "codepreview.js"];
LAZY_GROUPS.mobile = ["mobile.js", "mobilelib.js", "mobilegen.js", "mobilebridge.js", "mobile2b.js", "mobile2c.js", "mobile2d.js", "mhelp.js"];
LAZY_GROUPS.universe = ["lessonws.js", "designws.js", "designrender.js", "trainws.js", "codews.js", "decisionws.js"];
LAZY_GROUPS.docws = ["docws.js", "docws2.js"];
LAZY_GROUPS.filews = ["filews2.js"];
LAZY_GROUPS.office = ["officeStore.js", "officeDoc.js", "officeDocX.js", "officeDocY.js", "officeTable.js", "officeTableX.js", "officeTableY.js", "officeSlides.js", "officeSlidesX.js", "officeEdit.js", "officeEditX.js", "officeShow.js", "officeShowX.js"];
["design3d", "islamic", "books", "images", "vs", "voice", "games", "language", "code", "mobile", "universe", "docws", "filews", "office"].forEach(function (g) { LAZY_GROUPS[g].forEach(function (f) { LAZY_FILES.push(f); }); });
var LAZY_CAP_GROUPS = {
  islamic: ["islamic"], books: ["books"], images: ["images"], voice: ["voice"], games: ["games"], polyglot: ["language"], programming: ["code"], mobile: ["mobile"],
  lesson: ["universe"], design: ["universe"], training: ["universe"], codews: ["universe", "code"], decision: ["universe"],
  doc: ["docws"], filews: ["filews"], ornate: ["books"]
};
var LAZY_CAP_PROBE = {
  islamic: function () { return typeof buildIslamicPanel === "function"; },
  books: function () { return typeof buildBooksPanel === "function"; },
  images: function () { return typeof buildImagesPanel === "function"; },
  voice: function () { return typeof buildVoicePanel === "function"; },
  games: function () { return typeof buildGamesPanel === "function"; },
  polyglot: function () { return typeof buildLanguagePanel === "function"; },
  programming: function () { return typeof buildCodePanel === "function"; },
  mobile: function () { return typeof buildMobilePanel === "function"; },
  lesson: function () { return typeof buildLessonPanel === "function"; },
  design: function () { return typeof buildDesignPanel === "function"; },
  training: function () { return typeof buildTrainPanel === "function"; },
  codews: function () { return typeof buildCodeWsPanel === "function" && typeof codeCall === "function"; },
  decision: function () { return typeof buildDecisionPanel === "function"; },
  doc: function () { return typeof buildDocWsPanel === "function"; },
  filews: function () { return typeof buildFileWsPanel === "function"; },
  ornate: function () { return typeof buildOrnatePanel === "function"; }
};
function lazyCapReady(cap) {
  var p = LAZY_CAP_PROBE[cap];
  if (!p) return true;
  try { return !!p(); } catch (e) { return false; }
}
function lazyGroupReady(group) {
  for (var c in LAZY_CAP_PROBE) {
    var gs = LAZY_CAP_GROUPS[c];
    if (gs && gs.indexOf(group) !== -1) {
      try { if (LAZY_CAP_PROBE[c]()) return true; } catch (e) {}
    }
  }
  return false;
}
