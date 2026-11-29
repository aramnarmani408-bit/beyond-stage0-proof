// BEYOND X part #208 (full): lazy loader part 7 — images stubs +
// first-paint buttons whose real adders live in deferred files.
// imagesTooBig is the exact threshold from imageslib.js (2,800,000).
// The button stubs load their group on tap, then call the real
// opener; the real adders skip when the stub button already exists.
// Loads after lazyload6.js, before init.js. No fetch, no inline HTML,
// no backticks, no window, no U+060C literal, no backslash-u escape,
// no load listener.
function imagesDownscaleTo(dataUrl, done) {
  lazyLoad("images").then(function () {
    if (typeof imagesDownscaleTo === "function" && !imagesDownscaleTo._lazyStub) imagesDownscaleTo(dataUrl, done);
    else if (typeof done === "function") done(dataUrl);
  }, function () { if (typeof done === "function") done(dataUrl); });
}
imagesDownscaleTo._lazyStub = true;
function imagesTooBig(b64) { return b64.length > 2800000; }
imagesTooBig._lazyStub = true;
function xImages(path, token, body) {
  return lazyLoad("images").then(function () {
    if (typeof xImages === "function" && !xImages._lazyStub) return xImages(path, token, body);
    return null;
  }, function () { return null; });
}
xImages._lazyStub = true;
function ppOpenMath() {
  if (typeof buildMathPanel !== "function") {
    lazyCap("universe", function (ok) { if (ok && typeof ppOpenMath === "function") ppOpenMath(); });
    return;
  }
  if (typeof activateWorkspace === "function") activateWorkspace("math", "build");
  buildMathPanel();
  showPanel("math");
}
ppOpenMath._lazyStub = true;
function ppAddMathBtn() {
  var a = document.getElementById("inputArea");
  if (!a || document.getElementById("ppMathBtn")) return;
  var b = bEl("button", "", "🧮");
  b.id = "ppMathBtn";
  b.addEventListener("click", ppOpenMath);
  a.appendChild(b);
}
function ppAddOrnateBtn() {
  var a = document.getElementById("inputArea");
  if (!a || document.getElementById("ppOrnateBtn") || typeof bEl !== "function") return;
  var b = bEl("button", "ppOrnateBtn", "📖 ښکلی کتاب");
  b.addEventListener("click", function () { lazyCap("books", function (ok) { if (ok && typeof ppOpenOrnate === "function") ppOpenOrnate(); }); });
  a.appendChild(b);
}
ppAddOrnateBtn();
function ppAddDocBtn() {
  var a = document.getElementById("inputArea");
  if (!a || document.getElementById("ppDocBtn")) return;
  var b = document.createElement("button");
  b.id = "ppDocBtn";
  b.textContent = "📄 سند";
  b.addEventListener("click", function () { lazyCap("docws", function (ok) { if (ok && typeof ppOpenDocWs === "function") ppOpenDocWs(); }); });
  a.appendChild(b);
}
if (typeof setTimeout === "function") setTimeout(ppAddDocBtn, 800);
function ppAddFileWsBtn() {
  if (typeof fwWrapAttach === "function") fwWrapAttach();
  var a = document.getElementById("inputArea");
  if (!a || document.getElementById("ppFileWsBtn")) return;
  var b = bEl("button", "ppFileWsBtn", "📁 فایلونه");
  b.addEventListener("click", function () { lazyCap("filews", function (ok) { if (ok && typeof ppOpenFileWs === "function") ppOpenFileWs(); }); });
  a.appendChild(b);
}
if (typeof setTimeout === "function") setTimeout(ppAddFileWsBtn, 800);
