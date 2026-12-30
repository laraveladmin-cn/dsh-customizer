# DSH Customizer · dsh-customizer

**Pusat konfigurasi visual untuk DeepSeek Harness: sesuaikan DSH dengan nama sistem kustom, logo, entri akun, dan endpoint login/sinkronisasi opsional. Mendukung konfigurasi terkelola server, pengaturan manual lokal, gambar lokal terkelola, dan dokumen integrasi publik yang dapat dibaca langsung oleh agen server.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · **Bahasa Indonesia** · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.6 · DSH `^0.4.0-rc.1` · MIT

## Pratinjau

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Masalah yang diselesaikan

Saat sebuah organisasi men-deploy DSH, branding, entri login, dan endpoint sinkronisasi biasanya dikelola oleh server sistem kustom, bukan diisi oleh setiap karyawan di setiap mesin. DSH Customizer menambahkan pusat konfigurasi di bawah **Plugin → DSH Customizer → Pengaturan**. Administrator deployment dapat memasukkan URL bootstrap server dan melihat pratinjau konfigurasinya, atau mengatur merek dan antarmuka secara manual bila server tidak tersedia. Kedua sumber bersifat saling eksklusif dan tidak pernah digabungkan.

## Fitur

- **Konfigurasi terkelola server**: masukkan URL bootstrap lengkap; plugin mengambil dan memvalidasi respons kontrak 1.x, menampilkan pratinjau, lalu menyimpan hanya setelah konfirmasi. Kegagalan menampilkan alasannya dan tidak pernah beralih diam-diam ke pengaturan manual.
- **Setelan manual**: nama merek, judul halaman, judul sesi baru, logo/favicon, mode antarmuka akun (akun asli DSH atau akun sistem kustom; memilih akun sistem kustom memerlukan setelan login/sinkronisasi yang lengkap dan valid), interval sinkronisasi, dan endpoint OAuth/entitlements opsional. Setelan login boleh kosong jika hanya menerapkan merek dan antarmuka.
- **Gambar lokal terkelola**: logo PNG/JPEG/WebP dan favicon PNG/ICO/SVG statis. Host memvalidasi format, dimensi, dan ukuran, menyimpan konten di direktori data plugin berdasarkan hash konten, dan dalam konfigurasi hanya menyimpan referensi `asset:<id>` — tidak pernah jalur lokal asli.
- **Mode kompatibilitas ikon aplikasi desktop (macOS / Windows / Linux AppImage)**: halaman pengaturan menambahkan bagian **Ikon aplikasi desktop** untuk menerapkan logo merek aktif (persegi, disarankan ≥512 px; PNG wajib di Windows/Linux) ke ikon aplikasi desktop lokal setelah DSH benar-benar ditutup. Mendukung pembatalan perubahan tertunda, pengembalian saat gagal, **Pulihkan ikon bawaan**, dan skrip pemulihan offline saat halaman pengaturan tidak dapat dibuka; macOS sementara beralih ke tanda tangan ad-hoc, Windows mengubah sumber daya ikon executable terpasang dan menghapus sertifikat Authenticode dari salinan yang ditambal, sedangkan Linux hanya mengubah entri peluncur dan ikon pengguna saat ini. Windows/Linux belum diverifikasi menyeluruh di mesin nyata, jadi uji sebelum produksi; pembaruan DSH mungkin mengharuskan penerapan ulang. Lihat [docs/desktop-icon-compat.md](../desktop-icon-compat.md) dan [usulan ekstensi upstream](../upstream-desktop-app-icon-rfc.md).
- **URL dokumen integrasi publik**: bagian “Dokumentasi integrasi server” menampilkan satu URL dokumen yang diterbitkan secara publik, dengan **Salin URL dokumentasi** dan **Buka dokumentasi**. Agen server dapat membaca URL tersebut untuk mencapai panduan integrasi, kontrak lengkap, dan OpenAPI; halaman ini tidak lagi menyalin seluruh isi prompt atau jalur relatif pemasangan plugin.
- **Tema dan animasi**: halaman menggunakan token tema `--dsw-alias-*` milik DSH dan mengikuti tema terang/gelap DSH. Tab memiliki status terpilih yang jelas dengan transisi geser/pudar yang menghormati preferensi reduced-motion sistem.
- **19 bahasa UI**: mengikuti locale DSH yang aktif: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; bahasa Arab menggunakan tata letak RTL.
- **Dukung proyek**: entri footer menampilkan versi, beranda proyek, paket npm, grup QQ, dan kode QR donasi.
- **Penyimpanan aman**: konfigurasi hanya disimpan melalui `configEditor` DSH. Rute API Host hanya mendengarkan loopback dan memeriksa origin permintaan.

## Instalasi

Setelah dirilis, cari `DSH Customizer` atau `@laraveladmin/dsh-customizer` di pasar plugin DSH. Anda juga dapat menambahkan `market/index.json` dari repositori ini sebagai sumber indeks kustom, lalu mencari di sana.

Minta agen untuk memasangnya:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Untuk checkout lokal selama pengembangan, pilih direktori ini di **Plugin → Tambahkan plugin**, atau panggil `install_bundle` pada `plugin_manager` dengan jalur direktori absolut. Setelah terpasang, buka **Plugin → DSH Customizer → Pengaturan**. Jangan pernah mengedit `package.json` atau `cordis.patch.yml` milik profil secara manual.

## Penggunaan

1. Di **Konfigurasi server**, tempel URL bootstrap lengkap dari server sistem kustom Anda, klik **Verifikasi dan baca konfigurasi**, tinjau pratinjau, lalu klik **Terapkan konfigurasi**.
2. Jika tidak ada server, beralih ke **Setelan manual**, masukkan nama merek, lalu simpan. Isi logo, favicon, entri akun, interval sinkronisasi, dan endpoint login/sinkronisasi lengkap sesuai kebutuhan.
3. Untuk menerapkan merek ke ikon aplikasi desktop lokal, klik **Terapkan sebagai ikon desktop** di bagian **Ikon aplikasi desktop**, lalu tutup DSH sepenuhnya dan buka kembali. Anda dapat membatalkan sebelum keluar dan memulihkan ikon bawaan kapan saja.
4. Di **Dokumentasi integrasi server**, salin URL dokumen publik dan kirimkan ke agen server Anda. Dokumen tersebut menautkan ke kontrak lengkap dan OpenAPI.
5. Untuk menghapus konfigurasi, gunakan **Hapus konfigurasi** di bagian konfigurasi aktif lalu konfirmasi. Penghapusan membersihkan cache plugin, gambar terkelola, dan status plugin berikutnya tanpa memengaruhi akun asli DSH.

## Integrasi server

Panduan integrasi publik (tersedia setelah menerbitkan `@laraveladmin/dsh-customizer@0.2.6`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.6/lib/SERVER_AGENT_GUIDE.md`

Panduan ini berisi tautan publik yang disematkan versinya ke kontrak lengkap dan OpenAPI. Implementasi server tidak boleh bergantung pada jalur lokal di dalam direktori pemasangan plugin; kontrak publik dan OpenAPI adalah satu-satunya sumber kebenaran.

## Cakupan saat ini

Lihat `CHANGELOG.md` di akar repositori untuk fitur terbaru yang diimplementasikan, catatan kompatibilitas, dan status verifikasi. Permukaan akun kini dipilih oleh satu mode akun, bukan sakelar pengaturan akun terpisah.

## Pengembangan

```bash
pnpm install
pnpm run build       # bangun lib/client.js dan panduan publik lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # berkas kode tulisan tangan harus <= 800 baris
pnpm test            # runner tes Node
pnpm run verify      # build + pemeriksaan baris + tes
pnpm run index       # bangun market/index.json
pnpm run docs:check  # verifikasi URL dokumentasi publik setelah penerbitan
```

Aturan proyek ada di [AGENTS.md](../../AGENTS.md), arsitektur dan milestone di [docs/code-structure.md](../code-structure.md), dan langkah rilis di [docs/RELEASE.md](../RELEASE.md). Kontrak server lengkap ada di [docs/server-api-contract.md](../server-api-contract.md) dan [docs/server-api-openapi.yaml](../server-api-openapi.yaml); sumber panduan ada di [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Dukung proyek

Jika DSH Customizer bermanfaat bagi Anda, Anda dapat mentraktir penulis secangkir kopi. Dukungan sepenuhnya sukarela dan tidak pernah memengaruhi lisensi sumber terbuka, fitur, atau pembaruan.

- Grup QQ: **391528810**
- [Kode QR Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [Kode QR WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Entri dalam plugin: **Dukung proyek** di bagian bawah halaman konfigurasi

## Lisensi

MIT © 2026 zhangshiping
