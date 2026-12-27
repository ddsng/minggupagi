(function () {
  "use strict";

  function renderContinue() {
    const history = window.Store.getHistory().slice(0, 12);
    const section = document.getElementById("continueSection");
    const rail = document.getElementById("continueRail");
    if (!history.length) {
      section.classList.add("hidden");
      return;
    }
    section.classList.remove("hidden");
    const list = history.map((h) => h.meta);
    window.UI.indexAnime(list);
    window.UI.renderCards(rail, list);
  }

  async function loadRail(id, fetcher) {
    const el = document.getElementById(id);
    window.UI.renderSkeletons(el, 6);
    try {
      const { items } = await fetcher({ perPage: 12 });
      window.UI.indexAnime(items);
      window.UI.renderCards(el, items);
    } catch (e) {
      el.innerHTML = `<div class="empty-state" style="grid-column:1/-1">Gagal memuat data: ${window.UI.escapeHtml(e.message)}</div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderContinue();
    loadRail("trendingRail", window.Api.trending);
    loadRail("popularRail", window.Api.popular);
    loadRail("topRail", window.Api.topRated);
  });
})();
