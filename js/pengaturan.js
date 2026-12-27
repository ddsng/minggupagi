(function () {
  "use strict";

  const els = {
    baseUrl: document.getElementById("baseUrl"),
    pathTemplate: document.getElementById("pathTemplate"),
    apiKey: document.getElementById("apiKey"),
    saveBtn: document.getElementById("saveBtn"),
    testBtn: document.getElementById("testBtn"),
    resetBtn: document.getElementById("resetBtn"),
    chip: document.getElementById("statusChip"),
    chipText: document.getElementById("statusText"),
  };

  function fillForm() {
    const cfg = window.BackendConfig.get();
    els.baseUrl.value = cfg.baseUrl;
    els.pathTemplate.value = cfg.pathTemplate;
    els.apiKey.value = cfg.apiKey;
    renderStatus(cfg.baseUrl ? "off" : "off", cfg.baseUrl ? "Tersimpan, belum dites" : "Belum diatur");
  }

  function renderStatus(kind, text) {
    els.chip.className = "status-chip " + kind;
    els.chipText.textContent = text;
  }

  function currentFormValues() {
    return {
      baseUrl: els.baseUrl.value.trim(),
      pathTemplate: els.pathTemplate.value.trim() || window.BackendConfig.DEFAULTS.pathTemplate,
      apiKey: els.apiKey.value.trim(),
    };
  }

  els.saveBtn.addEventListener("click", () => {
    const values = currentFormValues();
    window.BackendConfig.set(values);
    window.UI.showToast("Pengaturan disimpan");
    renderStatus(values.baseUrl ? "off" : "off", values.baseUrl ? "Tersimpan, belum dites" : "Belum diatur");
  });

  els.resetBtn.addEventListener("click", () => {
    window.BackendConfig.clear();
    fillForm();
    window.UI.showToast("Pengaturan dihapus");
  });

  els.testBtn.addEventListener("click", async () => {
    const values = currentFormValues();
    if (!values.baseUrl) {
      renderStatus("bad", "Isi Base URL dulu sebelum dites");
      return;
    }
    renderStatus("off", "Menguji koneksi...");
    try {
      // This only checks that the host answers at all — it does not know a
      // real anime/episode id, so it can't validate the episode endpoint
      // itself. A reachable-but-404 response still counts as "server hidup".
      const res = await fetch(values.baseUrl.replace(/\/+$/, "") + "/", { method: "GET", mode: "cors" });
      renderStatus("ok", "Server merespons (status " + res.status + ")");
    } catch (e) {
      renderStatus("bad", "Tidak terjangkau: " + e.message);
    }
  });

  document.addEventListener("DOMContentLoaded", fillForm);
})();
