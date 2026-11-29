// BEYOND X part #208 (full): lazy loader part 6 — first-paint stubs
// for the route + voice + mobile names first-paint code calls bare.
// A stub loads its group, then hands over to the real function — only
// if the load actually replaced it (the _lazyStub mark). voiceAudioEl
// and NOUP are declared here so first-paint readers never hit an
// undeclared name (voicett.js, attach.js). Loads after lazyload5.js.
// No fetch, no inline HTML, no backticks, no window, no U+060C literal,
// no backslash-u escape, no load listener.
var voiceAudioEl = null;
var NOUP = "پورته کول نشته.";
function routeGames(q) {
  lazyLoad("games").then(function () {
    if (typeof routeGames === "function" && !routeGames._lazyStub) routeGames(q);
  }, function () { if (typeof showToast === "function") showToast("لوبې برخه و نه شوې — بیا هڅه وکړه"); });
}
routeGames._lazyStub = true;
function routeVoice(q, mode) {
  lazyLoad("voice").then(function () {
    if (typeof routeVoice === "function" && !routeVoice._lazyStub) routeVoice(q, mode);
  }, function () { if (typeof showToast === "function") showToast("غږ برخه و نه شوې — بیا هڅه وکړه"); });
}
routeVoice._lazyStub = true;
function routeLanguage(q) {
  lazyLoad("language").then(function () {
    if (typeof routeLanguage === "function" && !routeLanguage._lazyStub) routeLanguage(q);
  }, function () { if (typeof showToast === "function") showToast("ژبې برخه و نه شوې — بیا هڅه وکړه"); });
}
routeLanguage._lazyStub = true;
function routeCode(q, mode) {
  lazyLoad("code").then(function () {
    if (typeof routeCode === "function" && !routeCode._lazyStub) routeCode(q, mode);
  }, function () { if (typeof showToast === "function") showToast("کوډ برخه و نه شوې — بیا هڅه وکړه"); });
}
routeCode._lazyStub = true;
function voiceSpeak(text, lang) {
  return lazyLoad("voice").then(function () {
    if (typeof voiceSpeak === "function" && !voiceSpeak._lazyStub) return voiceSpeak(text, lang);
    return false;
  }, function () { return false; });
}
voiceSpeak._lazyStub = true;
function voiceSpeakLast() {
  return lazyLoad("voice").then(function () {
    if (typeof voiceSpeakLast === "function" && !voiceSpeakLast._lazyStub) return voiceSpeakLast();
    return false;
  }, function () { return false; });
}
voiceSpeakLast._lazyStub = true;
function mobilePerm(name) {
  return lazyLoad("mobile").then(function () {
    if (typeof mobilePerm === "function" && !mobilePerm._lazyStub) return mobilePerm(name);
    return "—";
  }, function () { return "—"; });
}
mobilePerm._lazyStub = true;
function mobileCopy(t) {
  return lazyLoad("mobile").then(function () {
    if (typeof mobileCopy === "function" && !mobileCopy._lazyStub) return mobileCopy(t);
    return false;
  }, function () { return false; });
}
mobileCopy._lazyStub = true;
function mobileShare(t, x) {
  lazyLoad("mobile").then(function () {
    if (typeof mobileShare === "function" && !mobileShare._lazyStub) mobileShare(t, x);
  }, function () {});
}
mobileShare._lazyStub = true;
