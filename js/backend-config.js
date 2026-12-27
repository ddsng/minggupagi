/**
 * Backend connection settings, editable from the Pengaturan API tab
 * (pengaturan.html) instead of hand-editing js/resolver.js. Stored only in
 * this browser's localStorage — never sent anywhere except as the actual
 * request resolver.js makes to the URL you enter here.
 */
(function () {
  "use strict";

  const KEY = "shisen_web_player::backend_config";

  const DEFAULTS = {
    baseUrl: "",
    apiKey: "",
    // {id} -> anime id (AniList id as used by the catalog), {ep} -> episode number
    pathTemplate: "/api/anime/{id}/episode/{ep}",
  };

  function get() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, DEFAULTS);
  }

  function set(partial) {
    const current = get();
    const next = Object.assign({}, current, partial);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {}
    return next;
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
  }

  function isConfigured() {
    return !!get().baseUrl;
  }

  function buildUrl(animeId, episodeNumber) {
    const cfg = get();
    const path = cfg.pathTemplate
      .replace("{id}", encodeURIComponent(animeId))
      .replace("{ep}", encodeURIComponent(episodeNumber));
    return cfg.baseUrl.replace(/\/+$/, "") + path;
  }

  window.BackendConfig = { DEFAULTS, get, set, clear, isConfigured, buildUrl };
})();
