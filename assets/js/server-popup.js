// Live server status for every server-list entry on the page (the server pop-up
// and the Multiplayer tab of a map's Java pop-up), fetched once, when the
// first pop-up with an entry in it opens.
(function () {
  // Minecraft colour codes (the server's MOTD) to safe spans, no HTML from the API
  const MC = { 0: "#000", 1: "#00a", 2: "#0a0", 3: "#0aa", 4: "#a00", 5: "#a0a", 6: "#fa0", 7: "#aaa", 8: "#555", 9: "#55f", a: "#5f5", b: "#5ff", c: "#f55", d: "#f5f", e: "#ff5", f: "#fff" };
  // Turns the MOTD (with \u00a7 colour codes, including hex colours like \u00a7#34A1EB) into safe spans, no HTML from the API
  const renderMotd = (el, raw) => {
    const lines = Array.isArray(raw) ? raw : String(raw).split("\n");
    // the line that matters is the last one with text (the first just repeats the name)
    const line = lines.map((l) => l.replace(/\u00c2(?=\u00a7)/g, "")).filter((l) => l.replace(/\u00a7(#[0-9a-fA-F]{6}|.)/g, "").trim()).pop();
    if (!line) return;
    el.textContent = "";
    let color = "#fff", bold = false;
    line.split("\u00a7").forEach((part, i) => {
      if (i > 0) {
        const hex = /^#[0-9a-fA-F]{6}/.exec(part);
        if (hex) { color = hex[0]; part = part.slice(7); }
        else {
          const code = part.charAt(0).toLowerCase();
          part = part.slice(1);
          if (MC[code]) { color = MC[code]; bold = false; } else if (code === "l") bold = true; else if (code === "r") { color = "#fff"; bold = false; }
        }
      }
      if (!el.childNodes.length) part = part.trimStart();
      if (!part) return;
      const span = document.createElement("span");
      span.textContent = part;
      span.style.color = color;
      if (bold) span.style.fontWeight = "700";
      el.appendChild(span);
    });
  };

  const fill = (d) => {
    document.querySelectorAll(".hm-sp-entry").forEach((entry) => {
      const q = (sel) => entry.querySelector(sel);
      const bars = q("[data-bars]");
      if (!d.online) {
        bars.classList.add("is-offline");
        q("[data-players]").textContent = "Offline";
        return;
      }
      bars.classList.add("is-online");
      q("[data-players]").textContent = d.players.online + "/" + d.players.max;
      if (typeof d.icon === "string" && d.icon.startsWith("data:image/png;base64,")) q("[data-icon]").src = d.icon;
      if (d.motd && d.motd.raw) renderMotd(q("[data-motd]"), d.motd.raw);
    });
  };

  let checked = false;
  document.addEventListener("shown.bs.modal", (e) => {
    if (checked || !e.target.querySelector(".hm-sp-entry")) return;
    checked = true;
    // mcsrvstat keeps the hex colours in the MOTD (mcstatus.io rounds them to the 16 old colours)
    fetch("https://api.mcsrvstat.us/3/play.hielkemaps.com")
      .then((r) => r.json())
      .then(fill)
      .catch(() => {});
  });
})();

// One-time pop-up for the Java server (play.hielkemaps.com).
// A website can't see if someone owns Minecraft Java, so we only show it on computers
// (Windows, macOS, Linux) and never on phones, tablets, Chromebooks or consoles,
// where people play Bedrock. Shown once per browser, after some time on the page.
// Add ?serverpopup to a URL to show it right away (for testing).
(function () {
  const popup = document.getElementById("serverPopup");
  if (!popup || typeof bootstrap === "undefined") return;

  const KEY = "hm-server-popup-seen";
  const DELAY = 20000; // ms on the page before it shows
  const force = new URLSearchParams(location.search).has("serverpopup");

  const seen = () => {
    try { return localStorage.getItem(KEY) !== null; } catch (e) { return true; }
  };
  const markSeen = () => {
    try { localStorage.setItem(KEY, Date.now()); } catch (e) {}
  };

  const isComputer = () => {
    const ua = navigator.userAgent;
    if (/Android|iPhone|iPad|iPod|Mobile|CrOS|Xbox|PlayStation|Nintendo|SmartTV|SMART-TV|Tizen|Web0S|webOS|Silk|Kindle|OculusBrowser|Quest/i.test(ua)) return false;
    if (navigator.userAgentData && navigator.userAgentData.mobile) return false;
    if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return false; // iPad pretending to be a Mac
    if (!window.matchMedia("(pointer: fine)").matches) return false; // touch-only screens
    return /Windows NT|Macintosh|Linux|X11/.test(ua);
  };

  // Someone who already copied the address (e.g. in a map's Java pop-up) doesn't need it
  document.addEventListener("click", (e) => {
    if (e.target.closest(".hm-copy-ip")) markSeen();
  });

  // Copy address
  const copyBtn = popup.querySelector(".hm-copy-ip");
  copyBtn.addEventListener("click", () => {
    navigator.clipboard.writeText(copyBtn.dataset.copy);
    const label = copyBtn.querySelector("span");
    label.textContent = "Copied!";
    setTimeout(() => (label.textContent = "Copy"), 2000);
  });

  // Video in the header, only loaded when the pop-up opens
  const video = popup.querySelector("video");
  popup.addEventListener("show.bs.modal", () => {
    if (video && !video.src) video.src = video.dataset.src;
    if (video) video.play().catch(() => {});
  });
  popup.addEventListener("hidden.bs.modal", () => video && video.pause());

  const open = () => {
    // Never on top of another pop-up: wait until that one closes
    const other = document.querySelector(".modal.show");
    if (other && other !== popup) {
      other.addEventListener("hidden.bs.modal", () => setTimeout(open, 1500), { once: true });
      return;
    }
    if (!force && seen()) return;
    markSeen();
    bootstrap.Modal.getOrCreateInstance(popup).show();
  };

  if (force) return open();
  if (seen() || !isComputer()) return;
  setTimeout(open, DELAY);
})();
