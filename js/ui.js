/**
 * Shared UI helpers: top nav / bottom tab bar, anime card rendering, toast.
 * Depends on Store (store.js) for the favorite-heart state.
 */
(function () {
  "use strict";

  const NAV_ITEMS = [
    { href: "index.html", label: "Beranda", icon: "home" },
    { href: "jadwal.html", label: "Jadwal", icon: "calendar" },
    { href: "katalog.html", label: "Katalog", icon: "grid" },
    { href: "riwayat.html", label: "Riwayat", icon: "history" },
    { href: "favorit.html", label: "Favorit", icon: "heart" },
    { href: "pengaturan.html", label: "API", icon: "settings" },
  ];

  const ICONS = {
    home: '<path d="M12 3 2 12h3v8h5v-5h4v5h5v-8h3z"/>',
    calendar: '<path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zm12 8v10H5V10z"/>',
    grid: '<path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/>',
    history: '<path d="M13 3a9 9 0 1 0 8.94 10H19.9A7 7 0 1 1 13 5c1.93 0 3.68.78 4.95 2.05L15 10h7V3l-2.64 2.64A8.97 8.97 0 0 0 13 3zm-1 5v5l4.2 2.5.8-1.3-3.5-2.1V8z"/>',
    heart: '<path d="M12 21s-7.5-4.6-10-9.2C.5 8.3 2 4.8 5.4 4a5 5 0 0 1 6.6 2A5 5 0 0 1 18.6 4c3.4.8 4.9 4.3 3.4 7.8C19.5 16.4 12 21 12 21z"/>',
    search: '<path d="M10 2a8 8 0 1 0 4.9 14.32l5.39 5.38 1.41-1.41-5.38-5.39A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z"/>',
    settings: '<path d="M19.14 12.94a7.07 7.07 0 0 0 .06-.94 7.07 7.07 0 0 0-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.3 7.3 0 0 0-1.62-.94l-.36-2.54a.49.49 0 0 0-.5-.42h-3.84a.49.49 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L1.57 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.3-.06.62-.06.94s.02.64.06.94L1.69 14.5a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.4.32.6.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.24.1.46.02.6-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>',
  };

  function svgIcon(name) {
    return `<svg viewBox="0 0 24 24">${ICONS[name] || ""}</svg>`;
  }

  function currentPage() {
    const path = location.pathname.split("/").pop() || "index.html";
    return path;
  }

  function renderNav() {
    const page = currentPage();
    const root = document.getElementById("nav-root");
    if (!root) return;

    const topLinks = NAV_ITEMS.map(
      (item) => `<a href="${item.href}" class="${item.href === page ? "active" : ""}">${item.label}</a>`
    ).join("");

    const tabLinks = NAV_ITEMS.map(
      (item) =>
        `<a href="${item.href}" class="${item.href === page ? "active" : ""}">${svgIcon(item.icon)}<span>${item.label}</span></a>`
    ).join("");

    root.innerHTML = `
      <nav class="top-nav">
        <div class="container">
          <a href="index.html" class="brand">Anime<span class="dot">Web</span></a>
          <div class="top-nav-links">${topLinks}</div>
          <a href="katalog.html?focus=search" class="search-btn">${svgIcon("search")}</a>
        </div>
      </nav>
      <div class="tab-bar"><div class="tab-bar-inner">${tabLinks}</div></div>
    `;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  function animeCardHtml(anime) {
    const fav = window.Store ? window.Store.isFavorite(anime.id) : false;
    const score = anime.score ? (anime.score / 10).toFixed(1) : null;
    return `
      <a class="anime-card" href="detail.html?id=${anime.id}" data-anime-id="${anime.id}">
        <div class="poster-wrap">
          ${anime.year ? `<span class="year-badge">${anime.year}</span>` : ""}
          ${score ? `<span class="score-badge">★ ${score}</span>` : ""}
          <img src="${anime.poster || ""}" alt="${escapeHtml(anime.title)}" loading="lazy">
          <button class="fav-btn ${fav ? "active" : ""}" data-fav-id="${anime.id}" title="Favorit" onclick="UI.handleFavClick(event, ${anime.id})">
            <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-10-9.2C.5 8.3 2 4.8 5.4 4a5 5 0 0 1 6.6 2A5 5 0 0 1 18.6 4c3.4.8 4.9 4.3 3.4 7.8C19.5 16.4 12 21 12 21z"/></svg>
          </button>
        </div>
        <div class="title">${escapeHtml(anime.title)}</div>
        <div class="sub">${[anime.format, anime.episodes ? anime.episodes + " eps" : null].filter(Boolean).join(" · ")}</div>
      </a>
    `;
  }

  function skeletonCardHtml() {
    return `
      <div class="anime-card skeleton-card">
        <div class="poster-wrap skeleton"></div>
        <div class="skeleton" style="height:13px;width:90%;margin-top:7px;border-radius:4px;"></div>
        <div class="skeleton" style="height:11px;width:60%;margin-top:5px;border-radius:4px;"></div>
      </div>
    `;
  }

  function renderSkeletons(container, count) {
    container.innerHTML = Array.from({ length: count }).map(skeletonCardHtml).join("");
  }

  function renderCards(container, animeList) {
    if (!animeList.length) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <svg viewBox="0 0 24 24"><path d="M12 2 2 7v10l10 5 10-5V7zm0 2.2 7 3.5-7 3.5-7-3.5zM4 9.9l7 3.5v7.4l-7-3.5zm9 10.9v-7.4l7-3.5v7.4z"/></svg>
          <div>Tidak ada hasil.</div>
        </div>`;
      return;
    }
    container.innerHTML = animeList.map(animeCardHtml).join("");
  }

  function handleFavClick(evt, animeId) {
    evt.preventDefault();
    evt.stopPropagation();
    const btn = evt.currentTarget;
    const anime = window.__animeIndex && window.__animeIndex[animeId];
    if (!anime || !window.Store) return;
    const nowFav = window.Store.toggleFavorite(anime);
    btn.classList.toggle("active", nowFav);
    showToast(nowFav ? "Ditambahkan ke Favorit" : "Dihapus dari Favorit");
  }

  // Index anime objects by id so fav-button clicks (which only carry an id
  // through the inline onclick) can look up full metadata.
  function indexAnime(list) {
    window.__animeIndex = window.__animeIndex || {};
    list.forEach((a) => (window.__animeIndex[a.id] = a));
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function qs(name) {
    return new URLSearchParams(location.search).get(name);
  }

  window.UI = {
    renderNav,
    animeCardHtml,
    renderCards,
    renderSkeletons,
    indexAnime,
    handleFavClick,
    showToast,
    escapeHtml,
    qs,
  };

  document.addEventListener("DOMContentLoaded", renderNav);
})();
