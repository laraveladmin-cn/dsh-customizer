# DSH Customizer

Sesuaikan DeepSeek Harness dengan branding sistem kustom dan konfigurasi deployment: kelola konfigurasi yang dikelola server atau setelan manual lokal melalui halaman setelan plugin, lalu berikan URL dokumen integrasi publik langsung kepada agen server.

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · **Bahasa Indonesia** · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

## Fitur

- **Pusat konfigurasi**: satu halaman beralih antara **Konfigurasi server** dan **Setelan manual**, dengan status terpilih yang jelas, penanda geser, dan transisi pudar konten.
- **Konfigurasi server**: masukkan URL bootstrap lengkap, validasi dan lihat pratinjaunya, lalu terapkan. Kegagalan menggunakan kode kesalahan terlokalisasi yang stabil.
- **Setelan manual**: nama merek, judul halaman, judul sesi baru, logo/favicon, mode antarmuka akun (akun asli DSH atau akun sistem kustom; memilih akun sistem kustom memerlukan setelan login/sinkronisasi yang lengkap dan valid), interval sinkronisasi, dan endpoint OAuth/entitlements opsional. Setelan login boleh kosong jika hanya menerapkan merek dan antarmuka.
- **Gambar lokal**: Host memvalidasi logo PNG/JPEG/WebP dan favicon PNG/ICO/SVG statis, menyimpannya berdasarkan alamat konten di direktori data plugin, dan konfigurasi hanya menyimpan referensi terkelola atau URL HTTPS.
- **Dokumentasi integrasi publik**: satu URL “Dokumentasi integrasi server” publik dengan tindakan salin dan buka. Dokumen itu menautkan ke kontrak lengkap dan OpenAPI; halaman tidak menyalin isi prompt atau jalur relatif lokal.
- **Tema, bahasa, dan animasi**: mengikuti tema dan locale DSH, mendukung 19 bahasa (termasuk RTL Arab) dan preferensi reduced-motion.
- **Dukung proyek**: entri footer menampilkan versi, beranda proyek, paket npm, grup QQ, dan kode QR donasi.

## Dua sumber konfigurasi

- **Konfigurasi server** berlaku saat `serviceUrl` tidak kosong. Plugin memvalidasi versi kontrak bootstrap, bidang, origin URL, dan daftar izin endpoint, lalu menampilkan ringkasan sebelum menulis konfigurasi.
- **Setelan manual** berlaku saat `serviceUrl` kosong. Pengaturan merek dan antarmuka dapat disimpan sendiri; login diaktifkan hanya jika semua endpoint login dan sinkronisasi tersedia.
- Sumber tidak pernah digabungkan. Beralih sumber menghapus cache lama, gambar terkelola, atau status sesi lama; penyimpanan dilakukan melalui `configEditor` DSH.

## Sumber daya pengembangan server

Bagian “Dokumentasi integrasi server” menampilkan URL panduan publik yang berversi. Salin untuk agen server; jangan kirim jalur di dalam direktori pemasangan plugin. Panduan ini menautkan ke dokumen kontrak dan OpenAPI dari versi rilis yang sama.

## Bahasa dan tema

Locale yang didukung: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Sebagian locale sudah terpasang di DSH dan sisanya disediakan oleh paket bahasa DSH; plugin mendaftarkan setiap kamus. Plugin tidak memiliki pemilih tema atau bahasa sendiri.

## Cakupan saat ini

Lihat `CHANGELOG.md` di akar repositori untuk fitur terbaru yang diimplementasikan, catatan kompatibilitas, dan status verifikasi. Permukaan akun kini dipilih oleh satu mode akun, bukan sakelar pengaturan akun terpisah.

## Data dan izin

- Konfigurasi berada di profil DSH saat ini dan ditulis melalui `configEditor`.
- Gambar lokal dan cache bootstrap berada di direktori data plugin serta disajikan melalui rute loopback terautentikasi dengan pembatasan permintaan Host/Origin.
- Rilis ini tidak meminta atau menyimpan token karyawan maupun kredensial model/MCP.

## Lisensi

MIT
