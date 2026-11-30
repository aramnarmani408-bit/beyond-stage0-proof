// Scene video drawing + player (item 1): one canvas scene with
// slow zoom/pan, crossfade into the next scene, Pashto caption
// banner; then the player + download in the answer chat.
// The UI calls it «د صحنې ویډیو» only.
// Image/speak helpers (same gateway routes, no second route):
async function svSpeak(text) {
  var r = await xVoice("/voice/speak", await ensureSession(), { text: text, lang: "ps", voice: (typeof ttsVoiceId === "function" ? ttsVoiceId("ps") : undefined) });
  return r;
}
async function svImage(prompt) {
  var r = await xImages("/images/generate", await ensureSession(), { prompt: prompt });
  if (!r || !r.image) return null;
  var src = "data:" + (r.mimeType || "image/jpeg") + ";base64," + r.image;
  if (typeof imagesWatermark === "function") src = await new Promise(function (res) { imagesWatermark(src, res); });
  return src;
}
function svLoad(src) {
  return new Promise(function (res) {
    var im = new Image();
    im.onload = function () { res(im); };
    im.onerror = function () { res(null); };
    im.src = src;
  });
}
function svB64(b64) {
  var bin = atob(b64), out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
function svScene(ctx, im, start, dur, t, idx) {
  var W = SCENEVIDEO_W, H = SCENEVIDEO_H;
  var p = Math.max(0, Math.min(1, (t - start) / dur));
  var z = 1 + 0.12 * p;
  if (im) {
    var s = Math.max(W / im.width, H / im.height) * z;
    var dw = im.width * s, dh = im.height * s;
    var dx = (W - dw) / 2 + (idx % 2 === 0 ? (p - 0.5) : (0.5 - p)) * dw * 0.08;
    ctx.drawImage(im, dx, (H - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = ["#1f2937", "#312e81", "#14532d"][idx % 3];
    ctx.fillRect(0, 0, W, H);
  }
}
function svFrame(ctx, scenes, imgs, sch, t) {
  var W = SCENEVIDEO_W, H = SCENEVIDEO_H, n = imgs.length, i = 0;
  while (i < n - 1 && t >= sch.starts[i + 1]) i++;
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, W, H);
  svScene(ctx, imgs[i], sch.starts[i], sch.durs[i], t, i);
  if (i < n - 1 && t >= sch.starts[i + 1] - sch.xfade) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (t - (sch.starts[i + 1] - sch.xfade)) / sch.xfade));
    svScene(ctx, imgs[i + 1], sch.starts[i + 1], sch.durs[i + 1], t, i + 1);
    ctx.globalAlpha = 1;
  }
  var lines = sceneVideoCaptionLines(scenes[i].text, 28), lh = 30, bh = lines.length * lh + 16;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, H - bh, W, bh);
  ctx.font = "22px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  lines.forEach(function (ln, k) { ctx.fillText(ln, W / 2, H - bh + 8 + lh * k + lh / 2); });
}
function svPlayer(box, blob, topic, scenes, sch, okImg, hasAudio) {
  while (box.firstChild) box.removeChild(box.firstChild);
  var lab = document.createElement("div");
  lab.textContent = "د صحنې ویډیو";
  box.appendChild(lab);
  var v = document.createElement("video");
  v.controls = true;
  v.src = URL.createObjectURL(blob);
  v.style.maxWidth = "100%";
  box.appendChild(v);
  var dl = document.createElement("button");
  dl.textContent = "ویډیو خوندي کړه";
  dl.addEventListener("click", function () { sceneVideoDownload(sceneVideoFileName(topic), blob); });
  box.appendChild(dl);
  var meta = document.createElement("div");
  meta.textContent = "صحنه: " + scenes.length + " - وخت: " + Math.round(sch.total) + " ثانیې" + (okImg < scenes.length ? " - انځورونه: " + okImg + "/" + scenes.length : "") + (hasAudio ? "" : " - غږ نشته");
  box.appendChild(meta);
}
