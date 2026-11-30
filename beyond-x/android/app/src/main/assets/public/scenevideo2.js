// Scene video builder (item 1): canvas scenes + Edge TTS audio,
// captured with MediaRecorder into a real .webm. Reuses the
// existing image route (xImages) + speak route (xVoice) — no
// second route, no key, no gateway change. No eval/fetch.
// The image/speak helpers + drawing live in scenevideo3.js
// (svFrame); the player in svPlayer.
async function sceneVideoBuild(box, q, answerText) {
  var set = function (t) { if (box) box.textContent = t; if (typeof setAction === "function") setAction(t); };
  if (typeof MediaRecorder === "undefined" || typeof document === "undefined" || !document.createElement) { set("ستا براوزر د صحنې ویډیو نه شي ثبتولی"); return false; }
  var cv0 = document.createElement("canvas");
  if (!cv0.captureStream) { set("ستا براوزر د صحنې ویډیو نه شي ثبتولی"); return false; }
  var topic = sceneVideoTopic(q);
  var scenes = sceneVideoScenes(answerText, topic);
  if (!scenes.length) { set("د صحنې ویډیو لپاره متن نشته — یوه جمله ولیکه"); return false; }
  var mime = sceneVideoPickMime();
  if (!mime) { set("ستا براوزر د صحنې ویډیو نه شي ثبتولی"); return false; }
  var AC = (typeof AudioContext !== "undefined") ? AudioContext : null;
  var actx = null;
  if (AC) { try { actx = new AC(); if (actx.state === "suspended") actx.resume(); } catch (e) { actx = null; } }
  var imgs = [], bufs = [], durs = [], okImg = 0;
  for (var i = 0; i < scenes.length; i++) {
    set("انځور " + (i + 1) + "/" + scenes.length + " جوړېږي…");
    var src = null;
    try { src = await svImage(scenes[i].prompt); } catch (e) { src = null; }
    var im = null;
    if (src) { try { im = await svLoad(src); } catch (e) { im = null; } }
    if (im) okImg++;
    imgs.push(im);
    set("غږ " + (i + 1) + "/" + scenes.length + " جوړېږي…");
    var buf = null;
    if (actx) {
      try {
        var r = await svSpeak(scenes[i].text);
        if (r && r.audio) buf = await actx.decodeAudioData(svB64(r.audio));
      } catch (e) { buf = null; }
    }
    bufs.push(buf);
    durs.push(buf ? buf.duration : SCENEVIDEO_MIN_SEC);
  }
  var sch = sceneVideoSchedule(durs);
  var cv = document.createElement("canvas");
  cv.width = SCENEVIDEO_W; cv.height = SCENEVIDEO_H;
  var ctx = cv.getContext("2d");
  if (!ctx) { set("د صحنې ویډیو جوړه نه شوه — بیا هڅه وکړه"); return false; }
  var vTrack = cv.captureStream(30).getVideoTracks()[0];
  var all = vTrack ? [vTrack] : [];
  if (actx) {
    var dest = actx.createMediaStreamDestination();
    var a0 = actx.currentTime + 0.15;
    bufs.forEach(function (b, k) {
      if (!b) return;
      var s = actx.createBufferSource();
      s.buffer = b;
      s.connect(dest);
      s.start(a0 + sch.starts[k]);
    });
    var aTrack = dest.stream.getAudioTracks()[0];
    if (aTrack) all.push(aTrack);
  }
  if (!all.length) { set("د صحنې ویډیو جوړه نه شوه — بیا هڅه وکړه"); return false; }
  var rec = new MediaRecorder(new MediaStream(all), { mimeType: mime });
  var chunks = [];
  rec.ondataavailable = function (e) { if (e.data && e.data.size > 0) chunks.push(e.data); };
  var stopped = new Promise(function (res) { rec.onstop = res; });
  svFrame(ctx, scenes, imgs, sch, 0);
  rec.start(250);
  await new Promise(function (res) {
    var t0 = null;
    var step = function (ts) {
      if (t0 === null) t0 = ts;
      var t = (ts - t0) / 1000;
      if (t >= sch.total) { try { rec.stop(); } catch (e) {} res(); return; }
      svFrame(ctx, scenes, imgs, sch, t);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(function () { try { if (rec.state !== "inactive") rec.stop(); } catch (e) {} res(); }, (sch.total + 3) * 1000);
  });
  await stopped;
  var blob = new Blob(chunks, { type: mime });
  if (!blob.size) { set("د صحنې ویډیو جوړه نه شوه — بیا هڅه وکړه"); return false; }
  if (typeof svPlayer === "function") svPlayer(box, blob, topic, scenes, sch, okImg, !!actx);
  else set("ویډیو جوړه شوه");
  if (typeof setAction === "function") setAction("چمتو یم");
  return true;
}
