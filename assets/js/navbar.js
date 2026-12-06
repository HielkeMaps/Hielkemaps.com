$(document).scroll(function () {
  let $nav = $(".navbar");
  $nav.toggleClass("scrolled", $(this).scrollTop() > $nav.height());
});

let mobileNav;
let isOpen = false;
let toggleBtn = $('[data-toggle="toggle-menu"]');
mobileNav = $(toggleBtn.data("target"));

function toggleMobileMenu() {
  if (isOpen) closeMobileMenu();
  else openMobileMenu();
}

// the phone menu opens and closes with a quick fade + slide, done in CSS
function openMobileMenu() {
  isOpen = true;
  $(".hamburger").addClass("active");
  $("body,html").css("overflow", "hidden");
  mobileNav.addClass("is-open");
}

function closeMobileMenu() {
  isOpen = false;
  $(".hamburger").removeClass("active");
  $("body,html").css("overflow", "");
  mobileNav.removeClass("is-open");
}

window.addEventListener("resize", () => {
  if (window.innerWidth >= 992 && isOpen) {
    closeMobileMenu();
  }
});

const hideNav = new URLSearchParams(window.location.search).get("hideNav");
if (hideNav) {
  $("nav").hide();
}

$('[data-toggle="toggle-menu"]').on("click", toggleMobileMenu);

// Desktop menu: one white block under the page you're on, which slides over
// to the link you hover and back again when you leave the menu
(function () {
  const list = document.querySelector("#mainNav .navbar-nav");
  if (!list) return;
  const wide = window.matchMedia("(min-width: 992px)");
  const links = [...list.querySelectorAll(":scope > li.nav-item > a.nav-link")].filter((a) => !a.querySelector("img"));
  const current = links.find((a) => a.getAttribute("aria-current") === "page");
  const bar = document.createElement("span");
  bar.className = "hm-nav-bar";
  bar.setAttribute("aria-hidden", "true");
  list.appendChild(bar);

  const moveTo = (a, hot) => {
    if (!wide.matches || !a) { bar.classList.remove("is-on"); return; }
    const pad = 20;
    // coming from hidden (a page with no menu item, like home): appear in place, don't slide in
    const fromHidden = !bar.classList.contains("is-on");
    if (fromHidden) bar.classList.add("no-anim");
    bar.classList.toggle("is-hot", !!hot);
    bar.style.transform = `translateX(${a.offsetLeft + pad}px)`;
    bar.style.width = a.offsetWidth - pad * 2 + "px";
    if (fromHidden) { bar.offsetWidth; bar.classList.remove("no-anim"); }
    bar.classList.add("is-on");
  };
  const rest = () => moveTo(current, false);

  // first placement without sliding in from the side
  const place = () => { bar.classList.add("no-anim"); rest(); bar.offsetWidth; bar.classList.remove("no-anim"); };
  place();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  window.addEventListener("resize", place);
  wide.addEventListener("change", place);

  links.forEach((a) => {
    a.addEventListener("mouseenter", () => moveTo(a, true));
    a.addEventListener("focus", () => moveTo(a, true));
    a.addEventListener("blur", rest);
  });
  list.addEventListener("mouseleave", rest);
})();
