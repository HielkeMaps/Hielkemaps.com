var player;

function onYouTubeIframeAPIReady() {
  player = new YT.Player("player");
}

$(function () {
  // The reveal moment comes from the page as a timestamp (ms since 1970, UTC),
  // so it is the same instant for every visitor whatever their time zone.
  const revealAt = Number($("#JSdata").data("countdown-ms")) || 0;
  const isReveal = $("#JSdata").data("is-reveal") === true;

  const countdownOverlay = $("#countdownOverlay");
  const countdownText = $("#countdownText");

  const hypeBtn = $("#hypeBtn");
  const hypeCounter = $("#hypeCount");

  const oneMinute = 60 * 1000;
  const msLeft = () => revealAt - Date.now();

  // Show youtube live chat instead of the comments until about 1 minute after the reveal starts
  if (revealAt && isReveal && msLeft() > -oneMinute) {
    $(".hyvor-comments").remove();
    $(".youtube-comments").show();
  }

  let revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    clearInterval(countdown);
    countdownText.html("0s");
    countdownOverlay.fadeOut(1500);
    // The player may not be ready yet (or blocked); never let that break the page
    try {
      if (player && player.playVideo) player.playVideo();
      if (player && player.unMute) player.unMute();
    } catch (e) {}
  }

  function updateCountDown() {
    const distance = msLeft();
    if (distance <= 0) return reveal();

    // Round up, so it shows 1s during the last second and only hits 0 at the reveal itself
    const total = Math.ceil(distance / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;

    // Once a bigger unit shows, keep showing the smaller ones too (1d 0h 5m, not 1d 5m)
    let countdownString = "";
    if (days > 0) countdownString += days + "d ";
    if (days > 0 || hours > 0) countdownString += hours + "h ";
    if (days > 0 || hours > 0 || minutes > 0) countdownString += minutes + "m ";
    countdownString += seconds + "s";
    countdownText.html(countdownString);
  }

  let countdown = null;
  if (revealAt && msLeft() > 0 && countdownOverlay.length) {
    countdownOverlay.css("display", "flex");
    // Tick 4x a second so a busy or backgrounded tab never skips or sticks on a number
    countdown = setInterval(updateCountDown, 250);
    updateCountDown();
    // Tabs in the background get slowed down: catch up as soon as you look again
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && !revealed) updateCountDown();
    });
  }

  let hypeCount = 0;

  function getHype() {
    $.ajax({
      url: "https://api.hielkemaps.com/counter/get",
      dataType: "json",
      success: function (response) {
        if (response.count > hypeCount) {
          hypeCount = response.count;
          updateHype();
        }
      },
    });
  }
  if (hypeBtn.length) {
    getHype();
    setInterval(() => {
      getHype();
    }, 1000);
  }

  function updateHype() {
    hypeCounter.html(hypeCount);
    hypeCounter.css("transform", "scale(1.5)");
    setTimeout(function () {
      hypeCounter.css("transform", "scale(1)");
    }, 100);
  }

  hypeBtn.on("click", function () {
    $.ajax({
      url: "https://api.hielkemaps.com/counter/increase",
      dataType: "json",
    });
    hypeCount++;
    updateHype();
    if (window.jsConfetti) jsConfetti.addConfetti();
  });

  function updateCommentsHeight() {
    //Only set comments height if on the side
    let targetHeight = "undefined";
    if (window.innerWidth >= 1200) {
      targetHeight =
        document.getElementById("comments-container").offsetHeight - 180;
    }
    document
      .querySelector(":root")
      .style.setProperty("--hyvor-comments-height", targetHeight + "px");
  }

  window.addEventListener("resize", updateCommentsHeight);
  updateCommentsHeight();
});

const isIframe = new URLSearchParams(window.location.search).get("iframe");
if (isIframe) {
  $("#comments-container").remove();
  $(".upcoming").css("padding", "0");

  document.querySelector("footer").style = "display: none";
  document.body.style.overflow = "hidden";
  document.body.style.backgroundColor = "transparent";
} else {
  //Not iframe, show comments
  customElements.whenDefined("hyvor-talk-comments").then(() => {
    const comments = document.querySelector("hyvor-talk-comments");
    comments.settings = {
      top_widget: "none",
      voting: {
        type: "up", 
        voters: false, 
      },
      comments_view: {
        is_keyboard_navigation_on: true,
        nested_levels: 1, 
      },
      realtime: {
        on: true, // enable realtime updates
        count: true, // show online count
        users: true, // show online users list
        typing: "on_with_typer", // show if someone is typing = 'off' | 'on_without_typer' | 'on_with_typer'
      },
      editor: {
        emoji: true,
        images: false,
        gifs: false,
        embeds: true, // link embedding
        mentions: true,
        code_blocks: false,
        blockquotes: false,
        inline_styles: true, // bold, italic, inline code, strike, spoiler
        links: false,
      },
    };
    comments.load();
  });
}
