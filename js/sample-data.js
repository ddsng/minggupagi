// Data contoh — GANTI dengan data asli dari sumbermu sendiri.
// Lihat README.md untuk kontrak struktur data lengkapnya.
//
// Stream di bawah ini pakai contoh HLS publik (Big Buck Bunny, konten bebas
// lisensi) hanya supaya player bisa langsung dicoba tanpa setup apa-apa.

window.SAMPLE_EPISODE = {
  anime: {
    id: "demo-anime",
    title: "Demo Anime",
    poster: ""
  },
  episode: {
    number: 1,
    title: "Episode Percobaan Player"
  },
  sources: [
    {
      server: "Server 1 (HLS demo)",
      quality: "Adaptive",
      url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      type: "hls"
    },
    {
      server: "Server 2 (MP4 demo)",
      quality: "480p",
      url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      type: "mp4"
    }
  ],
  subtitles: [
    // Kosongkan array ini, atau isi dengan URL .vtt asli dari sumbermu.
    // Contoh:
    // { lang: "id", label: "Indonesia", url: "https://contoh.com/sub-id.vtt", default: true },
  ],
  skip: {
    intro: { start: 0, end: 15 },
    outro: { start: 9999, end: 9999 } // set ke durasi asli episode kalau ada
  },
  nextEpisode: {
    number: 2,
    available: false
  }
};
