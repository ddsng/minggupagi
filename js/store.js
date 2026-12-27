/**
 * Local-only persistence: favorites and per-episode "watched" marks used to
 * build the Riwayat (history / continue-watching) page. Everything lives in
 * localStorage on the user's own browser — nothing is sent anywhere.
 */
(function () {
  "use strict";

  const PREFIX = "shisen_web_player::";
  const FAVORITES_KEY = PREFIX + "favorites";
  const HISTORY_KEY = PREFIX + "history";

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function animeMetaOf(anime) {
    return {
      id: anime.id,
      title: anime.title,
      poster: anime.poster,
      episodes: anime.episodes,
      format: anime.format,
      score: anime.score,
      year: anime.year,
    };
  }

  // ---------- Favorites ----------

  function getFavorites() {
    const map = readJson(FAVORITES_KEY, {});
    return Object.values(map).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  }

  function isFavorite(animeId) {
    const map = readJson(FAVORITES_KEY, {});
    return !!map[animeId];
  }

  function toggleFavorite(anime) {
    const map = readJson(FAVORITES_KEY, {});
    if (map[anime.id]) {
      delete map[anime.id];
    } else {
      map[anime.id] = Object.assign(animeMetaOf(anime), { addedAt: Date.now() });
    }
    writeJson(FAVORITES_KEY, map);
    return !!map[anime.id];
  }

  // ---------- History / watched marks ----------

  function getHistoryMap() {
    return readJson(HISTORY_KEY, {});
  }

  function getHistory() {
    const map = getHistoryMap();
    return Object.values(map).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function getEntry(animeId) {
    const map = getHistoryMap();
    return map[animeId] || null;
  }

  function getWatchedEpisodes(animeId) {
    const entry = getEntry(animeId);
    return entry ? entry.watched.slice() : [];
  }

  function isWatched(animeId, episodeNumber) {
    const entry = getEntry(animeId);
    return !!(entry && entry.watched.includes(episodeNumber));
  }

  function setWatched(anime, episodeNumber, watched) {
    const map = getHistoryMap();
    const id = anime.id;
    const entry = map[id] || { meta: animeMetaOf(anime), watched: [], updatedAt: 0 };
    entry.meta = animeMetaOf(anime); // keep meta fresh
    const set = new Set(entry.watched);
    if (watched) set.add(episodeNumber);
    else set.delete(episodeNumber);
    entry.watched = Array.from(set).sort((a, b) => a - b);
    entry.lastEpisode = episodeNumber;
    entry.updatedAt = Date.now();
    map[id] = entry;
    writeJson(HISTORY_KEY, map);
    return entry;
  }

  function removeHistory(animeId) {
    const map = getHistoryMap();
    delete map[animeId];
    writeJson(HISTORY_KEY, map);
  }

  window.Store = {
    getFavorites,
    isFavorite,
    toggleFavorite,
    getHistory,
    getEntry,
    getWatchedEpisodes,
    isWatched,
    setWatched,
    removeHistory,
  };
})();
