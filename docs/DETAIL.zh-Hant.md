# DSH Customizer

以 CRM 品牌與部署設定客製化 DeepSeek Harness：在外掛設定頁面管理伺服器自動設定或本機手動設定，並把公開串接文件 URL 直接交給伺服器端代理。

[简体中文](DETAIL.md) · **繁體中文** · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![套用品牌與首屏文案後的 DSH 主介面：側邊欄品牌圖形、品牌名稱、新工作階段首屏品牌圖形與自訂首屏文案](images/market/applied.zh.webp)

| 英文介面（亮色） | 深色主題（中文） |
| --- | --- |
| ![英文套用介面](images/market/applied.en.webp) | ![深色套用介面](images/market/applied.dark.zh.webp) |

| 外掛設定頁（手動設定） | 支持專案彈窗 |
| --- | --- |
| ![外掛設定頁](images/market/config.zh.webp) | ![支持專案彈窗](images/market/support.zh.webp) |

## 功能

- **設定中心**：同一頁面可在 **伺服器設定** 與 **手動設定** 之間切換，具備清楚的選取狀態、滑動標記與內容淡入轉場。
- **伺服器設定**：輸入完整的 bootstrap URL，驗證並預覽後再套用。失敗時使用穩定的本地化錯誤碼說明原因。
- **手動設定**：品牌名稱、頁面標題、Logo/Favicon、帳號入口、官方「帳號與餘額」設定的顯示控制、同步週期、登入頁說明文案，以及 OAuth／同步端點。使用者名稱、密碼與模型/MCP token 不會在此輸入。
- **本機圖片**：Host 會驗證 PNG/JPEG/WebP Logo 與 PNG/ICO/靜態 SVG Favicon，依內容定址儲存在外掛資料目錄；設定中只保留外掛管理的參照或 HTTPS URL。
- **公開串接文件**：只提供一個公開的「伺服器串接文件」URL，並支援複製與開啟。該文件會連結至完整契約與 OpenAPI；頁面不會複製提示詞全文或本機相對路徑。
- **主題、語言與動效**：跟隨 DSH 主題與語言，支援 19 種語言（包含阿拉伯語 RTL）與「減少動態效果」偏好。
- **支持專案**：底部入口顯示版本、專案首頁、npm 套件、QQ 群組與贊助 QR Code。

## 兩種設定來源

- **伺服器設定**：`serviceUrl` 非空時生效。外掛會驗證 bootstrap 契約版本、欄位、URL 來源與端點允許清單，並在寫入設定前顯示摘要。
- **手動設定**：`serviceUrl` 為空時生效。品牌與介面設定可以單獨儲存；只有登入與同步端點全部填寫後，才會啟用登入。
- 兩種來源絕不合併。切換來源會清除舊快取、外掛管理的圖片或舊工作階段狀態；儲存透過 DSH `configEditor` 完成。

## 伺服器開發資源

「伺服器串接文件」區塊會顯示帶版本號的公開指南 URL。將其複製給伺服器端代理；請勿傳送外掛安裝目錄內的路徑。指南會指向同一發行版本的契約與 OpenAPI 文件。

## 語言與主題

支援的語言：`zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`。部分語言內建於 DSH，其餘由 DSH 語言套件提供；外掛會註冊所有字典。外掛不提供自己的主題或語言選擇器。

## 目前範圍（0.1.x）

本版本實作設定中心、伺服器 bootstrap 驗證／預覽、手動設定、本機圖片、公開文件 URL、支持入口與 19 語言介面。**尚未實作**：OAuth + PKCE 登入與憑證、權益同步、模型路由、MCP 掛載、技能派送、以及帳號介面顯示狀態的套用。後續版本會沿用同一份設定來實作這些能力。 DSH 主介面品牌位已經套用：側邊欄品牌圖形與名稱、新工作階段首屏品牌圖形會跟隨目前設定；移除設定後恢復 DSH 官方品牌。

## 資料與權限

- 設定保存在目前的 DSH profile，並透過 `configEditor` 寫入。
- 本機圖片與 bootstrap 快取位於外掛資料目錄，並透過受認證的本機迴路路由提供；請求需通過 Host/Origin 來源圍欄檢查。
- 本版本不會要求或儲存員工權杖、模型/MCP 憑證。

## 授權

MIT
