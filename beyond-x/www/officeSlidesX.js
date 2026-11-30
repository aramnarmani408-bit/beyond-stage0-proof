// Office Phase 1 (JD35): slides — present mode, buttons, exports.
// Present mode: requestFullscreen when present, otherwise the same
// full-screen look via inline styles (CSS fallback). Video is a
// conditional slot ONLY when videoRequested is true; the honest
// message is «ویډیو جوړول په دې نسخه کې نشته» — never "coming soon".
// Deck + render are officeSlides.js. No inner markup, no fetch, no eval.
function officeDeckButtons(box, art) {
  var data = art.data, slide = data.slides[data.idx] || { title: "", bullets: [] };
  var dl = (typeof histDownload === "function") ? function (f, t) { officeMarkExport(art, f.split(".").pop()); histDownload(f, t); } : null;
  var nav = function (d) {
    return function () {
      data.idx = Math.min(data.slides.length - 1, Math.max(0, data.idx + d));
      officeSave(art);
      officeDeckRender(box, art);
    };
  };
  [["مخکېنی", nav(-1)], ["بل", nav(1)],
    ["وړاندې کړه", function () { officeDeckPresent(box, art); }],
    ["نقطه ور اضافه کړه", function () { slide.bullets.push(""); officeSave(art); officeDeckRender(box, art); }],
    ["سلایډ ور اضافه کړه", function () { data.slides.push(officeDeckSlide("", [])); data.idx = data.slides.length - 1; officeSave(art); officeDeckRender(box, art); }],
    ["خوندي کړه", function () { officeDeckRead(box, art); if (officeSave(art)) showToast("خوندي شو"); }],
    ["کاپي", function () { officeDeckRead(box, art); officeDocCopy(officeDeckToOutline(art)); }],
    ["صادر .json", function () { officeDeckRead(box, art); if (dl) dl(officeFileName(art, "json"), officeDeckToJson(art)); }],
    ["صادر .html", function () { officeDeckRead(box, art); if (dl) dl(officeFileName(art, "html"), officeDeckToHtml(art)); }]].forEach(function (b) {
    box.appendChild(wsBtn(b[0], b[1]));
  });
}
function officeDeckPresent(box, art) {
  if (box.dataset.present === "1") {
    box.dataset.present = "";
    box.classList.remove("office-present");
    box.style.position = ""; box.style.top = ""; box.style.left = "";
    box.style.width = ""; box.style.height = ""; box.style.zIndex = "";
    box.style.background = ""; box.style.color = ""; box.style.overflow = "";
    officeDeckRender(box, art);
    return;
  }
  box.dataset.present = "1";
  box.classList.add("office-present");
  if (box.requestFullscreen) { try { box.requestFullscreen(); } catch (e) {} }
  box.style.position = "fixed"; box.style.top = "0"; box.style.left = "0";
  box.style.width = "100%"; box.style.height = "100%"; box.style.zIndex = "9999";
  box.style.background = "#111111"; box.style.color = "#FFFFFF"; box.style.overflow = "auto";
  officeDeckRender(box, art);
}
function officeDeckToOutline(art) {
  var out = (art.title || "") + "\n", slides = art.data.slides || [];
  for (var i = 0; i < slides.length; i++) {
    out += (i + 1) + ". " + (slides[i].title || "") + "\n";
    for (var j = 0; j < (slides[i].bullets || []).length; j++) out += "   - " + slides[i].bullets[j] + "\n";
  }
  return out;
}
function officeDeckToJson(art) { return officeToJson(art); }
function officeDeckToHtml(art) {
  var out = "<!DOCTYPE html><html lang=\"ps\" dir=\"rtl\"><head><meta charset=\"utf-8\"><title>" + officeDocEsc(art.title) + "</title></head><body><h1>" + officeDocEsc(art.title) + "</h1>", slides = art.data.slides || [];
  for (var i = 0; i < slides.length; i++) {
    var sl = slides[i];
    out += "<section><h2>" + officeDocEsc(sl.title) + "</h2>";
    var img = officeSlideImg(sl);
    if (img) out += "<img src=\"" + img + "\" style=\"max-width:100%\">";
    out += "<ul>";
    for (var j = 0; j < (sl.bullets || []).length; j++) out += "<li>" + officeDocEsc(sl.bullets[j]) + "</li>";
    out += "</ul>";
    if (sl.video && sl.video.src) out += "<video src=\"" + sl.video.src + "\" controls></video>";
    out += "</section>";
  }
  return out + "</body></html>";
}
