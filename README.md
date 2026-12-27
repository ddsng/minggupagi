# Anime Web

Aplikasi web katalog anime + video player, murni HTML/CSS/JS (tanpa
framework/build step). Metadata (judul, sinopsis, jadwal, genre, dll) dari
**AniList** (API publik & gratis). Player **tidak melakukan scraping atau
resolving** ke situs manapun — dia hanya memutar URL stream (HLS/MP4) dan
subtitle yang kamu suplai sendiri lewat satu objek data JavaScript.

## Struktur halaman

| Halaman | File | Sumber data |
|---|---|---|
| Beranda | `index.html` | AniList (trending/populer/top) + localStorage (lanjutkan menonton) |
| Jadwal | `jadwal.html` | AniList (airing schedule minggu ini, Asia/Jakarta) |
| Katalog | `katalog.html` | AniList (search + filter genre/status/tipe/sort, berpaginasi) |
| Detail | `detail.html?id=<anilistId>` | AniList (sinopsis, info, genre) + Kitsu (judul/sinopsis/tanggal tayang per episode, pelengkap) |
| Riwayat | `riwayat.html` | localStorage (episode yang ditandai "sudah ditonton") |
| Favorit | `favorit.html` | localStorage |
| Pengaturan API | `pengaturan.html` | localStorage (Base URL, pola endpoint, API key backend-mu) |
| Player | `player.html` | **Kamu sendiri** — lihat bagian Player di bawah |

Semua halaman berbagi:
- `css/site.css` — tema & komponen (nav, kartu anime, grid, dll)
- `js/api.js` — client GraphQL AniList (konten dewasa difilter dengan `isAdult: false`)
- `js/store.js` — localStorage: favorit & riwayat/status ditonton
- `js/ui.js` — nav bar + kartu anime + toast, dipakai semua halaman
- `js/resolver.js` — adapter ke backend/sumber stream personalmu (dipakai Detail; lihat bagian di bawah)

## Menjalankan

```bash
python3 -m http.server 8080
```

Lalu buka `http://localhost:8080`. Harus lewat server lokal (bukan
`file://`), supaya fetch ke API AniList dan localStorage jalan normal.

## Alur Pengaturan API → Resolver → Player

Buka tab **API** (`pengaturan.html`) untuk menyambungkan katalog ini ke
backend/sumber personalmu — tidak perlu edit kode untuk koneksi dasar:

1. Isi **Base URL** (alamat server backend-mu), **Pola endpoint episode**
   (default `/api/anime/{id}/episode/{ep}` — `{id}` diganti id AniList,
   `{ep}` diganti nomor episode), dan **API Key** kalau perlu. Klik
   **Tes Koneksi** untuk cek server-nya hidup, lalu **Simpan**.
2. Di halaman Detail, mengklik episode memanggil
   `Resolver.getEpisode(anime, episodeNumber)` (`js/resolver.js`), yang
   memakai pengaturan di atas (`js/backend-config.js`, tersimpan di
   localStorage) untuk fetch ke backend-mu.
3. **Belum diatur / backend mati** → resolver melempar error, episode tetap
   dibuka di `player.html` tapi pesannya jujur: *"Backend belum
   disambungkan..."* atau *"Tidak bisa menghubungi backend: ..."* —
   **bukan** memutar video contoh seolah-olah itu episode asli.
4. **Response field-nya beda dari contoh di tab API** → sunting
   `mapResponse()` di `js/resolver.js` (satu-satunya bagian yang masih
   butuh edit kode) supaya field JSON backend-mu terpetakan dengan benar.

Sudah diuji end-to-end dengan backend tiruan: Pengaturan API → Resolver →
`player.html` benar-benar memutar video & menampilkan judul episode dari
response backend tersebut.

### Penyimpanan pengaturan API

Key localStorage `shisen_web_player::backend_config` — `{ baseUrl,
apiKey, pathTemplate }`, tersimpan di browser ini saja.

## Kontrak data Player (`Player.load(data)`)

```js
{
  anime: { id: "anime-123", title: "Judul Anime", poster: "https://.../poster.jpg" },
  episode: { number: 1, title: "Judul Episode" },  // title opsional
  sources: [                            // minimal 1, boleh lebih (ganti server)
    { server: "Server 1", quality: "1080p", url: "https://contoh.com/master.m3u8", type: "hls" },
    { server: "Server 2", quality: "720p",  url: "https://contoh.com/video.mp4",   type: "mp4" }
  ],
  subtitles: [                          // opsional, boleh []
    { lang: "id", label: "Indonesia", url: "https://contoh.com/sub-id.vtt", default: true }
  ],
  skip: {                               // opsional — detik
    intro: { start: 0,    end: 90 },
    outro: { start: 1370, end: 1430 }
  },
  nextEpisode: { number: 2, available: true }   // opsional
}
```

Subtitle harus format `.vtt`. Kalau sumbermu `.srt`, konversi dulu di
backend (ganti koma→titik di timestamp, tambah header `WEBVTT`).

## Fitur player (`player.html`)

- HLS (via hls.js) dan MP4 native
- Ganti server/kualitas tanpa reload halaman (posisi playback dipertahankan)
- Subtitle multi-bahasa: ukuran, jarak dari bawah, opacity latar — tersimpan
  di `localStorage`
- Lanjutkan menonton (resume) per anime+episode, tersimpan di `localStorage`
  dengan key `shisen_web_player::progress::<animeId>::<epNumber>`
- Skip intro/outro otomatis dari rentang `skip`, bisa dimatikan
- Picture-in-Picture, fullscreen, kontrol keyboard (Space/K, J/L, ←/→, ↑/↓, F, M)
- `js/sample-data.js` — contoh data (stream publik bebas lisensi) supaya
  `player.html` bisa langsung dicoba berdiri sendiri tanpa setup apa-apa

## Penyimpanan lokal (localStorage)

Semua di bawah prefix `shisen_web_player::`, murni di browser pengguna,
tidak pernah dikirim ke mana pun:
- `favorites` — daftar anime favorit
- `history` — per anime: episode yang ditandai ditonton + waktu terakhir
- `settings` — preferensi player (ukuran subtitle, dll)
- `progress::<animeId>::<epNumber>` — posisi playback terakhir per episode

## AniList + Kitsu — bagaimana keduanya dipakai bersama

Halaman Detail memanggil AniList dulu (judul, sinopsis, genre, skor, dan
`streamingEpisodes` kalau ada — tapi daftar ini sering tidak lengkap/tidak
berurutan untuk serial panjang). Setelah itu, **secara non-blocking**, dia
mencari judul yang sama di Kitsu (`filter[text]=<judul>`) dan mengambil
`/anime/{id}/episodes` untuk melengkapi: judul episode yang hilang,
sinopsis per episode (muncul sebagai tooltip saat hover baris episode),
dan tanggal tayang. Kalau Kitsu tidak menemukan judul yang cocok, atau
request-nya gagal, halaman tetap tampil normal dengan data AniList saja —
pencarian Kitsu tidak pernah membuat halaman gagal dimuat.

Sudah diuji nyata dengan dua kasus:
- **Attack on Titan** (`id=16498`) — AniList `streamingEpisodes`-nya sudah
  lengkap & bernomor benar; Kitsu cuma menambah tanggal tayang.
- **One Piece** (`id=21`) — di sinilah ditemukan bug nyata: AniList
  `streamingEpisodes` untuk serial ini berisi episode-episode non-urut
  (mis. index ke-1 di array ternyata "Episode 130"), dan kode awal salah
  menomorinya jadi "Episode 1". Sudah diperbaiki di `js/api.js`: nomor
  episode sekarang diambil dari teks judul ("Episode 130 - ...") lewat
  regex, bukan dari posisi array. Untuk episode yang AniList-nya kosong,
  Kitsu mengisi judul & tanggal tayang yang benar.

## Yang belum ada

- Rating IMDb per episode (OMDb API) — disebut di rencana awal, belum
  diimplementasi
- Terjemahan Gemini untuk judul/sinopsis — belum diimplementasi
- Resolver stream apa pun — **memang sengaja tidak dibuat**; itu bagian
  yang kamu isi sendiri lewat tab Pengaturan API + `js/resolver.js`
