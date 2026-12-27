/**
 * Resolver — the adapter between your personal source (the one you're
 * building, with a data shape similar to HiAnime/AniChan/Otakudesu) and the
 * Player data contract (see README.md). It does not fetch from any
 * third-party site on its own: the connection (BASE_URL, API key, endpoint
 * path) is whatever you set in the "Pengaturan API" tab — see
 * js/backend-config.js. Until you set a BASE_URL there, this fails
 * honestly instead of silently hitting somewhere unintended.
 *
 * The one thing still code-only is `mapResponse()` below: rename the
 * right-hand fields to match whatever JSON your backend actually returns.
 */
(function () {
  "use strict";

  /**
   * Translates your backend's raw JSON into the Player data contract.
   */
  function mapResponse(raw, anime, episodeNumber) {
    const sources = (raw.servers || raw.sources || []).map((s) => ({
      server: s.name || s.server || "Server",
      quality: s.quality || s.resolution || null,
      url: s.url || s.streamUrl,
      type: s.type || (/\.m3u8(\?|$)/.test(String(s.url || s.streamUrl)) ? "hls" : "mp4"),
    }));

    const subtitles = (raw.subtitles || raw.subs || []).map((sub) => ({
      lang: sub.lang || sub.language || "und",
      label: sub.label || sub.language || sub.lang || "Subtitle",
      url: sub.url,
      default: !!sub.default,
    }));

    return {
      anime: { id: anime.id, title: anime.title, poster: anime.poster },
      episode: { number: episodeNumber, title: raw.episodeTitle || raw.title || null },
      sources,
      subtitles,
      skip: raw.skip || null,
      nextEpisode: raw.nextEpisode || null,
    };
  }

  /**
   * Fetches episode sources for `anime` (as produced by js/api.js) and
   * `episodeNumber`, using the connection set in Pengaturan API. Returns a
   * Player-ready object. Throws, with a message meant to be shown to the
   * user, when nothing is configured yet or the request fails — callers
   * should NOT fabricate sources on failure.
   */
  async function getEpisode(anime, episodeNumber) {
    const cfg = window.BackendConfig.get();
    if (!cfg.baseUrl) {
      throw new Error("Backend belum disambungkan. Isi alamatnya di tab Pengaturan API.");
    }
    let res;
    try {
      res = await fetch(window.BackendConfig.buildUrl(anime.id, episodeNumber), {
        headers: cfg.apiKey ? { Authorization: "Bearer " + cfg.apiKey } : {},
      });
    } catch (e) {
      throw new Error("Tidak bisa menghubungi backend: " + e.message);
    }
    if (!res.ok) {
      throw new Error("Backend mengembalikan status " + res.status + " untuk episode " + episodeNumber + ".");
    }
    const raw = await res.json();
    return mapResponse(raw, anime, episodeNumber);
  }

  window.Resolver = { getEpisode };
})();
