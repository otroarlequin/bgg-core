try {
  var t = localStorage.getItem("bgg-core-theme");
  if (t === "onix" || t === "grafito" || t === "carton") {
    document.documentElement.dataset.theme = t;
  } else {
    document.documentElement.dataset.theme = "onix";
  }
} catch (e) {
  document.documentElement.dataset.theme = "onix";
}
