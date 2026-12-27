(function () {
  "use strict";

  const container = document.getElementById("detailContainer");
  const PENDING_KEY = "shisen_web_player::pending_episode";

  function escapeHtml(s) { return window.UI.escapeHtml(s); }

  function statusLabel(status) {
    return (
      {
        RELEASING: "Sedang Tayang",
        FINISHED: "Selesai",
        NOT_YET_RELEASED: "Akan Tayang",
        CANCELLED: "Dibatalkan",
        HIATUS: "Hiatus",
      }[status] || status
    );
  }

  function episodeInfo(anime, n) {
    const ani = (anime.streamingEpisodes || []).find((e) => e.number === n);
    const kit = anime.kitsuEpisodes && anime.kitsuEpisodes[n];
    return {
      title: (ani && ani.title) || (kit && kit.title) || null,
      thumbnail: (ani && ani.thumbnail) || (kit && kit.thumbnail) || null,
      synopsis: kit && kit.synopsis,
      airdate: kit && kit.airdate,
    };
  }

  function render(anime) {
    const fav = window.Store.isFavorite(anime.id);
    const watchedEps = new Set(window.Store.getWatchedEpisodes(anime.id));
    const totalEps = anime.episodes || (anime.streamingEpisodes && anime.streamingEpisodes.length) || 12;

    const episodeRows = Array.from({ length: totalEps }, (_, i) => i + 1)
      .map((n) => {
        const info = episodeInfo(anime, n);
        const watched = watchedEps.has(n);
        return `
          <div class="episode-row ${watched ? "watched" : ""}" data-ep="${n}" ${info.synopsis ? `title="${escapeHtml(info.synopsis)}"` : ""}>
            <div class="ep-num">${n}</div>
            ${info.thumbnail ? `<img src="${info.thumbnail}" alt="">` : ""}
            <div class="ep-title">
              ${escapeHtml(info.title || "Episode " + n)}
              ${info.airdate ? `<span style="color:var(--text-dim);"> · ${escapeHtml(info.airdate)}</span>` : ""}
            </div>
            <button class="watch-toggle" data-toggle-ep="${n}" title="Tandai sudah ditonton">
              <svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>
            </button>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="detail-hero" style="background-image:url('${anime.banner || anime.poster || ""}')"></div>
      <div class="detail-body">
        <div class="detail-poster"><img src="${anime.poster || ""}" alt=""></div>
        <div class="detail-info">
          <h1>${escapeHtml(anime.title)}</h1>
          <div class="detail-meta">
            <span>${statusLabel(anime.status)}</span>
            ${anime.year ? `<span>· ${anime.year}</span>` : ""}
            ${anime.format ? `<span>· ${anime.format}</span>` : ""}
            ${anime.episodes ? `<span>· ${anime.episodes} episode</span>` : ""}
            ${anime.score ? `<span>· ★ ${(anime.score / 10).toFixed(1)}</span>` : ""}
            ${anime.studio ? `<span>· ${escapeHtml(anime.studio)}</span>` : ""}
          </div>
        </div>
      </div>

      <div class="detail-genres">
        ${anime.genres.map((g) => `<span>${escapeHtml(g)}</span>`).join("")}
      </div>

      <div class="detail-actions">
        <button class="btn btn-primary" id="watchFirstBtn">
          <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg> Tonton Episode 1
        </button>
        <button class="btn" id="favBtn">
          <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-10-9.2C.5 8.3 2 4.8 5.4 4a5 5 0 0 1 6.6 2A5 5 0 0 1 18.6 4c3.4.8 4.9 4.3 3.4 7.8C19.5 16.4 12 21 12 21z"/></svg>
          <span id="favLabel">${fav ? "Di Favorit" : "Favorit"}</span>
        </button>
      </div>

      <div class="synopsis clamped" id="synopsis">${escapeHtml(anime.synopsis || "Tidak ada sinopsis.")}</div>
      <span class="synopsis-toggle" id="synopsisToggle">Baca selengkapnya</span>

      <div class="section-head"><h2>Episode</h2></div>
      <div class="episode-list" id="episodeList">${episodeRows}</div>

      ${
        anime.relations && anime.relations.length
          ? `
        <div class="section">
          <div class="section-head"><h2>Terkait</h2></div>
          <div class="rail">${anime.relations.map((r) => window.UI.animeCardHtml({ id: r.id, title: r.title, poster: r.poster })).join("")}</div>
        </div>`
          : ""
      }
    `;

    window.UI.indexAnime([anime, ...(anime.relations || [])]);

    document.getElementById("favBtn").addEventListener("click", () => {
      const nowFav = window.Store.toggleFavorite(anime);
      document.getElementById("favLabel").textContent = nowFav ? "Di Favorit" : "Favorit";
      window.UI.showToast(nowFav ? "Ditambahkan ke Favorit" : "Dihapus dari Favorit");
    });

    document.getElementById("synopsisToggle").addEventListener("click", (e) => {
      const el = document.getElementById("synopsis");
      el.classList.toggle("clamped");
      e.target.textContent = el.classList.contains("clamped") ? "Baca selengkapnya" : "Tutup";
    });

    document.getElementById("watchFirstBtn").addEventListener("click", () => openEpisode(anime, 1));

    document.querySelectorAll("[data-toggle-ep]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const n = Number(btn.dataset.toggleEp);
        const row = btn.closest(".episode-row");
        const nowWatched = !row.classList.contains("watched");
        window.Store.setWatched(anime, n, nowWatched);
        row.classList.toggle("watched", nowWatched);
      });
    });

    document.querySelectorAll(".episode-row").forEach((row) => {
      row.addEventListener("click", () => openEpisode(anime, Number(row.dataset.ep)));
    });
  }

  async function openEpisode(anime, number) {
    // Try the real resolver first (js/resolver.js — edit BASE_URL there once
    // your backend exists). While it's still a placeholder, or the request
    // fails, we hand off an empty-sources payload instead of fabricating
    // anything: player.html then shows *why* there's nothing to play.
    let payload;
    window.UI.showToast("Mengambil sumber episode " + number + "...");
    try {
      payload = await window.Resolver.getEpisode(anime, number);
    } catch (e) {
      payload = {
        anime: { id: anime.id, title: anime.title, poster: anime.poster },
        episode: { number, title: null },
        sources: [],
        subtitles: [],
        skip: null,
        resolverError: e.message,
      };
    }
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload));
    } catch (e) {}
    location.href = "player.html";
  }

  async function init() {
    const id = window.UI.qs("id");
    if (!id) {
      container.innerHTML = `<div class="empty-state">Anime tidak ditemukan (tidak ada id).</div>`;
      return;
    }
    let anime;
    try {
      anime = await window.Api.byId(id);
      render(anime);
    } catch (e) {
      container.innerHTML = `<div class="empty-state">Gagal memuat detail: ${escapeHtml(e.message)}</div>`;
      return;
    }

    // Progressive enhancement: fill gaps in AniList's (often sparse)
    // streamingEpisodes with Kitsu's per-episode titles/synopsis/airdate.
    // Best-effort — never blocks or fails the page if Kitsu has no match.
    const kitsuEpisodes = await window.Api.kitsu.episodesForTitle(
      anime.titleRomaji || anime.title,
      anime.episodes || 24
    );
    if (Object.keys(kitsuEpisodes).length) {
      anime.kitsuEpisodes = kitsuEpisodes;
      render(anime);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
