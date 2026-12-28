/**
 * Backend connection settings, editable from the Pengaturan API tab
 * (pengaturan.html) instead of hand-editing js/resolver.js. Stored only in
 * this browser's localStorage — never sent anywhere except as the actual
 * request resolver.js makes to the URL(s) you enter here.
 *
 * Supports MULTIPLE sources (websites), tried in order: if the first
 * fails (unreachable, bad status, bad JSON), resolver.js automatically
 * moves on to the next one — same failover idea as Shisen's StreamResolver
 * chain, except every entry here is a website *you* add yourself.
 */
(function () {
  "use strict";

  const KEY = "shisen_web_player::backend_config";

  const DEFAULTS = {
    // {id} -> anime id (AniList id as used by the catalog), {ep} -> episode number
    pathTemplate: "/api/anime/{id}/episode/{ep}",
    sources: [], // [{ name, baseUrl, apiKey, pathTemplate? }], tried top to bottom
  };

  function migrate(parsed) {
    // Older versions of this app stored one { baseUrl, apiKey } instead of
    // a sources[] list. Carry it forward as a single-entry list so nobody's
    // saved settings silently disappear.
    if (parsed && parsed.baseUrl && !parsed.sources) {
      return {
        pathTemplate: parsed.pathTemplate || DEFAULTS.pathTemplate,
        sources: [{ name: "Server 1", baseUrl: parsed.baseUrl, apiKey: parsed.apiKey || "" }],
      };
    }
    return parsed;
  }

  function get() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = migrate(JSON.parse(raw));
        return Object.assign({}, DEFAULTS, parsed, { sources: parsed.sources || [] });
      }
    } catch (e) {}
    return Object.assign({}, DEFAULTS, { sources: [] });
  }

  function set(partial) {
    const current = get();
    const next = Object.assign({}, current, partial);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {}
    return next;
  }

  function setSources(sources) {
    return set({ sources });
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
  }

  function isConfigured() {
    return get().sources.some((s) => s.baseUrl);
  }

  function buildUrl(source, animeId, episodeNumber) {
    const cfg = get();
    const template = source.pathTemplate || cfg.pathTemplate;
    const path = template
      .replace("{id}", encodeURIComponent(animeId))
      .replace("{ep}", encodeURIComponent(episodeNumber));
    return source.baseUrl.replace(/\/+$/, "") + path;
  }

  window.BackendConfig = { DEFAULTS, get, set, setSources, clear, isConfigured, buildUrl };
})();
