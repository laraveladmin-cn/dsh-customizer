# DSH Customizer · dsh-customizer

**為 DeepSeek Harness 提供視覺化設定中心的外掛：以自訂系統的名稱、Logo、帳號入口與選用的登入／同步端點，為 DSH 建立品牌識別。支援伺服器自動設定、本機手動設定、外掛管理的本機圖片，以及可供伺服器端代理直接閱讀的公開串接文件。**

[简体中文](../../README.md) · **繁體中文** · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.6 · DSH `^0.4.0-rc.1` · MIT

## 效果預覽

![套用品牌與首屏文案後的 DSH 主介面：側邊欄品牌圖形、品牌名稱、新工作階段首屏品牌圖形與自訂首屏文案](../images/market/applied.zh.webp)

| 英文介面（亮色） | 深色主題（中文） |
| --- | --- |
| ![英文套用介面](../images/market/applied.en.webp) | ![深色套用介面](../images/market/applied.dark.zh.webp) |

| 外掛設定頁（手動設定） | 支持專案彈窗 |
| --- | --- |
| ![外掛設定頁](../images/market/config.zh.webp) | ![支持專案彈窗](../images/market/support.zh.webp) |

## 解決什麼問題

企業部署 DSH 時，品牌、登入入口與同步端點通常由自訂系統伺服器統一管理，不應要求每位員工或每台機器重複填寫。DSH Customizer 在 **外掛 → DSH Customizer → 設定** 中新增設定中心：部署管理員可以輸入伺服器 bootstrap 位址並預覽設定，也可以在沒有伺服器時手動設定品牌與介面。兩種來源互斥，絕不合併。

## 功能

- **伺服器自動設定**：輸入完整的 bootstrap URL；外掛會擷取並驗證契約 1.x 回應，顯示預覽，並且只在確認後儲存。失敗時會顯示原因，不會在未提示的情況下退回手動設定。
- **手動設定**：品牌名稱、頁面標題、新工作階段首屏文案、Logo/Favicon、帳號介面模式（DSH 原生帳號或自訂系統帳號；選擇自訂系統帳號前必須完整填寫並驗證登入／同步設定）、同步週期，以及選用的 OAuth／權益同步端點。僅套用品牌與介面時可不填登入設定。
- **外掛管理的本機圖片**：支援 PNG/JPEG/WebP Logo 與 PNG/ICO/靜態 SVG Favicon。Host 會檢查格式、尺寸與檔案大小，依內容雜湊儲存在外掛資料目錄；設定中只儲存 `asset:<id>` 參照，絕不記錄原始本機路徑。
- **桌面應用程式圖示相容模式（macOS / Windows / Linux AppImage）**：設定頁新增「桌面應用程式圖示」區塊，用目前生效的品牌 Logo（建議正方形 ≥512 px，Windows/Linux 需 PNG）在完全結束 DSH 後取代本機桌面應用程式的圖示。支援取消待執行變更、失敗回復、「還原預設圖示」及設定頁無法開啟時的離線復原指令碼；macOS 會暫時改為 ad-hoc 簽章，Windows 會改寫安裝程式的圖示資源並移除修補副本的 Authenticode 憑證，Linux 只改目前使用者的啟動器項目與圖示。Windows/Linux 尚未完成真實電腦端到端驗證，正式使用前請先測試；DSH 更新後可能需要重新套用。詳見 [docs/desktop-icon-compat.md](../desktop-icon-compat.md)。上游正式擴充點建議見 [docs/upstream-desktop-app-icon-rfc.md](../upstream-desktop-app-icon-rfc.md)。
- **公開串接文件 URL**：「伺服器串接文件」區塊只會顯示一個公開發布的文件 URL，並提供「複製文件位址」和「開啟文件」。伺服器端代理只要讀取該 URL，就能取得串接指南、完整契約與 OpenAPI；頁面不再複製完整提示詞或外掛安裝目錄中的相對路徑。
- **主題與動效**：頁面使用 DSH 的 `--dsw-alias-*` 主題 token，並跟隨 DSH 的淺色／深色主題。頁籤有清楚的選取狀態，以及滑動／淡入轉場，並遵循系統的「減少動態效果」偏好。
- **19 種介面語言**：跟隨 DSH 目前的介面語言：`zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`；阿拉伯語使用 RTL 版面配置。
- **支持專案**：頁尾入口可展開顯示版本、專案首頁、npm 套件、QQ 交流群與贊助 QR Code。
- **安全儲存**：設定只透過 DSH `configEditor` 儲存。Host API 路由僅限本機迴路，並會檢查請求來源。

## 安裝

發布後，可在 DSH 外掛市集搜尋 `DSH Customizer` 或 `@laraveladmin/dsh-customizer`。也可以把本儲存庫的 `market/index.json` 新增為自訂索引來源，再從中搜尋安裝。

在對話中請代理安裝：

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

開發時使用本機原始碼目錄：在 DSH **外掛 → 新增外掛** 中選擇此目錄，或呼叫 `plugin_manager` 的 `install_bundle`，將 target 設為此目錄的絕對路徑。安裝後開啟 **外掛 → DSH Customizer → 設定**。切勿手動編輯 profile 的 `package.json` 或 `cordis.patch.yml`。

## 使用

1. 在 **伺服器設定** 中貼上自訂系統伺服器提供的完整 bootstrap URL，按一下 **驗證並讀取設定**，確認預覽後再按 **套用設定**。
2. 沒有伺服器時，切換到 **手動設定**，輸入品牌名稱並儲存。視需要填寫 Logo、Favicon、帳號入口、同步週期，以及完整的登入／同步端點。
3. 需要把品牌套用到本機桌面應用程式圖示時，在「桌面應用程式圖示」區塊點擊「套用為桌面圖示」，然後完全結束並重新開啟 DSH。可在結束前取消，之後隨時可還原預設圖示。
4. 在 **伺服器串接文件** 中複製公開文件 URL 並傳給伺服器端代理。該文件會連結到完整契約與 OpenAPI。
5. 若要移除設定，請在目前生效設定區塊中選擇 **移除設定** 並確認。移除會清除外掛快取、外掛管理的圖片和後續外掛狀態，不影響 DSH 原生帳號。

## 伺服器串接

公開串接指南（發布 `@laraveladmin/dsh-customizer@0.2.6` 後可用）：

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.6/lib/SERVER_AGENT_GUIDE.md`

這份指南包含帶版本號的公開連結，指向完整契約與 OpenAPI。伺服器實作不得依賴外掛安裝目錄中的本機路徑；公開契約與 OpenAPI 是唯一事實來源。

## 目前範圍

最新已實作功能、相容性說明與驗證狀態以倉庫根目錄的 `CHANGELOG.md` 為準；帳號介面由統一的帳號模式決定，不再提供獨立的官方帳號設定開關。

## 開發

```bash
pnpm install
pnpm run build       # 建置 lib/client.js 與公開串接指南 lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # 手寫程式碼檔案不得超過 800 行
pnpm test            # Node 原生測試
pnpm run verify      # 建置 + 行數檢查 + 測試
pnpm run index       # 產生 market/index.json
pnpm run docs:check  # 發布後檢查公開文件 URL 是否可連線
```

專案規則見 [AGENTS.md](../../AGENTS.md)，架構與里程碑見 [docs/code-structure.md](../code-structure.md)，發布步驟見 [docs/RELEASE.md](../RELEASE.md)。伺服器完整契約位於 [docs/server-api-contract.md](../server-api-contract.md) 與 [docs/server-api-openapi.yaml](../server-api-openapi.yaml)；串接指南原始檔為 [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md)。

## 支持專案

如果 DSH Customizer 對你有幫助，你可以請作者喝杯咖啡。贊助完全出於自願，絕不影響開源授權、功能或更新。

- QQ 交流群：**391528810**
- [支付寶收款碼](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [微信支付收款碼](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- 外掛內入口：設定頁底部的 **支持專案**

## 授權

MIT © 2026 zhangshiping
