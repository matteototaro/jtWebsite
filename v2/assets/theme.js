// Tema chiaro/scuro. Senza scelta manuale segue il sistema (CSS prefers-color-scheme).
// La scelta manuale è salvata in localStorage (non è un cookie, resta nel browser).
// Caricato nel <head> senza defer: applica il tema prima che la pagina appaia.
(function () {
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch (e) {}
  document.addEventListener("click", function (ev) {
    if (!ev.target.closest || !ev.target.closest(".theme-toggle")) return;
    var dark = root.dataset.theme ? root.dataset.theme === "dark"
             : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  });
})();
