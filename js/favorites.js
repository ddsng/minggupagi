(function () {
  "use strict";

  function render() {
    const grid = document.getElementById("favGrid");
    const favs = window.Store.getFavorites();
    if (!favs.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">Belum ada anime favorit. Ketuk ikon hati di kartu anime untuk menambahkan.</div>`;
      return;
    }
    window.UI.indexAnime(favs);
    window.UI.renderCards(grid, favs);
  }

  document.addEventListener("DOMContentLoaded", render);
})();
