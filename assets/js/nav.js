(function () {
  var masthead = document.querySelector(".masthead");
  if (!masthead) return;

  var lastY = window.scrollY;
  var hidden = false;
  var ticking = false;
  var over = false;

  masthead.addEventListener("pointerenter", function () { over = true; });
  masthead.addEventListener("pointerleave", function () { over = false; });

  function menuOpen() {
    var menu = masthead.querySelector(".hidden-links");
    return menu && !menu.classList.contains("hidden");
  }

  function update() {
    ticking = false;
    var y = window.scrollY;
    if (menuOpen() || over || y <= 8) hidden = false;
    else if (y > lastY + 10) hidden = true;
    else if (y < lastY - 10) hidden = false;
    masthead.classList.toggle("is-hidden", hidden);
    lastY = y;
  }

  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }, { passive: true });

  var nav = document.querySelector("nav.greedy-nav");
  var list = nav && nav.querySelector(".visible-links");
  var hiddenList = nav && nav.querySelector(".hidden-links");
  var button = nav && nav.querySelector(".greedy-nav__toggle");
  if (!list || !hiddenList || !button) return;

  var phone = window.matchMedia("(max-width: 767px)");

  function overflows() {
    if (phone.matches) {
      var buttonWidth = button.classList.contains("hidden") ? 0 : button.offsetWidth;
      return list.getBoundingClientRect().width + buttonWidth > nav.clientWidth + 1;
    }
    return list.scrollWidth > list.clientWidth + 1;
  }

  function settle() {
    var guard = 0;
    var next;
    while (hiddenList.firstElementChild && guard++ < 8) {
      next = hiddenList.firstElementChild;
      list.appendChild(next);
      button.classList.remove("hidden");
      if (overflows()) {
        hiddenList.insertBefore(list.lastElementChild, hiddenList.firstChild);
        break;
      }
    }
    while (list.children.length > 1 && overflows() && guard++ < 16) {
      hiddenList.insertBefore(list.lastElementChild, hiddenList.firstChild);
      button.classList.remove("hidden");
    }
    if (!hiddenList.children.length) {
      button.classList.add("hidden");
      hiddenList.classList.add("hidden");
    }
  }

  function schedule() {
    window.setTimeout(settle, 0);
  }

  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  schedule();
})();
