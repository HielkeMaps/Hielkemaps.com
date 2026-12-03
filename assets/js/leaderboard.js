// Speedrun record for map pages: fills the "Fastest time" card and the pop-up with the video and top runs.
$(function () {
    var pagetitle = $('#speedrunScript').data('title');
    var game = "https://www.speedrun.com/api/v1/games/pd0wpq21";

    // Edition (Java) and Minecraft version filters. The version is speedrun.com's default,
    // which is the newest version group (e.g. "26.2+"), so it follows along when a new one is added.
    var filters = { r8ro7y78: "klr06wwl", "2lge7q38": "12vk9jvq" };
    var runs = [];

    // Wide screens: the card sits in the sidebar under Map info; otherwise under the rank times
    var sideSlot = $(".hm-record-side"), homeSlot = $(".hm-record-home");
    if (sideSlot.length && homeSlot.length) {
        var wide = window.matchMedia("(min-width: 992px)");
        var place = function () {
            var card = $(".hm-record-wrap");
            if (wide.matches) card.insertAfter(sideSlot); else card.insertAfter(homeSlot);
        };
        place();
        wide.addEventListener("change", place);
    }

    function clock(t) {
        t = Math.round(t);
        var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
        var pad = function (n) { return String(n).padStart(2, "0"); };
        return h ? h + ":" + pad(m) + ":" + pad(s) : m + ":" + pad(s);
    }
    function niceDate(d) {
        if (!d) return "";
        return new Date(d + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    }

    // Turn a video link into something we can embed; null if we can't
    function embedUrl(url) {
        if (!url) return null;
        var m;
        if ((m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|shorts\/|embed\/))([\w-]{11})/)))
            return "https://www.youtube-nocookie.com/embed/" + m[1] + "?rel=0&autoplay=1";
        if ((m = url.match(/twitch\.tv\/videos\/(\d+)/)))
            return "https://player.twitch.tv/?video=" + m[1] + "&parent=" + location.hostname + "&autoplay=true";
        if ((m = url.match(/bilibili\.com\/video\/(BV\w+)/)))
            return "https://player.bilibili.com/player.html?bvid=" + m[1] + "&autoplay=1";
        return null;
    }

    function showRun(i) {
        var r = runs[i];
        if (!r) return;
        $("#run_time").text(clock(r.time));
        $("#run_player").text(r.name);
        $("#run_meta").html((r.place === 1 ? "World record" : "#" + r.place) + (r.date ? " &middot; " + niceDate(r.date) : "") +
            ' &middot; <a href="' + r.weblink + '" target="_blank" rel="noopener">Run details</a>');
        $("#run_list li").removeClass("is-active").eq(i).addClass("is-active");

        var box = $("#run_video");
        box.find("iframe").remove();
        var src = embedUrl(r.video);
        if (src && $("#runModal").hasClass("show")) {
            $("#run_novideo").prop("hidden", true);
            box.append('<iframe src="' + src + '" title="Speedrun video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>');
        } else if (!src) {
            $("#run_novideo").prop("hidden", false);
            $("#run_video_link").attr("href", r.video || r.weblink).text(r.video ? "Watch it on the original site" : "See the run on speedrun.com");
        }
        box.data("run", i);
    }

    $("#runModal")
        .on("shown.bs.modal", function () { showRun($("#run_video").data("run") || 0); })
        .on("hidden.bs.modal", function () { $("#run_video iframe").remove(); }); // stop the video

    $(document).on("click", "#run_list li", function () {
        $("#run_video").data("run", $(this).index());
        showRun($(this).index());
    });

    $.ajax({
        url: game + "/variables",
        dataType: 'json',
        success: function (result) {
            result.data.forEach(function (v) {
                if (v.id === "2lge7q38" && v.values && v.values["default"]) filters["2lge7q38"] = v.values["default"];
            });
        },
        complete: loadMaps
    });

    function loadMaps() {
        $.ajax({
            url: game + "/levels",
            dataType: 'json',
            success: function (result) {
                result.data.forEach(function (map) {
                    if (map.name !== pagetitle) return;
                    var board = map.links.filter(function (l) { return l.rel === "leaderboard"; })[0];
                    if (!board) return;
                    var url = board.uri.replace("http://", "https://") + "?var-r8ro7y78=" + filters.r8ro7y78 +
                        "&var-2lge7q38=" + filters["2lge7q38"] + "&top=3&embed=players";
                    $.ajax({ url: url, dataType: 'json', success: render });
                });
            }
        });
    }

    // Grow the card's space open smoothly instead of popping in
    function reveal() {
        var wrap = $(".hm-record-wrap");
        wrap.one("transitionend", function () { wrap.addClass("is-done"); });
        requestAnimationFrame(function () { wrap.addClass("is-in"); });
    }

    function render(result) {
        var d = result.data;
        var link = d.weblink.replace("http://", "https://");
        $("#run_submit, #run_board").attr("href", link);

        if (!d.runs.length) {
            // No runs yet: the card links straight to the leaderboard
            $("#record").text("No runs yet");
            $(".hm-record sup, .hm-record-by").hide();
            $("#record_cta").text("Be the first!");
            $(".hm-record").removeAttr("data-bs-toggle").on("click", function () { window.open(link, "_blank"); });
            reveal();
            return;
        }

        var players = {};
        (d.players && d.players.data || []).forEach(function (p) {
            if (p.id) players[p.id] = p.names ? p.names.international : p.name;
        });
        runs = d.runs.slice(0, 3).map(function (r) {
            var p = r.run.players[0] || {};
            return {
                place: r.place,
                time: r.run.times.primary_t,
                date: r.run.date,
                name: (p.id && players[p.id]) || p.name || "Unknown",
                video: r.run.videos && r.run.videos.links && r.run.videos.links[0] ? r.run.videos.links[0].uri : null,
                weblink: r.run.weblink
            };
        });

        $("#record").text(clock(runs[0].time));
        $("#record_author_name").text(runs[0].name);
        $("#run_list").html(runs.map(function (r) {
            return '<li data-place="' + r.place + '"><span class="hm-run-place">' + r.place + '</span><span class="hm-run-name"></span>' +
                '<span class="hm-run-t">' + clock(r.time) + '</span>' +
                (r.video ? '<i class="fa-solid fa-play" title="Has video"></i>' : '<i></i>') + '</li>';
        }).join(""));
        $("#run_list .hm-run-name").each(function (i) { $(this).text(runs[i].name); });
        reveal();
    }
});
