(function () {
  "use strict";

  const els = {
    search: document.getElementById("searchInput"),
    genre: document.getElementById("genreSelect"),
    status: document.getElementById("statusSelect"),
    format: document.getElementById("formatSelect"),
    sort: document.getElementById("sortSelect"),
    grid: document.getElementById("resultGrid"),
    pagination: document.getElementById("pagination"),
  };

  let page = 1;
  let requestToken = 0;

  function currentFilters() {
    return {
      search: els.search.value.trim() || undefined,
      genre: els.genre.value || undefined,
      status: els.status.value || undefined,
      format: els.format.value || undefined,
      sort: els.sort.value,
      page,
    };
  }

  async function loadGenres() {
    try {
      const genres = await window.Api.genres();
      els.genre.innerHTML =
        '<option value="">Semua Genre</option>' +
        genres.map((g) => `<option value="${g}">${g}</option>`).join("");
      const preset = window.UI.qs("genre");
      if (preset) els.genre.value = preset;
    } catch (e) {
      // Non-fatal: genre filter just stays at "Semua Genre".
    }
  }

  function renderPagination(pageInfo) {
    if (!pageInfo) {
      els.pagination.innerHTML = "";
      return;
    }
    els.pagination.innerHTML = `
      <button id="prevPage" ${page <= 1 ? "disabled" : ""}>&larr; Sebelumnya</button>
      <button disabled style="opacity:0.7">Hal ${pageInfo.currentPage}${pageInfo.lastPage ? " / " + pageInfo.lastPage : ""}</button>
      <button id="nextPage" ${pageInfo.hasNextPage ? "" : "disabled"}>Selanjutnya &rarr;</button>
    `;
    const prev = document.getElementById("prevPage");
    const next = document.getElementById("nextPage");
    if (prev) prev.addEventListener("click", () => { page = Math.max(1, page - 1); load(); });
    if (next) next.addEventListener("click", () => { page += 1; load(); });
  }

  async function load() {
    const token = ++requestToken;
    window.UI.renderSkeletons(els.grid, 12);
    els.pagination.innerHTML = "";
    try {
      const { items, pageInfo } = await window.Api.filter(currentFilters());
      if (token !== requestToken) return; // a newer request superseded this one
      window.UI.indexAnime(items);
      window.UI.renderCards(els.grid, items);
      renderPagination(pageInfo);
    } catch (e) {
      if (token !== requestToken) return;
      els.grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">Gagal memuat katalog: ${window.UI.escapeHtml(e.message)}</div>`;
    }
  }

  function resetAndLoad() {
    page = 1;
    load();
  }

  let searchTimer = null;
  els.search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(resetAndLoad, 450);
  });
  [els.genre, els.status, els.format, els.sort].forEach((el) => el.addEventListener("change", resetAndLoad));

  document.addEventListener("DOMContentLoaded", async () => {
    // Pre-fill from query string (e.g. index.html links ?sort=trending, nav search ?focus=search).
    const sortParam = window.UI.qs("sort");
    if (sortParam && ["trending", "popular", "top"].includes(sortParam)) els.sort.value = sortParam;
    if (window.UI.qs("focus") === "search") setTimeout(() => els.search.focus(), 50);

    await loadGenres();
    load();
  });
})();
