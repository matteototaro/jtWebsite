// Avvia lightgallery sulle foto del post (stesse opzioni del vecchio design).
lightGallery(document.querySelector(".prose"), {
  plugins: [lgThumbnail, lgZoom],
  selector: ".lightgallery",
  speed: 400,
  hideBarsDelay: 2000,
  allowMediaOverlap: true,
  exThumbImage: "data-thumbnail",
  toggleThumb: true,
  thumbWidth: 80,
  thumbHeight: "60px",
  actualSize: false,
  showZoomInOutIcons: true
});
