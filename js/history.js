(function () {
  "use strict";

  const list = document.getElementById("historyList");

  function timeAgo(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "baru saja";
    if (mins < 60) return mins + " menit lalu";
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + " jam lalu";
    const days = Math.floor(hours / 24);
    if (days < 30) return days + " hari lalu";
    return new Date(ts).toLocaleDateString("id-ID");
  }

  function render() {
    const history = window.Store.getHistory();
    if (!history.length) {
      list.innerHTML = `<div class="empty-state">Belum ada riwayat tontonan. Tandai episode sebagai "sudah ditonton" di halaman detail anime.</div>`;
      return;
    }
    list.innerHTML = `
      <div class="episode-list">
        ${history
          .map(
            (h) => `
          <a class="episode-row" href="detail.html?id=${h.meta.id}" style="height:auto">
            <img src="${h.meta.poster || ""}" style="width:56px;height:76px;border-radius:6px;object-fit:cover;flex-shrink:0;" alt="">
            <div style="flex:1;min-width:0;">
              <div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.UI.escapeHtml(h.meta.title)}</div>
              <div style="font-size:12px;color:var(--text-dim);margin-top:3px;">Terakhir: Episode ${h.lastEpisode} · ${h.watched.length} episode ditonton</div>
              <div style="font-size:11px;color:var(--text-dim);margin-top:2px;">${timeAgo(h.updatedAt)}</div>
            </div>
            <button class="watch-toggle" data-remove-id="${h.meta.id}" title="Hapus dari riwayat">
              <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </a>
        `
          )
          .join("")}
      </div>
    `;

    list.querySelectorAll("[data-remove-id]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.Store.removeHistory(Number(btn.dataset.removeId));
        window.UI.showToast("Dihapus dari riwayat");
        render();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", render);
})();
