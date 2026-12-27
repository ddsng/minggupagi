/**
 * Anime Web Player — generic HLS/MP4 player.
 * Does not fetch, scrape or resolve anything itself: it only plays the
 * source URLs and subtitle URLs given to it via Player.load(data).
 * See README.md for the data contract.
 */
(function () {
  "use strict";

  const video = document.getElementById("video");
  const stage = document.getElementById("playerStage");

  const els = {
    loading: document.getElementById("loadingOverlay"),
    error: document.getElementById("errorOverlay"),
    errorMsg: document.getElementById("errorMessage"),
    retryBtn: document.getElementById("retryBtn"),
    resumeToast: document.getElementById("resumeToast"),
    resumeText: document.getElementById("resumeText"),
    resumeYes: document.getElementById("resumeYes"),
    resumeNo: document.getElementById("resumeNo"),
    skipBtn: document.getElementById("skipBtn"),
    topBar: document.getElementById("topBar"),
    bottomBar: document.getElementById("bottomBar"),
    epTitle: document.getElementById("epTitle"),
    animeTitle: document.getElementById("animeTitle"),
    settingsBtn: document.getElementById("settingsBtn"),
    centerPlay: document.getElementById("centerPlay"),
    playBtn: document.getElementById("playBtn"),
    prevBtn: document.getElementById("prevBtn"),
    nextBtn: document.getElementById("nextBtn"),
    muteBtn: document.getElementById("muteBtn"),
    volumeBar: document.getElementById("volumeBar"),
    seekBar: document.getElementById("seekBar"),
    timeCurrent: document.getElementById("timeCurrent"),
    timeDuration: document.getElementById("timeDuration"),
    serverBtn: document.getElementById("serverBtn"),
    subtitleBtn: document.getElementById("subtitleBtn"),
    pipBtn: document.getElementById("pipBtn"),
    fullscreenBtn: document.getElementById("fullscreenBtn"),
    settingsPanel: document.getElementById("settingsPanel"),
    closeSettings: document.getElementById("closeSettings"),
    serverPanel: document.getElementById("serverPanel"),
    serverList: document.getElementById("serverList"),
    closeServer: document.getElementById("closeServer"),
    subtitlePanel: document.getElementById("subtitlePanel"),
    subtitleList: document.getElementById("subtitleList"),
    closeSubtitle: document.getElementById("closeSubtitle"),
    subSize: document.getElementById("subSize"),
    subOffset: document.getElementById("subOffset"),
    subBg: document.getElementById("subBg"),
    subDelay: document.getElementById("subDelay"),
    subDelayVal: document.getElementById("subDelayVal"),
    autoSkip: document.getElementById("autoSkip"),
  };

  const STORAGE_PREFIX = "shisen_web_player::";
  const SETTINGS_KEY = STORAGE_PREFIX + "settings";

  let hls = null;
  let currentData = null;
  let currentSourceIndex = 0;
  let currentSubtitleIndex = -1;
  let hideControlsTimer = null;
  let skipState = null; // { range: 'intro'|'outro' } when skip button visible
  let settings = loadSettings();

  // ---------- Settings persistence ----------

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return Object.assign(defaultSettings(), JSON.parse(raw));
    } catch (e) {}
    return defaultSettings();
  }

  function defaultSettings() {
    return {
      subSize: 22,
      subOffset: 40,
      subBg: 60,
      subDelay: 0,
      autoSkip: true,
      volume: 100,
      muted: false,
    };
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  function applySubtitleStyle() {
    stage.style.setProperty("--sub-size", settings.subSize + "px");
    stage.style.setProperty("--sub-bg", (settings.subBg / 100).toFixed(2));
    // offset-from-bottom via line positioning is handled per-cue at track load;
    // for simplicity here we nudge the whole video's cue box with padding.
    video.style.paddingBottom = Math.max(0, settings.subOffset - 40) + "px";
  }

  // ---------- Resume progress ----------

  function progressKey(animeId, epNumber) {
    return STORAGE_PREFIX + "progress::" + animeId + "::" + epNumber;
  }

  function saveProgress() {
    if (!currentData || !video.duration) return;
    const { anime, episode } = currentData;
    const key = progressKey(anime.id, episode.number);
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ time: video.currentTime, duration: video.duration, updatedAt: Date.now() })
      );
    } catch (e) {}
  }

  function readProgress(animeId, epNumber) {
    try {
      const raw = localStorage.getItem(progressKey(animeId, epNumber));
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }

  function clearProgress(animeId, epNumber) {
    try {
      localStorage.removeItem(progressKey(animeId, epNumber));
    } catch (e) {}
  }

  // ---------- Loading a source ----------

  function destroyHls() {
    if (hls) {
      hls.destroy();
      hls = null;
    }
  }

  function loadSource(index, resumeTime) {
    const src = currentData.sources[index];
    if (!src) return;
    currentSourceIndex = index;
    els.serverBtn.textContent = src.server + (src.quality ? " · " + src.quality : "");

    showLoading();
    destroyHls();

    const startAt = typeof resumeTime === "number" ? resumeTime : video.currentTime || 0;

    const onReady = () => {
      if (startAt > 0.5) {
        video.currentTime = startAt;
      }
      hideLoading();
    };

    if (src.type === "hls") {
      if (window.Hls && window.Hls.isSupported()) {
        hls = new window.Hls();
        hls.loadSource(src.url);
        hls.attachMedia(video);
        hls.on(window.Hls.Events.MANIFEST_PARSED, onReady);
        hls.on(window.Hls.Events.ERROR, (evt, data) => {
          if (data.fatal) showError("Gagal memuat stream dari " + src.server + ".");
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        // Native HLS (Safari)
        video.src = src.url;
        video.addEventListener("loadedmetadata", onReady, { once: true });
      } else {
        showError("Browser ini tidak mendukung pemutaran HLS.");
        return;
      }
    } else {
      video.src = src.url;
      video.addEventListener("loadedmetadata", onReady, { once: true });
    }

    loadSubtitleTracks();
  }

  function showLoading() {
    els.loading.classList.remove("hidden");
    els.error.classList.add("hidden");
  }
  function hideLoading() {
    els.loading.classList.add("hidden");
  }
  function showError(msg) {
    els.errorMsg.textContent = msg || "Gagal memuat video.";
    els.error.classList.remove("hidden");
    els.loading.classList.add("hidden");
  }

  // ---------- Subtitles ----------

  function loadSubtitleTracks() {
    // Remove existing <track> elements
    Array.from(video.querySelectorAll("track")).forEach((t) => t.remove());

    const subs = (currentData && currentData.subtitles) || [];
    subs.forEach((sub, i) => {
      const track = document.createElement("track");
      track.kind = "subtitles";
      track.label = sub.label || sub.lang;
      track.srclang = sub.lang || "und";
      track.src = sub.url;
      if (sub.default) currentSubtitleIndex = i;
      video.appendChild(track);
    });

    // Apply enabled/disabled state once tracks attach
    setTimeout(() => {
      Array.from(video.textTracks).forEach((tt, i) => {
        tt.mode = i === currentSubtitleIndex ? "showing" : "disabled";
      });
      applySubtitleDelay();
    }, 150);

    renderSubtitleList();
  }

  function applySubtitleDelay() {
    // Shift cue timings by settings.subDelay (seconds). Only works reliably
    // once cues are loaded; re-applied on each track's "load" event too.
    Array.from(video.textTracks).forEach((tt) => {
      if (!tt.cues) return;
      Array.from(tt.cues).forEach((cue) => {
        if (cue._origStart === undefined) {
          cue._origStart = cue.startTime;
          cue._origEnd = cue.endTime;
        }
        cue.startTime = Math.max(0, cue._origStart + settings.subDelay);
        cue.endTime = Math.max(0, cue._origEnd + settings.subDelay);
      });
    });
  }

  function renderSubtitleList() {
    const subs = (currentData && currentData.subtitles) || [];
    els.subtitleList.innerHTML = "";

    const offItem = document.createElement("div");
    offItem.className = "option-item" + (currentSubtitleIndex === -1 ? " active" : "");
    offItem.textContent = "Tidak Ada";
    offItem.addEventListener("click", () => selectSubtitle(-1));
    els.subtitleList.appendChild(offItem);

    subs.forEach((sub, i) => {
      const item = document.createElement("div");
      item.className = "option-item" + (i === currentSubtitleIndex ? " active" : "");
      item.textContent = sub.label || sub.lang;
      item.addEventListener("click", () => selectSubtitle(i));
      els.subtitleList.appendChild(item);
    });

    if (subs.length === 0) {
      const empty = document.createElement("div");
      empty.className = "option-item";
      empty.style.color = "var(--text-dim)";
      empty.style.cursor = "default";
      empty.textContent = "Tidak ada subtitle tersedia untuk episode ini.";
      els.subtitleList.appendChild(empty);
    }
  }

  function selectSubtitle(index) {
    currentSubtitleIndex = index;
    Array.from(video.textTracks).forEach((tt, i) => {
      tt.mode = i === index ? "showing" : "disabled";
    });
    renderSubtitleList();
    closePanels();
  }

  // ---------- Server / source list ----------

  function renderServerList() {
    els.serverList.innerHTML = "";
    currentData.sources.forEach((src, i) => {
      const item = document.createElement("div");
      item.className = "option-item" + (i === currentSourceIndex ? " active" : "");
      item.innerHTML =
        "<span>" + escapeHtml(src.server) + "</span>" +
        (src.quality ? '<span class="option-sub">' + escapeHtml(src.quality) + "</span>" : "");
      item.addEventListener("click", () => {
        if (i !== currentSourceIndex) {
          const t = video.currentTime;
          const wasPlaying = !video.paused;
          loadSource(i, t);
          if (wasPlaying) video.play().catch(() => {});
        }
        closePanels();
      });
      els.serverList.appendChild(item);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ---------- Skip intro/outro ----------

  function checkSkip() {
    if (!currentData || !currentData.skip) {
      els.skipBtn.classList.add("hidden");
      return;
    }
    const t = video.currentTime;
    const { intro, outro } = currentData.skip;

    let active = null;
    if (intro && t >= intro.start && t < intro.end) active = { kind: "intro", end: intro.end };
    else if (outro && t >= outro.start && t < outro.end) active = { kind: "outro", end: outro.end };

    if (active) {
      if (settings.autoSkip) {
        video.currentTime = active.end;
        els.skipBtn.classList.add("hidden");
        return;
      }
      els.skipBtn.textContent = active.kind === "intro" ? "Lewati Intro" : "Lewati Outro";
      els.skipBtn.classList.remove("hidden");
      skipState = active;
    } else {
      els.skipBtn.classList.add("hidden");
      skipState = null;
    }
  }

  els.skipBtn.addEventListener("click", () => {
    if (skipState) {
      video.currentTime = skipState.end;
      els.skipBtn.classList.add("hidden");
    }
  });

  // ---------- Panels ----------

  function closePanels() {
    els.settingsPanel.classList.add("hidden");
    els.serverPanel.classList.add("hidden");
    els.subtitlePanel.classList.add("hidden");
  }

  els.settingsBtn.addEventListener("click", () => {
    closePanels();
    els.settingsPanel.classList.remove("hidden");
  });
  els.closeSettings.addEventListener("click", closePanels);

  els.serverBtn.addEventListener("click", () => {
    closePanels();
    renderServerList();
    els.serverPanel.classList.remove("hidden");
  });
  els.closeServer.addEventListener("click", closePanels);

  els.subtitleBtn.addEventListener("click", () => {
    closePanels();
    renderSubtitleList();
    els.subtitlePanel.classList.remove("hidden");
  });
  els.closeSubtitle.addEventListener("click", closePanels);

  // ---------- Settings panel inputs ----------

  els.subSize.value = settings.subSize;
  els.subOffset.value = settings.subOffset;
  els.subBg.value = settings.subBg;
  els.subDelay.value = settings.subDelay;
  els.subDelayVal.textContent = settings.subDelay.toFixed(1) + "s";
  els.autoSkip.checked = settings.autoSkip;

  els.subSize.addEventListener("input", () => {
    settings.subSize = Number(els.subSize.value);
    applySubtitleStyle();
    saveSettings();
  });
  els.subOffset.addEventListener("input", () => {
    settings.subOffset = Number(els.subOffset.value);
    applySubtitleStyle();
    saveSettings();
  });
  els.subBg.addEventListener("input", () => {
    settings.subBg = Number(els.subBg.value);
    applySubtitleStyle();
    saveSettings();
  });
  els.subDelay.addEventListener("input", () => {
    settings.subDelay = Number(els.subDelay.value);
    els.subDelayVal.textContent = settings.subDelay.toFixed(1) + "s";
    applySubtitleDelay();
    saveSettings();
  });
  els.autoSkip.addEventListener("change", () => {
    settings.autoSkip = els.autoSkip.checked;
    saveSettings();
  });

  // ---------- Playback controls ----------

  function togglePlay() {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function updatePlayIcon() {
    const playing = !video.paused && !video.ended;
    els.playBtn.querySelector(".icon-play").classList.toggle("hidden", playing);
    els.playBtn.querySelector(".icon-pause").classList.toggle("hidden", !playing);
  }

  els.playBtn.addEventListener("click", togglePlay);
  els.centerPlay.addEventListener("click", togglePlay);

  els.prevBtn.addEventListener("click", () => { video.currentTime = Math.max(0, video.currentTime - 10); });
  els.nextBtn.addEventListener("click", () => { video.currentTime = Math.min(video.duration || Infinity, video.currentTime + 10); });

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  let seeking = false;
  els.seekBar.addEventListener("input", () => {
    seeking = true;
    const pct = Number(els.seekBar.value) / 1000;
    els.timeCurrent.textContent = formatTime((video.duration || 0) * pct);
  });
  els.seekBar.addEventListener("change", () => {
    const pct = Number(els.seekBar.value) / 1000;
    video.currentTime = (video.duration || 0) * pct;
    seeking = false;
  });

  video.addEventListener("timeupdate", () => {
    if (!seeking && video.duration) {
      els.seekBar.value = Math.round((video.currentTime / video.duration) * 1000);
    }
    els.timeCurrent.textContent = formatTime(video.currentTime);
    checkSkip();
  });

  video.addEventListener("loadedmetadata", () => {
    els.timeDuration.textContent = formatTime(video.duration);
  });

  video.addEventListener("play", () => { updatePlayIcon(); scheduleAutoHide(); });
  video.addEventListener("pause", () => { updatePlayIcon(); showControls(); });
  video.addEventListener("ended", () => { updatePlayIcon(); showControls(); });
  video.addEventListener("waiting", showLoading);
  video.addEventListener("playing", hideLoading);
  video.addEventListener("error", () => showError("Terjadi kesalahan saat memutar video."));

  setInterval(saveProgress, 5000);
  window.addEventListener("beforeunload", saveProgress);

  // ---------- Volume ----------

  els.volumeBar.value = settings.volume;
  video.volume = settings.volume / 100;
  video.muted = settings.muted;

  els.volumeBar.addEventListener("input", () => {
    settings.volume = Number(els.volumeBar.value);
    video.volume = settings.volume / 100;
    video.muted = settings.volume === 0;
    settings.muted = video.muted;
    updateMuteIcon();
    saveSettings();
  });

  els.muteBtn.addEventListener("click", () => {
    video.muted = !video.muted;
    settings.muted = video.muted;
    updateMuteIcon();
    saveSettings();
  });

  function updateMuteIcon() {
    els.muteBtn.querySelector(".icon-vol-on").classList.toggle("hidden", video.muted);
    els.muteBtn.querySelector(".icon-vol-off").classList.toggle("hidden", !video.muted);
  }
  updateMuteIcon();

  // ---------- PiP & Fullscreen ----------

  els.pipBtn.addEventListener("click", async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch (e) {
      console.warn("PiP tidak didukung:", e);
    }
  });

  els.fullscreenBtn.addEventListener("click", () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      stage.requestFullscreen().catch(() => {});
    }
  });

  // ---------- Auto-hide controls ----------

  function showControls() {
    stage.classList.remove("controls-hidden");
    clearTimeout(hideControlsTimer);
    if (!video.paused) scheduleAutoHide();
  }
  function scheduleAutoHide() {
    clearTimeout(hideControlsTimer);
    hideControlsTimer = setTimeout(() => {
      stage.classList.add("controls-hidden");
    }, 3000);
  }
  stage.addEventListener("mousemove", showControls);
  stage.addEventListener("click", (e) => {
    // Clicking the stage background (not a control) toggles play.
    if (e.target === els.centerPlay) return;
  });

  // ---------- Keyboard shortcuts ----------

  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    switch (e.key.toLowerCase()) {
      case " ":
      case "k":
        e.preventDefault();
        togglePlay();
        break;
      case "j":
        video.currentTime = Math.max(0, video.currentTime - 10);
        break;
      case "l":
        video.currentTime = Math.min(video.duration || Infinity, video.currentTime + 10);
        break;
      case "arrowleft":
        video.currentTime = Math.max(0, video.currentTime - 5);
        break;
      case "arrowright":
        video.currentTime = Math.min(video.duration || Infinity, video.currentTime + 5);
        break;
      case "arrowup":
        e.preventDefault();
        els.volumeBar.value = Math.min(100, Number(els.volumeBar.value) + 5);
        els.volumeBar.dispatchEvent(new Event("input"));
        break;
      case "arrowdown":
        e.preventDefault();
        els.volumeBar.value = Math.max(0, Number(els.volumeBar.value) - 5);
        els.volumeBar.dispatchEvent(new Event("input"));
        break;
      case "f":
        els.fullscreenBtn.click();
        break;
      case "m":
        els.muteBtn.click();
        break;
    }
    showControls();
  });

  // ---------- Resume prompt ----------

  els.retryBtn.addEventListener("click", () => loadSource(currentSourceIndex));

  function maybeShowResumePrompt() {
    const { anime, episode } = currentData;
    const prog = readProgress(anime.id, episode.number);
    if (prog && prog.time > 5 && prog.duration && prog.time < prog.duration * 0.97) {
      els.resumeText.innerHTML = "Lanjutkan dari <b>" + formatTime(prog.time) + "</b>?";
      els.resumeToast.classList.remove("hidden");

      const onYes = () => {
        loadSource(currentSourceIndex, prog.time);
        els.resumeToast.classList.add("hidden");
        cleanup();
      };
      const onNo = () => {
        clearProgress(anime.id, episode.number);
        els.resumeToast.classList.add("hidden");
        cleanup();
      };
      function cleanup() {
        els.resumeYes.removeEventListener("click", onYes);
        els.resumeNo.removeEventListener("click", onNo);
      }
      els.resumeYes.addEventListener("click", onYes);
      els.resumeNo.addEventListener("click", onNo);
    }
  }

  // ---------- Public API ----------

  function load(data) {
    currentData = data;
    currentSourceIndex = 0;
    currentSubtitleIndex = -1;
    closePanels();

    els.epTitle.textContent = data.episode.title || ("Episode " + data.episode.number);
    els.animeTitle.textContent = data.anime.title + " — Episode " + data.episode.number;

    applySubtitleStyle();
    loadSource(0);
    maybeShowResumePrompt();
  }

  window.Player = { load };

  // If the Katalog's Detail page handed off an episode (see detail.js), it
  // stores the Player data-contract object here before navigating. We never
  // invent stream URLs ourselves: if `sources` is empty (no backend wired up
  // yet) we say so instead of silently playing unrelated sample footage.
  const PENDING_KEY = STORAGE_PREFIX + "pending_episode";
  function tryLoadPending() {
    let raw;
    try {
      raw = sessionStorage.getItem(PENDING_KEY);
      if (raw) sessionStorage.removeItem(PENDING_KEY);
    } catch (e) {
      return false;
    }
    if (!raw) return false;
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return false;
    }
    if (!data) return false;

    els.epTitle.textContent = data.episode.title || "Episode " + data.episode.number;
    els.animeTitle.textContent = data.anime.title + " — Episode " + data.episode.number;

    if (data.sources && data.sources.length) {
      load(data);
    } else {
      showError(
        data.resolverError ||
          "Belum ada sumber stream untuk episode ini. Hubungkan backend-mu lewat js/resolver.js — lihat README.md."
      );
    }
    return true;
  }

  // Auto-load sample data if present, so the page is immediately testable.
  if (!tryLoadPending() && window.SAMPLE_EPISODE) {
    load(window.SAMPLE_EPISODE);
  }
})();
