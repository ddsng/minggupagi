/**
 * AniList GraphQL client — metadata only (titles, synopsis, posters,
 * schedule, genres). No streaming/resolving of any kind happens here.
 * Public, free API: https://anilist.co/graphiql
 */
(function () {
  "use strict";

  const ENDPOINT = "https://graphql.anilist.co";
  const cache = new Map(); // in-memory cache for this page load
  const CACHE_TTL = 5 * 60 * 1000;

  async function gql(query, variables) {
    const key = JSON.stringify({ query, variables });
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_TTL) return cached.data;

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error("AniList API error " + res.status + ": " + body.slice(0, 200));
    }
    const json = await res.json();
    if (json.errors) throw new Error(json.errors.map((e) => e.message).join("; "));
    cache.set(key, { data: json.data, at: Date.now() });
    return json.data;
  }

  const MEDIA_FIELDS = `
    id
    idMal
    title { romaji english native }
    coverImage { large extraLarge color }
    bannerImage
    description(asHtml: false)
    averageScore
    popularity
    episodes
    duration
    status
    format
    season
    seasonYear
    genres
    studios(isMain: true) { nodes { name } }
    nextAiringEpisode { episode airingAt }
  `;

  function normalize(m) {
    if (!m) return null;
    return {
      id: m.id,
      idMal: m.idMal,
      title: m.title.english || m.title.romaji || m.title.native,
      titleRomaji: m.title.romaji,
      poster: m.coverImage && (m.coverImage.extraLarge || m.coverImage.large),
      color: m.coverImage && m.coverImage.color,
      banner: m.bannerImage,
      synopsis: (m.description || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""),
      score: m.averageScore,
      episodes: m.episodes,
      duration: m.duration,
      status: m.status,
      format: m.format,
      season: m.season,
      year: m.seasonYear,
      genres: m.genres || [],
      studio: m.studios && m.studios.nodes && m.studios.nodes[0] ? m.studios.nodes[0].name : null,
      nextEpisode: m.nextAiringEpisode || null,
    };
  }

  async function fetchList({ sort, page = 1, perPage = 20, search, genre, status, format }) {
    const query = `
      query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String, $genre: String, $status: MediaStatus, $format: MediaFormat) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage total currentPage lastPage }
          media(type: ANIME, sort: $sort, search: $search, genre: $genre, status: $status, format: $format, isAdult: false) {
            ${MEDIA_FIELDS}
          }
        }
      }
    `;
    const data = await gql(query, { page, perPage, sort, search: search || undefined, genre: genre || undefined, status: status || undefined, format: format || undefined });
    return {
      items: data.Page.media.map(normalize),
      pageInfo: data.Page.pageInfo,
    };
  }

  // ---------- Kitsu (supplemental per-episode metadata) ----------
  // AniList's `streamingEpisodes` is often sparse (missing or only a few
  // entries). Kitsu's `/anime/{id}/episodes` endpoint has fuller per-episode
  // titles, synopses, airdates and thumbnails for most mainstream titles, so
  // the Detail page uses it to fill gaps. Matched by title search since
  // Kitsu has no AniList-id field — best-effort, never fatal if it misses.
  const KITSU_BASE = "https://kitsu.io/api/edge";

  async function kitsuFetch(path) {
    const res = await fetch(KITSU_BASE + path, { headers: { Accept: "application/vnd.api+json" } });
    if (!res.ok) throw new Error("Kitsu API error " + res.status);
    return res.json();
  }

  async function kitsuFindAnimeId(title) {
    const data = await kitsuFetch("/anime?filter[text]=" + encodeURIComponent(title) + "&page[limit]=1");
    const hit = data.data && data.data[0];
    return hit ? hit.id : null;
  }

  async function kitsuEpisodesById(kitsuId, maxEpisodes = 60) {
    const map = {};
    const limit = 20;
    let offset = 0;
    // Capped loop: enough pages for a long season without fetching forever.
    while (offset < maxEpisodes) {
      const data = await kitsuFetch(`/anime/${kitsuId}/episodes?page[limit]=${limit}&page[offset]=${offset}&sort=number`);
      if (!data.data || !data.data.length) break;
      data.data.forEach((ep) => {
        const a = ep.attributes;
        if (a.number == null) return;
        map[a.number] = {
          number: a.number,
          title: a.canonicalTitle || (a.titles && (a.titles.en_us || a.titles.en_jp)) || null,
          synopsis: a.synopsis || null,
          airdate: a.airdate || null,
          thumbnail: a.thumbnail && (a.thumbnail.original || a.thumbnail.small) || null,
        };
      });
      if (data.data.length < limit) break;
      offset += limit;
    }
    return map;
  }

  /** Looks up `title` on Kitsu and returns its episode map ({number: {...}}), or {} if no match / on any failure. */
  async function kitsuEpisodesForTitle(title, maxEpisodes) {
    try {
      const id = await kitsuFindAnimeId(title);
      if (!id) return {};
      return await kitsuEpisodesById(id, maxEpisodes);
    } catch (e) {
      return {};
    }
  }

  const Api = {
    trending: (opts = {}) => fetchList({ sort: ["TRENDING_DESC", "POPULARITY_DESC"], ...opts }),
    popular: (opts = {}) => fetchList({ sort: ["POPULARITY_DESC"], ...opts }),
    topRated: (opts = {}) => fetchList({ sort: ["SCORE_DESC"], ...opts }),
    upcoming: (opts = {}) => fetchList({ sort: ["POPULARITY_DESC"], status: "NOT_YET_RELEASED", ...opts }),
    search: (search, opts = {}) => fetchList({ sort: ["SEARCH_MATCH"], search, ...opts }),
    byGenre: (genre, opts = {}) => fetchList({ sort: ["POPULARITY_DESC"], genre, ...opts }),

    /** Combined filter used by the Katalog page: sort name + optional genre/status/format/search. */
    filter({ sort = "trending", search, genre, status, format, page = 1, perPage = 20 } = {}) {
      const sortMap = {
        trending: ["TRENDING_DESC", "POPULARITY_DESC"],
        popular: ["POPULARITY_DESC"],
        top: ["SCORE_DESC"],
      };
      return fetchList({
        sort: search ? ["SEARCH_MATCH"] : sortMap[sort] || sortMap.trending,
        search,
        genre,
        status,
        format,
        page,
        perPage,
      });
    },

    async genres() {
      const data = await gql(`query { GenreCollection }`, {});
      // Exclude the adult-content tag; isAdult:false is also set on every
      // list query above so explicit titles never surface in this catalog.
      return data.GenreCollection.filter((g) => g.toLowerCase() !== "hentai");
    },

    async byId(id) {
      const query = `
        query ($id: Int) {
          Media(id: $id, type: ANIME, isAdult: false) {
            ${MEDIA_FIELDS}
            streamingEpisodes { title thumbnail url site }
            relations {
              edges {
                relationType(version: 2)
                node { id title { romaji english } coverImage { large } format }
              }
            }
          }
        }
      `;
      const data = await gql(query, { id: Number(id) });
      const anime = normalize(data.Media);
      // AniList's streamingEpisodes list is often a sparse/non-sequential
      // selection (e.g. only a handful of "featured" episodes for a long
      // series like One Piece), NOT a complete 1..N list — so the episode
      // number must come from the title text itself ("Episode 130 - ..."),
      // never from the array index, or episode numbers end up wrong.
      anime.streamingEpisodes = (data.Media.streamingEpisodes || [])
        .map((e) => {
          const m = /episode\s+(\d+)/i.exec(e.title || "");
          return m ? { number: Number(m[1]), title: e.title, thumbnail: e.thumbnail } : null;
        })
        .filter(Boolean);
      anime.relations = (data.Media.relations.edges || [])
        .filter((e) => ["SEQUEL", "PREQUEL", "SIDE_STORY"].includes(e.relationType))
        .map((e) => ({
          relation: e.relationType,
          id: e.node.id,
          title: e.node.title.english || e.node.title.romaji,
          poster: e.node.coverImage && e.node.coverImage.large,
        }));
      return anime;
    },

    /**
     * Airing schedule for the current week (Mon–Sun, local time), grouped by
     * weekday index 0=Senin..6=Minggu.
     */
    async weeklySchedule() {
      const now = new Date();
      const day = (now.getDay() + 6) % 7; // 0=Mon
      const monday = new Date(now);
      monday.setHours(0, 0, 0, 0);
      monday.setDate(now.getDate() - day);
      const nextMonday = new Date(monday);
      nextMonday.setDate(monday.getDate() + 7);

      const query = `
        query ($start: Int, $end: Int, $page: Int) {
          Page(page: $page, perPage: 50) {
            pageInfo { hasNextPage }
            airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
              airingAt
              episode
              media {
                ${MEDIA_FIELDS}
              }
            }
          }
        }
      `;
      const start = Math.floor(monday.getTime() / 1000);
      const end = Math.floor(nextMonday.getTime() / 1000);

      let page = 1;
      const byDay = [[], [], [], [], [], [], []];
      // Cap pages fetched to avoid unbounded loops on a busy week.
      for (let i = 0; i < 6; i++) {
        const data = await gql(query, { start, end, page });
        data.Page.airingSchedules.forEach((s) => {
          const d = new Date(s.airingAt * 1000);
          const idx = (d.getDay() + 6) % 7;
          byDay[idx].push({
            airingAt: s.airingAt,
            episode: s.episode,
            anime: normalize(s.media),
          });
        });
        if (!data.Page.pageInfo.hasNextPage) break;
        page++;
      }
      return byDay;
    },

    kitsu: {
      findAnimeId: kitsuFindAnimeId,
      episodesById: kitsuEpisodesById,
      episodesForTitle: kitsuEpisodesForTitle,
    },
  };

  window.Api = Api;
})();
