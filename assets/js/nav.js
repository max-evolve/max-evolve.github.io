(function () {
  var query = window.matchMedia("(max-width: 767px)");
  var nav = document.querySelector("nav.greedy-nav");
  if (!nav || !window.jQuery) return;

  var $ = window.jQuery;
  var $visible = $(nav).find(".visible-links");
  var $hidden = $(nav).find(".hidden-links");
  var $button = $(nav).find(".greedy-nav__toggle");

  function park() {
    if (!query.matches) return;
    $visible.children(".masthead__menu-item--overflow").prependTo($hidden);
    $hidden.children(":not(.masthead__menu-item--overflow)").appendTo($visible);
    if ($hidden.children().length) $button.removeClass("hidden");
    else $button.addClass("hidden");
  }

  $(function () {
    $(window).on("resize", park);
    park();
  });
  if (typeof query.addEventListener === "function") query.addEventListener("change", park);
})();
