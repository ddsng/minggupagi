(function () {
  "use strict";

  const els = {
    pathTemplate: document.getElementById("pathTemplate"),
    sourceList: document.getElementById("sourceList"),
    emptySources: document.getElementById("emptySources"),
    addSourceBtn: document.getElementById("addSourceBtn"),
    saveBtn: document.getElementById("saveBtn"),
    testAllBtn: document.getElementById("testAllBtn"),
    resetBtn: document.getElementById("resetBtn"),
    chip: document.getElementById("statusChip"),
    chipText: document.getElementById("statusText"),
  };

  // Working copy, edited in the form and only written to BackendConfig on "Simpan Semua".
  let sources = [];

  function freshSource() {
    return { name: "", baseUrl: "", apiKey: "" };
  }

  function loadFromStorage() {
    const cfg = window.BackendConfig.get();
    els.pathTemplate.value = cfg.pathTemplate;
    sources = cfg.sources.length ? cfg.sources.map((s) => Object.assign({}, s)) : [];
    renderSources();
    renderOverallStatus();
  }

  function renderOverallStatus() {
    const active = sources.filter((s) => s.baseUrl).length;
    if (!active) renderStatus("off", "Belum ada website");
    else renderStatus("off", active + " website tersimpan (urutan dicoba dari atas)");
  }

  function renderStatus(kind, text) {
    els.chip.className = "status-chip " + kind;
    els.chipText.textContent = text;
  }

  function renderSources() {
    els.emptySources.classList.toggle("hidden", sources.length > 0);
    els.sourceList.innerHTML = sources
      .map(
        (s, i) => `
      <div class="source-row" data-index="${i}">
        <div class="source-row-head">
          <div class="source-order"><b>${i + 1}</b> dicoba ke-${i + 1} ${i === 0 ? "(pertama)" : ""}</div>
          <div>
            <button class="icon-row-btn" data-move-up="${i}" ${i === 0 ? "disabled" : ""} title="Naikkan urutan">
              <svg viewBox="0 0 24 24"><path d="M12 5l7 7-1.4 1.4L13 8.8V19h-2V8.8l-4.6 4.6L5 12z"/></svg>
            </button>
            <button class="icon-row-btn" data-move-down="${i}" ${i === sources.length - 1 ? "disabled" : ""} title="Turunkan urutan">
              <svg viewBox="0 0 24 24"><path d="M12 19l-7-7 1.4-1.4L11 15.2V5h2v10.2l4.6-4.6L19 12z"/></svg>
            </button>
            <button class="icon-row-btn" data-remove="${i}" title="Hapus website ini">
              <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </div>
        </div>
        <div class="source-grid">
          <div class="full">
            <label>Base URL website</label>
            <input type="text" data-field="baseUrl" data-index="${i}" value="${escAttr(s.baseUrl)}" placeholder="http://localhost:3000">
          </div>
          <div>
            <label>Nama <span style="opacity:0.6">(opsional)</span></label>
            <input type="text" data-field="name" data-index="${i}" value="${escAttr(s.name)}" placeholder="Server ${i + 1}">
          </div>
          <div>
            <label>API Key <span style="opacity:0.6">(opsional)</span></label>
            <input type="password" data-field="apiKey" data-index="${i}" value="${escAttr(s.apiKey)}">
          </div>
        </div>
        <div class="source-footer">
          <span class="source-status" id="sourceStatus-${i}"></span>
          <button class="btn btn-small" data-test="${i}">Tes website ini</button>
        </div>
      </div>
    `
      )
      .join("");

    attachRowHandlers();
  }

  function escAttr(str) {
    return (str || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  }

  function attachRowHandlers() {
    els.sourceList.querySelectorAll("[data-field]").forEach((input) => {
      input.addEventListener("input", () => {
        const i = Number(input.dataset.index);
        sources[i][input.dataset.field] = input.value;
        // Only update the order label in place, not a full rerender (would steal focus).
      });
    });
    els.sourceList.querySelectorAll("[data-move-up]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.moveUp);
        [sources[i - 1], sources[i]] = [sources[i], sources[i - 1]];
        renderSources();
      });
    });
    els.sourceList.querySelectorAll("[data-move-down]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.moveDown);
        [sources[i + 1], sources[i]] = [sources[i], sources[i + 1]];
        renderSources();
      });
    });
    els.sourceList.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.remove);
        sources.splice(i, 1);
        renderSources();
      });
    });
    els.sourceList.querySelectorAll("[data-test]").forEach((btn) => {
      btn.addEventListener("click", () => testSource(Number(btn.dataset.test)));
    });
  }

  async function testSource(i) {
    const s = sources[i];
    const statusEl = document.getElementById("sourceStatus-" + i);
    if (!s.baseUrl) {
      statusEl.className = "source-status bad";
      statusEl.textContent = "Isi Base URL dulu";
      return;
    }
    statusEl.className = "source-status";
    statusEl.textContent = "Menguji...";
    try {
      const res = await fetch(s.baseUrl.replace(/\/+$/, "") + "/", { method: "GET", mode: "cors" });
      statusEl.className = "source-status ok";
      statusEl.textContent = "Merespons (status " + res.status + ")";
    } catch (e) {
      statusEl.className = "source-status bad";
      statusEl.textContent = "Tidak terjangkau: " + e.message;
    }
  }

  els.addSourceBtn.addEventListener("click", () => {
    sources.push(freshSource());
    renderSources();
  });

  els.saveBtn.addEventListener("click", () => {
    const pathTemplate = els.pathTemplate.value.trim() || window.BackendConfig.DEFAULTS.pathTemplate;
    const cleaned = sources.filter((s) => s.baseUrl.trim());
    window.BackendConfig.set({ pathTemplate, sources: cleaned });
    sources = cleaned.map((s) => Object.assign({}, s));
    renderSources();
    renderOverallStatus();
    window.UI.showToast("Pengaturan disimpan (" + cleaned.length + " website)");
  });

  els.resetBtn.addEventListener("click", () => {
    window.BackendConfig.clear();
    loadFromStorage();
    window.UI.showToast("Pengaturan dihapus");
  });

  els.testAllBtn.addEventListener("click", async () => {
    for (let i = 0; i < sources.length; i++) {
      await testSource(i);
    }
  });

  document.addEventListener("DOMContentLoaded", loadFromStorage);
})();
