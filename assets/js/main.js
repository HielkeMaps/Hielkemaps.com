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

  comments.addEventListener("reaction", function (e) {
    switch (e.detail.type) {
      case "superb":
        jsConfetti.addConfetti({
          emojis: ["🔥"],
        });
        break;
      case "love":
        jsConfetti.addConfetti({
          emojis: ["❤️"],
        });
        break;
      case "wow":
        jsConfetti.addConfetti({
          emojis: ["😲"],
        });
        break;
      case "sad":
        jsConfetti.addConfetti({
          emojis: ["😢"],
        });
        break;
      case "laugh":
        jsConfetti.addConfetti({
          emojis: ["😂"],
        });
        break;
    }
  });
}