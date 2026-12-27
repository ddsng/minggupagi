(function () {
  "use strict";

  const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  let byDay = null;
  let activeDay = (new Date().getDay() + 6) % 7; // today, 0=Senin

  function renderTabs() {
    const tabs = document.getElementById("dayTabs");
    tabs.innerHTML = DAYS.map(
      (d, i) => `<button class="chip ${i === activeDay ? "active" : ""}" data-day="${i}">${d}</button>`
    ).join("");
    tabs.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDay = Number(btn.dataset.day);
        renderTabs();
        renderGrid();
      });
    });
  }

  function timeLabel(ts) {
    const d = new Date(ts * 1000);
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  }

  function renderGrid() {
    const grid = document.getElementById("scheduleGrid");
    if (!byDay) {
      window.UI.renderSkeletons(grid, 8);
      return;
    }
    const entries = byDay[activeDay];
    if (!entries.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">Tidak ada jadwal tayang di hari ini.</div>`;
      return;
    }
    const list = entries.map((e) => e.anime);
    window.UI.indexAnime(list);
    grid.innerHTML = entries
      .map(
        (e) => `
        <div>
          ${window.UI.animeCardHtml(e.anime)}
          <div style="font-size:11px;color:var(--accent);margin-top:3px;">Ep ${e.episode} · ${timeLabel(e.airingAt)} WIB</div>
        </div>`
      )
      .join("");
  }

  document.addEventListener("DOMContentLoaded", async () => {
    renderTabs();
    renderGrid();
    try {
      byDay = await window.Api.weeklySchedule();
    } catch (e) {
      document.getElementById("scheduleGrid").innerHTML =
        `<div class="empty-state" style="grid-column:1/-1">Gagal memuat jadwal: ${window.UI.escapeHtml(e.message)}</div>`;
      return;
    }
    renderGrid();
  });
})();
