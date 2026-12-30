# DSH Customizer · dsh-customizer

**DeepSeek Harness için görsel bir yapılandırma merkezi: DSH'yi özel sistem markası, logosu, hesap girişi ve isteğe bağlı giriş/senkronizasyon uç noktalarıyla özelleştirin. Sunucu yönetimli yapılandırma, yerel manuel kurulum, yönetilen yerel görseller ve sunucu ajanlarının doğrudan okuyabileceği herkese açık bir entegrasyon belgesi sunar.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · **Türkçe** · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.5 · DSH `^0.4.0-rc.1` · MIT

## Önizleme

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Neyi çözer

Bir kuruluş DSH'yi dağıttığında marka, giriş noktası ve senkronizasyon uç noktaları genellikle her çalışanın her makinede yeniden girmesi yerine özel sistem sunucusu tarafından merkezî olarak yönetilir. DSH Customizer, **Eklentiler → DSH Customizer → Ayarlar** altında bir yapılandırma merkezi ekler. Bir dağıtım yöneticisi sunucu bootstrap URL'sini girip yapılandırmayı önizleyebilir veya sunucu yoksa markayı ve arayüzü manuel olarak ayarlayabilir. İki kaynak birbirini dışlar ve hiçbir zaman birleştirilmez.

## Özellikler

- **Sunucu yönetimli yapılandırma**: tam bootstrap URL'sini girin; eklenti sözleşme 1.x yanıtını getirip doğrular, önizleme gösterir ve yalnızca onaydan sonra kaydeder. Hatalar nedenini gösterir ve asla sessizce manuel kuruluma geri dönmez.
- **Manuel kurulum**: marka adı, sayfa başlığı, yeni oturum başlığı, logo/favicon, hesap arayüzü modu (yerel DSH hesabı veya özel sistem hesabı; özel sistem hesabını seçmek için giriş/senkronizasyon ayarlarının eksiksiz ve geçerli olması gerekir), senkronizasyon aralığı ve isteğe bağlı OAuth/entitlements uç noktaları. Yalnızca marka ve arayüz uygulanacaksa giriş ayarları boş bırakılabilir.
- **Yönetilen yerel görseller**: PNG/JPEG/WebP logolar ve PNG/ICO/statik SVG favicon'lar. Host biçimi, boyutları ve dosya boyutunu doğrular, içeriği içerik karmasına göre eklenti veri dizininde saklar ve yapılandırmada yalnızca bir `asset:<id>` referansı tutar — asla özgün yerel yolu değil.
- **Masaüstü uygulama simgesi uyumluluk modu (macOS / Windows / Linux AppImage)**: ayarlar sayfasına, DSH tamamen kapandıktan sonra etkin marka logosunu (kare, ≥512 px önerilir; Windows/Linux'ta PNG gerekir) yerel masaüstü uygulamasının simgesine uygulayan **Masaüstü uygulama simgesi** bölümü eklenir. Bekleyen değişikliği iptal etme, hata durumunda geri alma, **Varsayılan simgeyi geri yükle** ve ayarlar sayfası açılamadığında çevrimdışı kurtarma betiği desteklenir; macOS geçici olarak ad-hoc imzaya geçer, Windows yüklü çalıştırılabilirin simge kaynaklarını değiştirir ve yamalı kopyadan Authenticode sertifikasını kaldırır, Linux ise yalnızca geçerli kullanıcının başlatıcı girdisini ve simgesini değiştirir. Windows/Linux gerçek makinelerde uçtan uca henüz doğrulanmadı, bu nedenle üretimden önce test edin; DSH güncellemesi yeniden uygulamayı gerektirebilir. Bkz. [docs/desktop-icon-compat.md](../desktop-icon-compat.md) ve [upstream uzantı önerisi](../upstream-desktop-app-icon-rfc.md).
- **Herkese açık entegrasyon belgesi URL'si**: “Sunucu entegrasyon belgeleri” bölümü, **Belge URL'sini kopyala** ve **Belgeyi aç** düğmeleriyle herkese açık tek bir belge URL'si gösterir. Bir sunucu ajanı bu URL'yi okuyarak entegrasyon kılavuzuna, tam sözleşmeye ve OpenAPI'ye ulaşabilir; sayfa artık istemin tamamını veya eklenti kurulum dizinindeki göreli yolları kopyalamaz.
- **Tema ve hareket**: sayfa DSH `--dsw-alias-*` tema belirteçlerini kullanır ve DSH'nin açık/koyu temalarını izler. Sekmelerde net bir seçili durum ve sistemin hareketi azaltma tercihine uyan kayan/kesişen bir geçiş vardır.
- **19 arayüz dili**: etkin DSH dilini izler: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; Arapça RTL düzenini kullanır.
- **Projeyi destekleyin**: alt bilgi girişi sürüm, proje ana sayfası, npm paketi, QQ grubu ve bağış QR kodlarını gösterir.
- **Güvenli kayıt**: yapılandırma yalnızca DSH `configEditor` üzerinden kaydedilir. Host API rotaları yalnızca loopback üzerinde dinler ve istek kaynağını denetler.

## Kurulum

Yayınlandıktan sonra DSH eklenti pazarında `DSH Customizer` veya `@laraveladmin/dsh-customizer` aratın. Bu depodaki `market/index.json` dosyasını özel bir dizin kaynağı olarak da ekleyip orada arama yapabilirsiniz.

Bir ajandan kurmasını isteyin:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Geliştirme sırasında yerel bir kaynak kopyası için **Eklentiler → Eklenti ekle** bölümünde bu dizini seçin veya `plugin_manager` `install_bundle` komutunu dizinin mutlak yoluyla çağırın. Ardından **Eklentiler → DSH Customizer → Ayarlar** bölümünü açın. Profilin `package.json` veya `cordis.patch.yml` dosyalarını asla elle düzenlemeyin.

## Kullanım

1. **Sunucu yapılandırması** bölümünde özel sistem sunucunuzun verdiği tam bootstrap URL'sini yapıştırın, **Doğrula ve yapılandırmayı yükle** düğmesine tıklayın, önizlemeyi inceleyin ve ardından **Yapılandırmayı uygula** düğmesine tıklayın.
2. Sunucu yoksa **Manuel kurulum** sekmesine geçin, bir marka adı girin ve kaydedin. Gerektiğinde logo, favicon, hesap girişi, senkronizasyon aralığı ve eksiksiz giriş/senkronizasyon uç noktalarını doldurun.
3. Markayı yerel masaüstü uygulamasının simgesine uygulamak için **Masaüstü uygulama simgesi** bölümünde **Masaüstü simgesi olarak uygula** düğmesine tıklayın, ardından DSH'yi tamamen kapatıp yeniden açın. Çıkmadan önce iptal edebilir ve istediğiniz zaman varsayılan simgeyi geri yükleyebilirsiniz.
4. **Sunucu entegrasyon belgeleri** bölümünde herkese açık belge URL'sini kopyalayıp sunucu ajanınıza gönderin. Belge, tam sözleşmeye ve OpenAPI'ye bağlantı verir.
5. Yapılandırmayı kaldırmak için etkin yapılandırma bölümündeki **Yapılandırmayı kaldır** seçeneğini kullanın ve onaylayın. Kaldırma, DSH'nin yerel hesaplarını etkilemeden eklenti önbelleğini, yönetilen görselleri ve sonraki eklenti durumunu temizler.

## Sunucu entegrasyonu

Herkese açık entegrasyon kılavuzu (`@laraveladmin/dsh-customizer@0.2.5` yayınlandıktan sonra kullanılabilir):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.5/lib/SERVER_AGENT_GUIDE.md`

Kılavuz, tam sözleşmeye ve OpenAPI'ye sürümü sabitlenmiş herkese açık bağlantılar içerir. Sunucu uygulamaları eklenti kurulum dizinindeki yerel yollara güvenmemelidir; herkese açık sözleşme ve OpenAPI tek doğruluk kaynağıdır.

## Mevcut kapsam

En son uygulanan özellikler, uyumluluk notları ve doğrulama durumu için depo kökündeki `CHANGELOG.md` dosyasına bakın. Hesap yüzeyleri artık ayrı bir hesap ayarı anahtarı yerine tek bir hesap moduyla seçilir.

## Geliştirme

```bash
pnpm install
pnpm run build       # lib/client.js ve herkese açık kılavuz lib/SERVER_AGENT_GUIDE.md dosyalarını oluştur
pnpm run check:lines # elle yazılan kod dosyaları <= 800 satır olmalıdır
pnpm test            # Node test çalıştırıcısı
pnpm run verify      # derleme + satır denetimi + testler
pnpm run index       # market/index.json dosyasını oluştur
pnpm run docs:check  # yayından sonra herkese açık belge URL'lerinin erişilebilirliğini doğrula
```

Proje kuralları [AGENTS.md](../../AGENTS.md), mimari ve kilometre taşları [docs/code-structure.md](../code-structure.md), sürüm adımları [docs/RELEASE.md](../RELEASE.md) dosyasındadır. Tam sunucu sözleşmesi [docs/server-api-contract.md](../server-api-contract.md) ve [docs/server-api-openapi.yaml](../server-api-openapi.yaml); kılavuz kaynağı [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md) dosyasındadır.

## Projeyi destekleyin

DSH Customizer size yardımcı olduysa yazara bir kahve ısmarlayabilirsiniz. Destek tamamen gönüllüdür ve açık kaynak lisansını, özellikleri veya güncellemeleri asla etkilemez.

- QQ grubu: **391528810**
- [Alipay QR kodu](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [WeChat Pay QR kodu](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Eklenti içi giriş: yapılandırma sayfasının altında **Projeyi destekleyin**

## Lisans

MIT © 2026 zhangshiping
