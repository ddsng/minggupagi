/**
 * Resolver — the adapter between your personal sources (websites you add
 * yourself in the Pengaturan API tab, with a data shape similar to
 * HiAnime/AniChan/Otakudesu's) and the Player data contract (see
 * README.md). It does not fetch from any third-party site on its own: the
 * list of websites, their API keys and the endpoint path all come from
 * js/backend-config.js. Until you add at least one website there, this
 * fails honestly instead of silently hitting somewhere unintended.
 *
 * Automatic failover: sources are tried in the order you listed them
 * (top to bottom). If one is unreachable, returns a bad status, or its
 * JSON doesn't parse, the next one is tried — same idea as Shisen's
 * StreamResolver chain, except every entry is a website you control.
 *
 * The one thing still code-only is `mapResponse()` below: rename the
 * right-hand fields to match whatever JSON your sites actually return.
 */
(function () {
  "use strict";

  /**
   * Translates a source's raw JSON into the Player data contract.
   */
  function mapResponse(raw, anime, episodeNumber, sourceName) {
    const sources = (raw.servers || raw.sources || []).map((s) => ({
      server: s.name || s.server || sourceName || "Server",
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
   * `episodeNumber`, trying each configured website in order until one
   * succeeds. Returns a Player-ready object. Throws, with a message meant
   * to be shown to the user, only once every website has failed (or none
   * is configured) — callers should NOT fabricate sources on failure.
   */
  async function getEpisode(anime, episodeNumber) {
    const cfg = window.BackendConfig.get();
    const sources = cfg.sources.filter((s) => s.baseUrl);

    if (!sources.length) {
      throw new Error("Belum ada website yang diatur. Tambahkan minimal satu di tab Pengaturan API.");
    }

    const failures = [];
    for (const source of sources) {
      const label = source.name || source.baseUrl;
      try {
        const res = await fetch(window.BackendConfig.buildUrl(source, anime.id, episodeNumber), {
          headers: source.apiKey ? { Authorization: "Bearer " + source.apiKey } : {},
        });
        if (!res.ok) {
          failures.push(label + ": status " + res.status);
          continue;
        }
        const raw = await res.json();
        return mapResponse(raw, anime, episodeNumber, label);
      } catch (e) {
        failures.push(label + ": " + e.message);
        continue;
      }
    }

    throw new Error("Semua website gagal — " + failures.join(" | "));
  }

  window.Resolver = { getEpisode };
})();
