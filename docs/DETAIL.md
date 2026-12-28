# DSH Customizer

**简体中文** · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![应用品牌与首屏文案后的 DSH 主界面：侧边栏品牌图形、品牌名称、新会话首屏品牌图形与自定义首屏文案](images/market/applied.zh.webp)

| 英文界面（亮色） | 暗色主题（中文） |
| --- | --- |
| ![英文应用界面](images/market/applied.en.webp) | ![暗色应用界面](images/market/applied.dark.zh.webp) |

| 插件设置页（手动配置） | 支持项目弹窗 |
| --- | --- |
| ![插件设置页](images/market/config.zh.webp) | ![支持项目弹窗](images/market/support.zh.webp) |

用 CRM 品牌与部署配置定制 DeepSeek Harness：在插件设置页完成服务端自动配置或本地手动配置，并把公开接入文档地址直接交给服务端智能体。

## 功能

- **配置中心**：同一页面用两张带说明的选项卡卡片在“服务端自动配置”和“手动设置”之间切换，带清晰的选中态与内容淡入动效。
- **服务端配置**：填写完整 bootstrap 地址，验证并预览、再应用；失败原因使用稳定的本地化错误码说明。
- **手动设置**：品牌名称、页面标题、新会话首屏文案、Logo/Favicon、账号入口、官方账号设置显示开关、同步周期、登录页文案、OAuth/同步端点。用户名、密码、模型/MCP token 不在界面中填写。
- **DSH 主界面品牌位**：有效配置下，通过 DSH 公开 slot 替换侧边栏品牌图形、品牌名称与新会话首屏品牌图形，使用已配置的 Logo（或品牌首字母）与本地化品牌名；跟随明暗主题和当前界面语言，移除配置或卸载后恢复 DSH 官方品牌。
- **新会话首屏文案**：手动设置或服务端 `branding.heroHeadline` 可替换空白新会话默认的“探索未至之境”标题；留空时保持 DSH 当前语言默认文案，切换界面语言时重新解析。只替换新会话首屏，不改变已有会话标题。
- **本机图片**：Host 校验 PNG/JPEG/WebP Logo 与 PNG/ICO/静态 SVG Favicon，按内容寻址保存到插件数据目录；配置只存受管引用或 HTTPS URL。
- **公开接入文档**：只提供一个公开“服务端接入文档”URL，支持复制和打开。文档内链接到完整契约与 OpenAPI；配置页不复制提示词全文或本地相对路径。
- **主题、语言与动效**：跟随 DSH 主题与语言，支持 19 种语言（含阿拉伯语 RTL）和“减少动态效果”偏好。
- **支持项目**：底部入口点击后在应用内弹窗展示版本、项目主页、npm 包、QQ 群和赞助二维码；点击二维码在应用内放大预览。

## 两种配置来源

- **服务端自动配置**：`serviceUrl` 非空时生效。插件先验证服务端 bootstrap 的契约版本、字段、URL 来源与端点白名单，展示摘要后才写配置。
- **手动设置**：`serviceUrl` 为空时生效。品牌和界面可以单独保存；只有登录与同步接口全部填写后才会启用登录。
- 两种来源不合并。切换来源会清理旧缓存、受管图片或旧会话状态；保存由 DSH `configEditor` 完成。

## 服务端开发资料

配置页“服务端接入文档”展示版本化的公开指南地址。把它复制给服务端智能体即可；不要发送插件安装目录里的路径。指南会指向使用同一发布版本的契约与 OpenAPI。

## 语言与主题

支持的语言：`zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`。DSH 内置部分语言，其余语言由 DSH 语言包提供；插件会注册全部字典。插件不提供自己的主题或语言选择器。

## 当前范围（0.1.x）

本版本实现配置中心、服务端 bootstrap 校验与预览、手动配置、本机图片、公开文档地址、支持入口和 19 语言界面。DSH 主界面品牌位已经应用：侧边栏品牌图形与名称、新会话首屏品牌图形会跟随当前配置；移除配置后恢复 DSH 官方品牌。**尚未实现**：OAuth + PKCE 登录与凭证、entitlements 同步、模型路由、MCP 挂载、技能下发、页面标题与 favicon 应用、左下角自定义账号入口，以及官方账号设置显隐应用。这些能力会在后续版本消费同一份配置。

## 数据与权限

- 配置保存在当前 DSH profile，由 `configEditor` 写入。
- 本机图片与 bootstrap 缓存位于插件数据目录，通过受认证的本机回环路由提供；请求需通过 Host/Origin 来源围栏。
- 本版本不请求或保存员工令牌、模型/MCP 凭据。

## License

MIT
