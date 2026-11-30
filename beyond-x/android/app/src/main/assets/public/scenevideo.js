// Scene video (item 1): deterministic scene video in the browser.
// Pure logic only — the browser builder lives in scenevideo2.js.
// The UI calls it «د صحنې ویډیو» only. No fetch,
// no key, no gateway change. Plain strings only.
var SCENEVIDEO_MAX_SCENES = 3;
var SCENEVIDEO_MIN_SEC = 3;
var SCENEVIDEO_MAX_SEC = 12;
var SCENEVIDEO_XFADE_SEC = 0.6;
var SCENEVIDEO_W = 640;
var SCENEVIDEO_H = 360;
var SCENEVIDEO_MAX_NARRATION = 400;
var SCENEVIDEO_MIMES = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm"
];
function sceneVideoSplitSentences(text) {
  var out = [];
  String(text || "").split(/[\n.!?؟]+/).forEach(function (s) {
    var t = s.replace(/\s+/g, " ").trim();
    if (t.length >= 2) out.push(t);
  });
  return out;
}
function sceneVideoTopic(q) {
  var drop = ["ویډیو", "video", "جوړه", "جوړ", "راکړه", "غواړم", "کړه", "؟", "?"
  ];
  var s = String(q || "").toLowerCase();
  drop.forEach(function (w) { s = s.split(w).join(" "); });
  return s.replace(/\s+/g, " ").trim().slice(0, 60);
}
function sceneVideoScenes(answerText, topic) {
  var sens = sceneVideoSplitSentences(answerText);
  var scenes = [];
  for (var i = 0; i < sens.length && scenes.length < SCENEVIDEO_MAX_SCENES; i++) {
    var t = sens[i];
    while (t.length > 0 && scenes.length < SCENEVIDEO_MAX_SCENES) {
      var chunk = t.slice(0, SCENEVIDEO_MAX_NARRATION);
      if (chunk.trim().length < 2) break;
      scenes.push({ text: chunk, prompt: (topic ? topic + " " : "") + chunk.slice(0, 120) });
      t = t.slice(SCENEVIDEO_MAX_NARRATION);
    }
  }
  return scenes;
}
function sceneVideoSchedule(durs) {
  var starts = [], ds = [], total = 0;
  for (var i = 0; i < durs.length; i++) {
    var d = Math.max(SCENEVIDEO_MIN_SEC, Math.min(SCENEVIDEO_MAX_SEC, +durs[i] || SCENEVIDEO_MIN_SEC));
    ds.push(d);
    starts.push(i === 0 ? 0 : Math.max(0, starts[i - 1] + ds[i - 1] - SCENEVIDEO_XFADE_SEC));
  }
  if (durs.length) total = starts[starts.length - 1] + ds[ds.length - 1];
  return { starts: starts, durs: ds, total: total, xfade: SCENEVIDEO_XFADE_SEC };
}
function sceneVideoCaptionLines(text, maxChars) {
  var max = maxChars || 28, words = String(text || "").split(/\s+/).filter(function (w) { return !!w; });
  var lines = [], cur = "";
  words.forEach(function (w) {
    var t = cur ? cur + " " + w : w;
    if (t.length > max && cur) { lines.push(cur); cur = w; } else cur = t;
  });
  if (cur) lines.push(cur);
  if (lines.length > 2) { lines = lines.slice(0, 2); lines[1] = lines[1].slice(0, max - 1) + "…"; }
  return lines;
}
function sceneVideoFileName(topic) {
  var s = "";
  String(topic || "").split("").forEach(function (ch) {
    var c = ch.charCodeAt(0);
    if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 1536 && c <= 1791) || (c >= 64336 && c <= 65023) || (c >= 65136 && c <= 65279)) s += ch;
    else if (ch === " " || ch === "-") s += "-";
  });
  s = s.replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
  return "beyondx-scenevideo" + (s ? "-" + s : "") + ".webm";
}
function sceneVideoPickMime() {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  for (var i = 0; i < SCENEVIDEO_MIMES.length; i++) {
    if (MediaRecorder.isTypeSupported(SCENEVIDEO_MIMES[i])) return SCENEVIDEO_MIMES[i];
  }
  return "";
}
function sceneVideoDownload(name, blob) {
  if (typeof Capacitor !== "undefined" && typeof bridgeCall === "function" && typeof FileReader !== "undefined") {
    var rd = new FileReader();
    rd.onload = function () {
      var b64 = String(rd.result || "").split(",")[1] || "";
      bridgeCall("Filesystem", "writeFile", { path: name, data: b64, directory: "Documents" }).then(function (r) {
        if (r.ok) bridgeCall("Share", "share", { title: name, url: r.data.uri, dialogTitle: name });
        else if (typeof showToast === "function") showToast("خوندي نه شو");
      });
    };
    rd.readAsDataURL(blob);
    return true;
  }
  if (typeof document !== "undefined" && typeof Blob !== "undefined" && typeof URL !== "undefined") {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    return true;
  }
  return false;
}
