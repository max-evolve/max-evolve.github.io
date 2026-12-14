(function () {
  var PAGE_SIZE = 5;
  var list = document.querySelector(".craft-index__list");
  var pager = document.querySelector(".craft-index__pager");
  if (!list || !pager) return;

  var items = Array.prototype.slice.call(list.children);
  if (items.length <= PAGE_SIZE) return;

  var pages = Math.ceil(items.length / PAGE_SIZE);

  function pageFromUrl() {
    var value = parseInt(new URLSearchParams(window.location.search).get("page") || "1", 10);
    if (!value || value < 1) return 1;
    return Math.min(value, pages);
  }

  function pageUrl(page) {
    var url = window.location.pathname;
    if (page > 1) url += "?page=" + page;
    if (window.location.hash) url += window.location.hash;
    return url;
  }

  function show(page) {
    var start = (page - 1) * PAGE_SIZE;
    items.forEach(function (item, index) {
      item.hidden = index < start || index >= start + PAGE_SIZE;
    });

    pager.hidden = false;
    pager.replaceChildren();
    var nav = document.createElement("ul");

    function add(label, target, state) {
      var item = document.createElement("li");
      var link = document.createElement("a");
      link.textContent = label;
      if (state === "current") {
        link.setAttribute("aria-current", "page");
        link.href = pageUrl(target);
      } else if (state === "disabled") {
        link.setAttribute("aria-disabled", "true");
      } else {
        link.href = pageUrl(target);
      }
      link.addEventListener("click", function (event) {
        if (state === "disabled" || state === "current") {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        history.pushState({ craftPage: target }, "", pageUrl(target));
        show(target);
      });
      item.appendChild(link);
      nav.appendChild(item);
    }

    add("Previous", page - 1, page === 1 ? "disabled" : "link");
    for (var number = 1; number <= pages; number += 1) {
      add(String(number), number, number === page ? "current" : "link");
    }
    add("Next", page + 1, page === pages ? "disabled" : "link");
    pager.appendChild(nav);
  }

  show(pageFromUrl());
  window.addEventListener("popstate", function () {
    show(pageFromUrl());
  });
})();
