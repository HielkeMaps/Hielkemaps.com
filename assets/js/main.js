// Bootstrap hack to make sure you can't scroll the page when any modal is open
$(document).on("hidden.bs.modal", function () {
  if ($(".modal.show").length) {
    $("body").addClass("modal-open");
  }
});

// Fancybox lightbox (v6)
if (typeof Fancybox !== 'undefined') {
  // The YouTube trailer zooms from/to its thumbnail on the page, like the screenshots do
  // (Fancybox only does this for images itself).
  const isYoutube = (slide) => slide?.el?.classList.contains("has-youtube");
  const currentSlide = (fb) => fb.getCarousel()?.getPage()?.slides[0];
  const trailerThumb = () => document.querySelector('a[data-fancybox][href*="youtube.com"] img.img-fluid');

  const zoomTrailer = (slide, opening) => {
    const el = slide?.htmlEl;
    const thumb = trailerThumb();
    if (!el || !thumb) return;
    const from = thumb.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    if (!from.width || !to.width) return;

    const thumbTransform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    const frames = [{ transform: thumbTransform }, { transform: "none" }];
    if (!opening) frames.reverse();
    el.animate(frames, { duration: 350, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: opening ? "none" : "forwards" });
    el.style.transformOrigin = "0 0";

    // Show the thumbnail on top of the player while it zooms, so it looks like the picture grows.
    // A spinner on top of it makes clear the video is still loading.
    let cover = el.querySelector(".yt-zoom-cover");
    if (!cover) {
      cover = document.createElement("div");
      cover.className = "yt-zoom-cover";
      cover.style.backgroundImage = `url("${thumb.currentSrc || thumb.src}")`;
      cover.innerHTML = '<div class="f-spinner"></div>';
      el.appendChild(cover);
    }
    if (opening) {
      // Keep the thumbnail up until the player has loaded, then fade it away
      const iframe = el.querySelector("iframe");
      const reveal = () => setTimeout(() => cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }), 150);
      if (iframe) iframe.addEventListener("load", reveal, { once: true });
      else reveal();
    } else {
      cover.classList.add("is-closing");
      cover.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: "forwards" });
    }
  };

  // Warm up the connection to YouTube as soon as someone hovers/touches the trailer,
  // so the player is ready sooner after clicking
  const trailerLink = document.querySelector('a[data-fancybox][href*="youtube.com"]');
  if (trailerLink) {
    const warmUp = () => {
      for (const host of ["https://www.youtube-nocookie.com", "https://www.youtube.com", "https://i.ytimg.com", "https://www.google.com"]) {
        const link = document.createElement("link");
        link.rel = "preconnect";
        link.href = host;
        link.crossOrigin = "";
        document.head.appendChild(link);
      }
    };
    trailerLink.addEventListener("pointerenter", warmUp, { once: true });
    trailerLink.addEventListener("touchstart", warmUp, { once: true, passive: true });
  }

  // Fancybox puts focus back on the clicked screenshot when it closes, which
  // leaves a focus ring on it. Only drop that focus when it was opened with
  // the mouse or touch, so keyboard users keep their place.
  let openedByPointer = false;
  document.addEventListener("pointerdown", (e) => {
    openedByPointer = !!e.target.closest("[data-fancybox]");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") openedByPointer = false;
  });
  const dropPointerFocus = () => {
    if (!openedByPointer) return;
    setTimeout(() => {
      const el = document.activeElement;
      if (el && el.matches("[data-fancybox]")) el.blur();
    }, 0);
  };

  Fancybox.bind("[data-fancybox]", {
    wheel: "slide",
    showClass: (fb, slide) => (isYoutube(slide) ? "f-yt-zoom" : "f-zoomInUp"),
    hideClass: (fb) => (isYoutube(currentSlide(fb)) ? "f-yt-zoom" : "f-fadeOut"),
    on: {
      ready: (fb) => {
        const slide = currentSlide(fb);
        if (isYoutube(slide)) zoomTrailer(slide, true);
      },
      close: (fb) => {
        const slide = currentSlide(fb);
        if (isYoutube(slide)) zoomTrailer(slide, false);
      },
      destroy: dropPointerFocus,
    },
    Carousel: {
      transition: false,
      Thumbs: {
        type: "modern",
      },
      Toolbar: {
        display: {
          left: ["close"],
          middle: [],
          right: [],
        },
      },
    },
  });
}

// Comments reaction particles :)
let jsConfetti = new JSConfetti();
const comments = document.querySelector("hyvor-talk-comments");
if (comments) {

  const urlParams = new URLSearchParams(window.location.search);
  comments.addEventListener("loaded", () => {
    if (urlParams.has("comments")) {
      setTimeout(() => {
        comments.scrollIntoView({ behavior: "smooth" });
      }, 1);
    }
  });

  const reactionEmojis = { superb: "🔥", love: "❤️", wow: "😲", sad: "😢", laugh: "😂" };
  // Hyvor only fires its "reaction" event after the server has answered, which feels slow.
  // So start the burst on the click itself. Capture phase: runs before Hyvor updates the button,
  // so aria-pressed still says whether this click adds the reaction (true = taking it back).
  let lastBurst = 0;
  comments.addEventListener("click", function (e) {
    const btn = e.composedPath().find(function (el) {
      return el.classList && el.classList.contains("reaction") && el.tagName === "BUTTON";
    });
    if (!btn || btn.getAttribute("aria-pressed") === "true") return;
    const img = btn.querySelector("img");
    const type = img && (img.getAttribute("src").match(/\/([a-z]+)\.svg/) || [])[1];
    if (reactionEmojis[type]) {
      lastBurst = Date.now();
      emojiBurst(reactionEmojis[type]);
    }
  }, true);
  // Fallback, in case Hyvor changes its markup and the click above found nothing.
  comments.addEventListener("reaction", function (e) {
    const emoji = reactionEmojis[e.detail && e.detail.type];
    if (emoji && Date.now() - lastBurst > 3000) emojiBurst(emoji);
  });
}

// Emoji burst for comment reactions.
// js-confetti redraws every emoji as text on a full-screen canvas each frame, which is slow.
// Here each emoji is drawn once as a DOM element and then only moved with transform/opacity
// animations, which the browser runs on the GPU (stays smooth even while the page is busy).
function emojiBurst(emoji) {
  if (!Element.prototype.animate) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const W = window.innerWidth, H = window.innerHeight;
  const count = reduce ? 8 : W < 576 ? 18 : 32;
  const g = H * 2.4; // gravity, px/s²

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2000;contain:strict;";

  let longest = 0;
  for (let i = 0; i < count; i++) {
    const fromLeft = i % 2 === 0;
    const size = 28 + Math.random() * 28;
    const x0 = fromLeft ? -size : W;
    const y0 = H * (0.6 + Math.random() * 0.3);
    const peak = H * (0.35 + Math.random() * 0.45);   // how high it flies above its start
    const vy = -Math.sqrt(2 * g * peak);
    const vx = (fromLeft ? 1 : -1) * W * (0.35 + Math.random() * 0.55);
    const drag = 1.2;                                  // horizontal slow-down
    const spin = (Math.random() - 0.5) * 540;          // deg/s
    const rot0 = (Math.random() - 0.5) * 60;
    // time until it has fallen back below the screen
    const yEnd = H + size + 20 - y0;
    const dur = Math.min(4, (-vy + Math.sqrt(vy * vy + 2 * g * yEnd)) / g);
    const delay = Math.random() * 120;
    longest = Math.max(longest, dur * 1000 + delay);

    const frames = [];
    const steps = 18;
    for (let s = 0; s <= steps; s++) {
      const t = (dur * s) / steps;
      const x = x0 + (vx * (1 - Math.exp(-drag * t))) / drag;
      const y = y0 + vy * t + 0.5 * g * t * t;
      frames.push({
        transform: "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" + (rot0 + spin * t).toFixed(1) + "deg)",
        opacity: s / steps > 0.85 ? 0 : 1,
      });
    }

    const el = document.createElement("span");
    el.textContent = emoji;
    el.style.cssText = "position:absolute;left:0;top:0;line-height:1;will-change:transform,opacity;font-size:" + size.toFixed(0) + "px;transform:translate3d(-200px,-200px,0);";
    layer.appendChild(el);
    el.animate(frames, { duration: dur * 1000, delay: delay, easing: "linear", fill: "both" });
  }

  document.body.appendChild(layer);
  setTimeout(function () { layer.remove(); }, longest + 100);
}
// Phones: pop-ups are sheets from the bottom; drag one down to close it.
// Grab it by its top (the header), on the dimmed space above it, or anywhere
// on the sheet while it is scrolled to the top. The sheet follows your finger
// through the --hm-drag variable (the pop-up animations use !important, so an
// inline transform would be ignored).
(function () {
  const phone = window.matchMedia("(max-width: 575.98px)");
  const tablet = window.matchMedia("(max-width: 991.98px)"); // the speedrun pop-up is a sheet up to tablet size
  document.querySelectorAll(".hm-modal").forEach(function (modal) {
    const sheetMq = modal.classList.contains("hm-run-modal") ? tablet : phone;
    const sheet = modal.querySelector(".modal-content");
    if (!sheet) return;
    let startY = null, lastY = 0, lastT = 0, prevY = 0, prevT = 0, speed = 0, dy = 0;

    function scrolledDown(target) {
      if (sheet.scrollTop > 0) return true;
      for (let el = target; el && el !== sheet; el = el.parentElement) if (el.scrollTop > 0) return true;
      return false;
    }
    function setDrag(px) { modal.style.setProperty("--hm-drag", px + "px"); }

    modal.addEventListener("touchstart", function (e) {
      if (!sheetMq.matches || e.touches.length > 1) return;
      const t = e.target;
      if (sheet.contains(t)) {
        const onHead = t.closest(".hm-modal-head");
        if (!onHead && (scrolledDown(t) || t.closest("iframe, input, textarea"))) return;
        if (t.closest(".hm-modal-close")) return;
      }
      startY = lastY = prevY = e.touches[0].clientY;
      lastT = prevT = e.timeStamp; speed = 0; dy = 0;
    }, { passive: true });

    modal.addEventListener("touchmove", function (e) {
      if (startY === null) return;
      const y = e.touches[0].clientY;
      if (y - startY < 0 && dy === 0) { startY = null; return; } // an upward swipe is a normal scroll
      dy = Math.max(0, y - startY);
      // speed over the last bit of the drag, for flicks
      if (e.timeStamp - lastT > 60) { lastY = prevY; lastT = prevT; }
      speed = (y - lastY) / Math.max(1, e.timeStamp - lastT);
      prevY = y; prevT = e.timeStamp;
      modal.classList.add("hm-dragging");
      setDrag(dy);
      if (e.cancelable) e.preventDefault(); // drag the sheet, not the page behind it
    }, { passive: false });

    function end() {
      if (startY === null) return;
      startY = null;
      modal.classList.remove("hm-dragging");
      // far enough, or a quick flick down: close; otherwise spring back
      if (dy > Math.min(140, sheet.offsetHeight * 0.3) || (dy > 30 && speed > 0.5)) {
        setDrag(sheet.offsetHeight);
        setTimeout(function () { bootstrap.Modal.getOrCreateInstance(modal).hide(); }, 180);
      } else {
        setDrag(0);
      }
    }
    modal.addEventListener("touchend", end);
    modal.addEventListener("touchcancel", end);
    modal.addEventListener("hidden.bs.modal", function () { setDrag(0); });
  });
})();

// Map hero ⋯ menu: open to the right of the button when there is room, otherwise upward
// (never down: the header crops anything below it)
document.querySelectorAll(".hm-cta-more").forEach(function (wrap) {
  wrap.addEventListener("show.bs.dropdown", function () {
    const btn = wrap.querySelector("button").getBoundingClientRect();
    const menu = wrap.querySelector(".dropdown-menu");
    const menuWidth = menu.offsetWidth || 200;
    const roomRight = window.innerWidth - btn.right - 16;
    const right = roomRight >= menuWidth + 8;
    wrap.classList.toggle("dropend", right);
    wrap.classList.toggle("dropup", !right);
  });
});
