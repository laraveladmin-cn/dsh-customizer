# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · **Türkçe** · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

DeepSeek Harness'i özel sistem markası ve dağıtım yapılandırmasıyla özelleştirin: eklenti ayarlar sayfasından sunucu yönetimli veya yerel manuel yapılandırmayı yönetin ve herkese açık entegrasyon belgesi URL'sini doğrudan bir sunucu ajanına verin.

## Özellikler

- **Yapılandırma merkezi**: tek bir sayfa **Sunucu yapılandırması** ve **Manuel kurulum** arasında geçiş yapar; net bir seçili durum, kayan gösterge ve içerikte kesişen geçiş bulunur.
- **Sunucu yapılandırması**: tam bootstrap URL'sini girin, doğrulayıp önizleyin, ardından uygulayın. Hatalar kararlı ve yerelleştirilmiş hata kodları kullanır.
- **Manuel kurulum**: marka adı, sayfa başlığı, yeni oturum başlığı, logo/favicon, hesap arayüzü modu (yerel DSH hesabı veya özel sistem hesabı; özel sistem hesabını seçmek için giriş/senkronizasyon ayarlarının eksiksiz ve geçerli olması gerekir), senkronizasyon aralığı ve isteğe bağlı OAuth/entitlements uç noktaları. Yalnızca marka ve arayüz uygulanacaksa giriş ayarları boş bırakılabilir.
- **Yerel görseller**: Host PNG/JPEG/WebP logoları ve PNG/ICO/statik SVG favicon'ları doğrular, bunları içerik adreslemeli olarak eklenti veri dizininde saklar; yapılandırma yalnızca yönetilen referansları veya HTTPS URL'lerini tutar.
- **Herkese açık entegrasyon belgeleri**: kopyalama ve açma eylemleriyle tek bir herkese açık “Sunucu entegrasyon belgeleri” URL'si. Bu belge tam sözleşmeye ve OpenAPI'ye bağlantı verir; sayfa istem gövdesini veya yerel göreli yolları kopyalamaz.
- **Tema, dil ve hareket**: DSH temasını ve dilini izler, 19 dili (Arapça RTL dahil) ve hareketi azaltma tercihini destekler.
- **Projeyi destekleyin**: alt bilgi girişi sürüm, proje ana sayfası, npm paketi, QQ grubu ve bağış QR kodlarını gösterir.

## İki yapılandırma kaynağı

- **Sunucu yapılandırması**, `serviceUrl` boş olmadığında geçerlidir. Eklenti bootstrap sözleşme sürümünü, alanları, URL kaynaklarını ve uç nokta izin listesini doğrular ve yapılandırmayı yazmadan önce bir özet gösterir.
- **Manuel kurulum**, `serviceUrl` boş olduğunda geçerlidir. Marka ve arayüz ayarları tek başına kaydedilebilir; giriş yalnızca giriş ve senkronizasyon uç noktalarının tümü mevcut olduğunda etkinleştirilir.
- Kaynaklar hiçbir zaman birleştirilmez. Kaynak değiştirmek eski önbelleği, yönetilen görselleri veya eski oturum durumunu temizler; kayıt DSH `configEditor` üzerinden yapılır.

## Sunucu geliştirme kaynakları

“Sunucu entegrasyon belgeleri” bölümü sürümlenmiş herkese açık kılavuz URL'sini gösterir. Bunu bir sunucu ajanına kopyalayın; eklenti kurulum dizini içindeki yolları göndermeyin. Kılavuz, aynı sürüm numarasına sahip sözleşme ve OpenAPI belgelerine işaret eder.

## Dil ve tema

Desteklenen diller: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Bazı diller DSH'de yerleşiktir, diğerleri DSH dil paketleriyle sağlanır; eklenti tüm sözlükleri kaydeder. Kendi tema veya dil seçicisi yoktur.

## Mevcut kapsam

En son uygulanan özellikler, uyumluluk notları ve doğrulama durumu için depo kökündeki `CHANGELOG.md` dosyasına bakın. Hesap yüzeyleri artık ayrı bir hesap ayarı anahtarı yerine tek bir hesap moduyla seçilir.

## Veriler ve izinler

- Yapılandırma geçerli DSH profilinde bulunur ve `configEditor` aracılığıyla yazılır.
- Yerel görseller ve bootstrap önbelleği eklenti veri dizininde bulunur ve Host/Origin istek denetimiyle korunan kimlik doğrulamalı loopback rotaları üzerinden sunulur.
- Bu sürüm çalışanlara ait belirteçleri veya model/MCP kimlik bilgilerini istemez ya da saklamaz.

## Lisans

MIT
