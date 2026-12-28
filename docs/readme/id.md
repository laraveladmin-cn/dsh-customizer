# DSH Customizer · dsh-customizer

**Pusat konfigurasi visual untuk DeepSeek Harness: sesuaikan DSH dengan nama CRM, logo, entri akun, dan endpoint login/sinkronisasi opsional. Mendukung konfigurasi terkelola server, pengaturan manual lokal, gambar lokal terkelola, dan dokumen integrasi publik yang dapat dibaca langsung oleh agen server.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · **Bahasa Indonesia** · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.1 · DSH `^0.4.0-rc.1` · MIT

## Pratinjau

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Masalah yang diselesaikan

Saat sebuah organisasi men-deploy DSH, branding, entri login, dan endpoint sinkronisasi biasanya dikelola oleh server CRM, bukan diisi oleh setiap karyawan di setiap mesin. DSH Customizer menambahkan pusat konfigurasi di bawah **Plugin → DSH Customizer → Pengaturan**. Administrator deployment dapat memasukkan URL bootstrap server dan melihat pratinjau konfigurasinya, atau mengatur merek dan antarmuka secara manual bila server tidak tersedia. Kedua sumber bersifat saling eksklusif dan tidak pernah digabungkan.

## Fitur

- **Konfigurasi terkelola server**: masukkan URL bootstrap lengkap; plugin mengambil dan memvalidasi respons kontrak 1.x, menampilkan pratinjau, lalu menyimpan hanya setelah konfirmasi. Kegagalan menampilkan alasannya dan tidak pernah beralih diam-diam ke pengaturan manual.
- **Setelan manual**: nama merek, judul halaman, logo/favicon, entri akun di sudut kiri bawah, visibilitas pengaturan akun resmi, interval sinkronisasi, dan endpoint OAuth/entitlements opsional. Pengaturan merek dan antarmuka tetap dapat disimpan meskipun endpoint login dan sinkronisasi belum lengkap.
- **Gambar lokal terkelola**: logo PNG/JPEG/WebP dan favicon PNG/ICO/SVG statis. Host memvalidasi format, dimensi, dan ukuran, menyimpan konten di direktori data plugin berdasarkan hash konten, dan dalam konfigurasi hanya menyimpan referensi `asset:<id>` — tidak pernah jalur lokal asli.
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

1. Di **Konfigurasi server**, tempel URL bootstrap lengkap dari server CRM Anda, klik **Verifikasi dan baca konfigurasi**, tinjau pratinjau, lalu klik **Terapkan konfigurasi**.
2. Jika tidak ada server, beralih ke **Setelan manual**, masukkan nama merek, lalu simpan. Isi logo, favicon, entri akun, interval sinkronisasi, dan endpoint login/sinkronisasi lengkap sesuai kebutuhan.
3. Di **Dokumentasi integrasi server**, salin URL dokumen publik dan kirimkan ke agen server Anda. Dokumen tersebut menautkan ke kontrak lengkap dan OpenAPI.
4. Untuk menghapus konfigurasi, gunakan **Hapus konfigurasi** di bagian konfigurasi aktif lalu konfirmasi. Penghapusan membersihkan cache plugin, gambar terkelola, dan status plugin berikutnya tanpa memengaruhi akun asli DSH.

## Integrasi server

Panduan integrasi publik (tersedia setelah menerbitkan `@laraveladmin/dsh-customizer@0.1.1`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`

Panduan ini berisi tautan publik yang disematkan versinya ke kontrak lengkap dan OpenAPI. Implementasi server tidak boleh bergantung pada jalur lokal di dalam direktori pemasangan plugin; kontrak publik dan OpenAPI adalah satu-satunya sumber kebenaran.

## Cakupan saat ini (0.1.x)

Rilis ini mengimplementasikan pusat konfigurasi, validasi/pratinjau bootstrap server, pengaturan manual, gambar lokal terkelola, penghapusan konfigurasi, URL dokumen publik, entri dukungan, dan antarmuka multibahasa lengkap. **Belum diimplementasikan**: login OAuth dan penyimpanan token, sinkronisasi entitlements, perutean model dan model bawaan, pemasangan MCP dinamis, pengiriman skill, dan penerapan visibilitas UI akun. Jangan menganggap kemampuan yang direncanakan ini sudah tersedia dalam rilis ini. Branding antarmuka utama DSH kini diterapkan: logo dan nama sidebar serta ikon layar sesi baru mengikuti konfigurasi aktif; menghapus konfigurasi memulihkan merek resmi DSH.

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
