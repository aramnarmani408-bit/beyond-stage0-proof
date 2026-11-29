// BEYOND X part #208 (full): lazy loader part 4 — activation gates,
// per-group load hooks, and the panel-show helper. lazyCap runs its
// callback synchronously when the capability is already ready, so
// first-paint callers keep their sync behaviour. lazyCapGroup also
// accepts a group that is already present (factory concatenation):
// a probe hit with no load in progress counts as ready. Loads after
// lazyload3.js. No fetch, no inline HTML, no backticks, no window, no
// U+060C literal, no backslash-u escape, no load listener.
function lazyCapGroup(group, done) {
  if (lazyIsLoaded(group)) { if (typeof done === "function") done(true); return; }
  if (!lazyPromises[group] && lazyGroupReady(group)) { if (typeof done === "function") done(true); return; }
  lazyLoad(group).then(function () { if (typeof done === "function") done(true); }, function () { if (typeof done === "function") done(false); });
}
function lazyCap(cap, done) {
  var groups = LAZY_CAP_GROUPS[cap];
  if (!groups) {
    if (LAZY_GROUPS[cap]) { lazyCapGroup(cap, done); return; }
    if (typeof done === "function") done(true);
    return;
  }
  if (lazyCapReady(cap)) { if (typeof done === "function") done(true); return; }
  var i = 0;
  function next(ok) {
    if (ok === false) { if (typeof done === "function") done(false); return; }
    if (i >= groups.length) { if (typeof done === "function") done(true); return; }
    lazyCapGroup(groups[i++], next);
  }
  next(true);
}
function lazyActivate(cap, mode, done) {
  lazyCap(cap, function (ok) {
    var r = false;
    if (ok && typeof activateWorkspace === "function") r = activateWorkspace(cap, mode);
    if (typeof done === "function") done(r);
  });
}
function lazyOnLoadGroup(group) {
  if (group === "images") {
    lazyVsWrapImages();
    if (typeof ppWrapImagesHistory === "function") ppWrapImagesHistory();
  }
  if (group === "mobile") {
    if (typeof ppPermsUp === "function") ppPermsUp();
  }
}
var _lzLoad = lazyLoad;
lazyLoad = function (group) {
  return _lzLoad(group).then(function (g) { lazyOnLoadGroup(g); return g; });
};
function showCapPanels(name) {
  if (typeof showIslamicPanel === "function") showIslamicPanel(name === "islamic");
  if (typeof showBooksPanel === "function") showBooksPanel(name === "books");
  if (typeof showImagesPanel === "function") showImagesPanel(name === "images");
  if (typeof showVoicePanel === "function") showVoicePanel(name === "voice");
  if (typeof showGamesPanel === "function") showGamesPanel(name === "games");
  if (typeof showLanguagePanel === "function") showLanguagePanel(name === "language");
  if (typeof showCodePanel === "function") showCodePanel(name === "code");
  if (typeof showMobilePanel === "function") showMobilePanel(name === "mobile");
}
var lazyVsWrapped = false;
function lazyVsBtnPresent() {
  if (typeof imagesPanelEl === "undefined" || !imagesPanelEl) return false;
  for (var i = 0; i < imagesPanelEl.children.length; i++) {
    if (imagesPanelEl.children[i].textContent === "ویژول سټوډیو") return true;
  }
  return false;
}
function lazyVsWrapImages() {
  if (lazyVsWrapped || typeof buildImagesPanel !== "function") return;
  lazyVsWrapped = true;
  var _lzVsBuild = buildImagesPanel;
  buildImagesPanel = function () {
    var p = _lzVsBuild();
    if (!lazyIsLoaded("vs") && imagesPanelEl && !lazyVsBtnPresent()) {
      imagesPanelEl.appendChild(imagesBtn("ویژول سټوډیو", function () { lazyCap("vs", function (ok) { if (ok && typeof vsOpenFromImages === "function") vsOpenFromImages(); }); }));
    }
    return p;
  };
}
