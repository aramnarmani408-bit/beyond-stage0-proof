// Office Phase 1 (JD35): slides. One slide at a time, prev/next +
// counter, contenteditable bullets, present mode (full-screen with a
// CSS-class fallback when requestFullscreen is absent), images by
// reference (imagesLib prompt match — no match, no image, still a
// normal slide). Video is a conditional slot ONLY when videoRequested
// is true, and the honest message is «ویډیو جوړول په دې نسخه کې
// نشته» — never "coming soon". No inner markup, no fetch, no eval.
function officeDeckNew(title, slides, videoRequested) {
  return { title: String(title || "").slice(0, 200),
    slides: (slides || []).slice(0, 20), idx: 0, videoRequested: !!videoRequested };
}
function officeDeckSlide(title, bullets, imagePrompt) {
  return { title: String(title || "").slice(0, 200),
    bullets: (bullets || []).slice(0, 10), imagePrompt: imagePrompt || null };
}
function officeDeckValidSpec(s) {
  if (!s || typeof s !== "object" || typeof s.title !== "string" || s.title.length > 200) return false;
  if (!Array.isArray(s.slides) || s.slides.length < 1 || s.slides.length > 20) return false;
  for (var i = 0; i < s.slides.length; i++) {
    var sl = s.slides[i];
    if (!sl || typeof sl.title !== "string" || sl.title.length > 200) return false;
    if (!Array.isArray(sl.bullets) || sl.bullets.length > 10) return false;
    for (var j = 0; j < sl.bullets.length; j++) if (typeof sl.bullets[j] !== "string" || sl.bullets[j].length > 500) return false;
  }
  return true;
}
// imagesLib items are {prompt, promptEn, provider, seed, data} — NO id.
function officeSlideImg(slide) {
  if (!slide || !slide.imagePrompt) return null;
  if (typeof imagesLib === "undefined" || !imagesLib.items) return null;
  for (var i = 0; i < imagesLib.items.length; i++) {
    var it = imagesLib.items[i];
    if (it && (it.prompt === slide.imagePrompt || it.promptEn === slide.imagePrompt) && it.data) return it.data;
  }
  return null;
}
function officeVideoNote(art) {
  if (!art || !art.data || !art.data.videoRequested) return null;
  var slides = art.data.slides || [];
  for (var i = 0; i < slides.length; i++) if (slides[i].video && slides[i].video.src) return null;
  return "ویډیو جوړول په دې نسخه کې نشته";
}
function officeDeckRead(box, art) {
  var slide = art.data.slides[art.data.idx];
  if (!slide) return art.data;
  var bullets = [];
  for (var i = 0; i < box.children.length; i++) {
    var el = box.children[i];
    if (el.dataset && el.dataset.bullet !== undefined && el.dataset.bullet !== "") bullets.push(el.textContent || "");
    if (el.dataset && el.dataset.role === "slideTitle" && el.textContent) slide.title = el.textContent.slice(0, 200);
  }
  slide.bullets = bullets.slice(0, 10);
  return art.data;
}
function officeDeckRender(box, art) {
  wsClear(box);
  box.dir = "rtl";
  var data = art.data, slide = data.slides[data.idx] || { title: "", bullets: [] };
  var present = box.dataset.present === "1";
  var title = wsEl("div", art.title || "");
  title.style.fontWeight = "bold";
  box.appendChild(title);
  var counter = wsEl("div", (data.idx + 1) + " / " + data.slides.length);
  box.appendChild(counter);
  var st = document.createElement("div");
  st.dataset.role = "slideTitle";
  st.contentEditable = "true";
  st.dir = "rtl";
  st.textContent = slide.title || "";
  st.style.fontWeight = "bold";
  if (present) st.style.fontSize = "1.6em";
  box.appendChild(st);
  var timer = null;
  var onEdit = function () { if (timer) clearTimeout(timer); timer = setTimeout(function () { officeDeckRead(box, art); officeSave(art); }, 500); };
  st.addEventListener("input", onEdit);
  var img = officeSlideImg(slide);
  if (img) {
    var im = document.createElement("img");
    im.src = img;
    im.style.maxWidth = "100%";
    box.appendChild(im);
  }
  for (var i = 0; i < slide.bullets.length; i++) {
    var b = document.createElement("div");
    b.dataset.bullet = String(i);
    b.contentEditable = "true";
    b.dir = "rtl";
    b.textContent = "• " + (slide.bullets[i] || "");
    if (present) b.style.fontSize = "1.3em";
    b.addEventListener("input", onEdit);
    box.appendChild(b);
  }
  if (slide.video && slide.video.src) {
    var v = document.createElement("video");
    v.src = slide.video.src;
    v.controls = true;
    v.style.maxWidth = "100%";
    box.appendChild(v);
  } else {
    var note = officeVideoNote(art);
    if (note) box.appendChild(wsEl("div", note));
  }
  if (typeof officeDeckButtons === "function") officeDeckButtons(box, art);
  return box;
}
