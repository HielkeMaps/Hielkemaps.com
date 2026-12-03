// Java pop-up on map pages: tabs, download thanks screen, file size, server address and status
$(function () {
  const modal = document.getElementById("javaModal");
  if (!modal) return;

  const panes = modal.querySelectorAll("[data-hm-pane]");
  const tabs = modal.querySelectorAll("[data-hm-tab]");
  const body = modal.querySelector(".hm-modal-body");
  const show = (name, animate) => {
    // grow or shrink smoothly to the new tab's height instead of jumping
    const from = animate && body ? body.offsetHeight : 0;
    panes.forEach((p) => (p.hidden = p.dataset.hmPane !== name));
    tabs.forEach((t) => t.classList.toggle("active", t.dataset.hmTab === name || (name === "thanks" && t.dataset.hmTab === "single")));
    if (!from) return;
    body.style.transition = "none";
    body.style.height = "";
    const to = body.offsetHeight;
    if (to === from) return;
    body.style.overflow = "hidden";
    body.style.height = from + "px";
    body.offsetHeight; // apply the start height before animating
    body.style.transition = "height 0.4s cubic-bezier(0.22, 1, 0.36, 1)";
    body.style.height = to + "px";
    clearTimeout(body._hmGrow);
    body._hmGrow = setTimeout(() => {
      body.style.transition = body.style.height = body.style.overflow = "";
    }, 450);
  };
  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.hmTab, true)));

  // Start on the first tab each time the pop-up opens
  const first = modal.querySelector("[data-hm-pane]:not([data-hm-pane='thanks'])");
  modal.addEventListener("show.bs.modal", () => first && show(first.dataset.hmPane));

  // The link downloads the file itself; we only swap to the thanks screen
  const downloadBtn = modal.querySelector(".hm-download-btn");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => setTimeout(() => show("thanks", true), 150));

    // File size next to the version
    fetch(downloadBtn.getAttribute("href"), { method: "HEAD" })
      .then((r) => {
        const bytes = parseInt(r.headers.get("Content-Length"), 10);
        if (bytes > 0) modal.querySelector(".hm-filesize").textContent = " · " + Math.round(bytes / 1048576) + " MB";
      })
      .catch(() => {});
  }

  // Copy server address
  const copyBtn = modal.querySelector(".hm-copy-ip");
  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(copyBtn.dataset.copy);
      const label = copyBtn.querySelector("span");
      const original = label._hmText || (label._hmText = label.innerHTML);
      label.textContent = "Copied!";
      setTimeout(() => (label.innerHTML = original), 2000);
    });
  }

  // Server status, fetched once the first time the pop-up opens
  const status = modal.querySelector("[data-status]");
  let checked = false;
  modal.addEventListener("shown.bs.modal", () => {
    if (!status || checked) return;
    checked = true;
    fetch("https://api.mcstatus.io/v2/status/java/play.hielkemaps.com")
      .then((r) => r.json())
      .then((d) => {
        status.classList.add(d.online ? "is-online" : "is-offline");
        status.textContent = d.online
          ? "Online · " + d.players.online + (d.players.online === 1 ? " player" : " players")
          : "Offline right now";
      })
      .catch(() => (status.textContent = ""));
  });
});
