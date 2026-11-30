// BEYOND X part #208 (full): lazy loader part 6 — first-paint stubs
// for route + voice + mobile + office. A stub loads its group, then
// hands over only if the load replaced it (_lazyStub mark). voiceAudioEl
// and NOUP are declared here (voicett.js, attach.js). Loads after
// lazyload5.js. No fetch, no inline HTML, no backticks, no window,
// no U+060C literal, no backslash-u escape, no load listener.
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
// Office Phase 1 (JD35): stubs + wraps (group "office").
// The askBeyond wrap waits for the load, so questions with a
// command word still reach the gateway.
function officeShow(box, doing) {
  lazyLoad("office").then(function () { if (!officeShow._lazyStub) officeShow(box, doing); }, function () { showToast("دفتر و نه شو"); });
}
officeShow._lazyStub = true;
function officeOfficeCmd(q) {
  return /بېرته|خوندي کړه|کاپي کړه|صادر|چاپ کړه|بولډ|ټینګ|ایټالیک|انډرلاین|روښانه|سرلیک|لیست|مجموع|بل سلایډ|مخکېنی سلایډ|وړاندې کړه|(قطار|کالم|سلایډ|نقطه|بلاک) ور اضافه کړه|دفتر/.test(String(q || ""));
}
var _askBeyond = askBeyond;
askBeyond = function (q) {
  if (typeof officeHook === "function") return officeHook(q) ? Promise.resolve() : _askBeyond(q);
  if (officeOfficeCmd(q)) return lazyLoad("office").then(function () { return (typeof officeHook === "function" && officeHook(q)) ? undefined : _askBeyond(q); }, function () { return _askBeyond(q); });
  return _askBeyond(q);
};
var _addMessage = addMessage;
addMessage = function (t, who) {
  var r = _addMessage(t, who);
  if (who === "ai") {
    if (typeof officeAttachUpgrades === "function") officeAttachUpgrades();
    else if (t.indexOf("\n|") !== -1 || t.indexOf("\n#") !== -1) lazyLoad("office").then(function () { if (typeof officeAttachUpgrades === "function") officeAttachUpgrades(); });
  }
  return r;
};
var _renderChatMessages = renderChatMessages;
renderChatMessages = function () {
  _renderChatMessages();
  if (typeof officeReattach === "function") officeReattach();
  else {
    var v;
    try { v = localStorage.getItem("beyondx-office-v1"); } catch (e) {}
    if (v && v.length > 2) lazyLoad("office").then(function () { if (typeof officeReattach === "function") officeReattach(); });
  }
};
