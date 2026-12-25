// Tema chiaro/scuro e vista lista/griglia dei post. Senza scelta manuale segue il sistema (CSS prefers-color-scheme).
// La scelta manuale è salvata in localStorage (non è un cookie, resta nel browser).
// Caricato nel <head> senza defer: applica il tema prima che la pagina appaia.
(function () {
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
    // vista dei post nelle sezioni; senza scelta: lista su telefono, griglia altrove
    var view = localStorage.getItem("view");
    if (view === "list" || view === "grid") root.dataset.view = view;
  } catch (e) {}
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest) return;
    if (ev.target.closest(".view-toggle")) {
      var list = root.dataset.view ? root.dataset.view === "list"
               : matchMedia("(max-width: 700px)").matches;
      root.dataset.view = list ? "grid" : "list";
      try { localStorage.setItem("view", root.dataset.view); } catch (e) {}
      return;
    }
    if (!ev.target.closest(".theme-toggle")) return;
    var dark = root.dataset.theme ? root.dataset.theme === "dark"
             : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  });
})();
