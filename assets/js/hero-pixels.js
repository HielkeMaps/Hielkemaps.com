// Hero titles: built out of blocks, then "loads in" sharper, like a
// chunk rendering. The title text is drawn onto a canvas, cut into square
// blocks that get placed one by one (roughly left to right), and then the
// block size shrinks until the real text takes over.
(function () {
  // the script tag sits right after the title it animates
  const prev = document.currentScript && document.currentScript.previousElementSibling;
  const h1 = prev && prev.tagName === "H1" ? prev : null;
  if (!h1 || !window.requestAnimationFrame) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  h1.classList.add("hm-pixel-pending"); // hides the text until we are ready

  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const timeout = new Promise((r) => setTimeout(r, 1500));
  Promise.race([fontsReady, timeout]).then(start).catch(done);

  function done() {
    h1.classList.remove("hm-pixel-pending", "hm-pixel-running");
    h1.classList.add("hm-pixel-done");
  }

  function start() {
    const box = h1.getBoundingClientRect();
    if (!box.width || !box.height) return done();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.ceil(box.width), H = Math.ceil(box.height);
    const style = getComputedStyle(h1);

    // full-resolution copy of the title, line by line where the browser put it
    const full = document.createElement("canvas");
    full.width = W * dpr; full.height = H * dpr;
    const fctx = full.getContext("2d");
    fctx.scale(dpr, dpr);
    fctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    fctx.fillStyle = "#fff";
    fctx.textBaseline = "alphabetic";
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent;
      // one word at a time, so wrapped lines land in the right place too
      const re = /\S+/g;
      let m;
      while ((m = re.exec(text))) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const metrics = fctx.measureText(m[0]);
        const ascent = metrics.fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.8;
        const descent = metrics.fontBoundingBoxDescent || parseFloat(style.fontSize) * 0.2;
        const baseline = r.top - box.top + (r.height - (ascent + descent)) / 2 + ascent;
        fctx.fillText(m[0], r.left - box.left, baseline);
      }
    }

    const canvas = document.createElement("canvas");
    canvas.className = "hm-pixel-canvas";
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    canvas.setAttribute("aria-hidden", "true");
    h1.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // block grid: which blocks have any of the title in them
    const block = Math.max(6, Math.round(parseFloat(style.fontSize) * 0.14));
    const cols = Math.ceil(W / block), rows = Math.ceil(H / block);
    const small = document.createElement("canvas");
    small.width = cols; small.height = rows;
    const sctx = small.getContext("2d");
    sctx.drawImage(full, 0, 0, cols, rows);
    const data = sctx.getImageData(0, 0, cols, rows).data;
    const cells = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const a = data[(y * cols + x) * 4 + 3];
        if (a > 40) cells.push({ x, y, a, t: x / cols + Math.random() * 0.35 });
      }
    }
    cells.sort((p, q) => p.t - q.t);

    const PLACE = 520;               // ms to place every block
    const STEPS = [0.5, 0.25];       // then finer blocks, as a share of the first size
    const STEP_MS = 90;
    h1.classList.remove("hm-pixel-pending");
    h1.classList.add("hm-pixel-running");
    const t0 = performance.now();
    let placed = 0;

    function drawPixelated(size) {
      const c = Math.ceil(W / size), r = Math.ceil(H / size);
      small.width = c; small.height = r;
      sctx.drawImage(full, 0, 0, c, r);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(small, 0, 0, c, r, 0, 0, c * size * dpr, r * size * dpr);
    }

    function frame(now) {
      const t = now - t0;
      if (t < PLACE) {
        const target = Math.floor(cells.length * Math.min(1, t / PLACE));
        ctx.fillStyle = "#fff";
        for (; placed < target; placed++) {
          const c = cells[placed];
          ctx.globalAlpha = Math.min(1, c.a / 200);
          ctx.fillRect(c.x * block * dpr, c.y * block * dpr, block * dpr, block * dpr);
        }
        ctx.globalAlpha = 1;
        return requestAnimationFrame(frame);
      }
      const step = Math.floor((t - PLACE) / STEP_MS);
      if (step < STEPS.length) {
        drawPixelated(Math.max(2, Math.round(block * STEPS[step])));
        return requestAnimationFrame(frame);
      }
      canvas.remove();
      done();
    }
    requestAnimationFrame(frame);
  }
})();
