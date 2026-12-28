# DSH Customizer · dsh-customizer

**为 DeepSeek Harness 提供可视化配置中心的插件：用 CRM 品牌、Logo、账号入口和可选登录/同步接口定制 DSH。支持服务端自动配置、本地手动设置、受管本机图片，以及给服务端智能体直接阅读的公开接入文档。**

<!--LANG_SWITCH-->
**简体中文** · [繁體中文](docs/readme/zh-Hant.md) · [English](docs/readme/en.md) · [العربية](docs/readme/ar.md) · [Deutsch](docs/readme/de.md) · [Español](docs/readme/es.md) · [Français](docs/readme/fr.md) · [हिन्दी](docs/readme/hi.md) · [Bahasa Indonesia](docs/readme/id.md) · [Italiano](docs/readme/it.md) · [日本語](docs/readme/ja.md) · [한국어](docs/readme/ko.md) · [Nederlands](docs/readme/nl.md) · [Polski](docs/readme/pl.md) · [Português](docs/readme/pt.md) · [Русский](docs/readme/ru.md) · [ไทย](docs/readme/th.md) · [Türkçe](docs/readme/tr.md) · [Tiếng Việt](docs/readme/vi.md)

`@laraveladmin/dsh-customizer` · v0.1.2 · DSH `^0.4.0-rc.1` · MIT

## 它解决什么

企业部署 DSH 时，品牌、登录入口和同步接口通常由 CRM 服务端统一管理，不应该要求每位员工或每台机器重复填写。DSH Customizer 在 **插件 → DSH Customizer → 设置** 中提供一个配置中心：部署管理员可以填写服务端 bootstrap 地址并预览配置，也可以在没有服务端时手动设置品牌与界面。两种来源互斥，不会合并。

## 功能

- **服务端自动配置**：填写完整的 bootstrap URL，插件拉取并校验契约 1.x 响应，先展示预览，确认后才保存。失败时明确显示原因，不静默回退手动配置。
- **手动设置**：设置品牌名称、页面标题、新会话首屏文案、Logo/Favicon、左下角账号入口、官方账号设置开关、同步周期，以及可选的 OAuth/能力同步端点。登录与同步端点不完整时仍可保存品牌与界面配置。
- **DSH 主界面品牌位**：保存有效配置后，通过 DSH 公开 slot 替换 `sidebar.brand.mark`、`sidebar.brand.name` 与 `conversation.hero.brand.mark`，显示已配置的 Logo（或品牌首字母）和本地化品牌名称。Logo 按明暗主题选择对应变体；界面语言切换时重新解析品牌名；移除配置或卸载插件后恢复 DSH 官方品牌。
- **新会话首屏文案**：手动设置或服务端 `branding.heroHeadline` 可替换空白新会话默认的“探索未至之境”主标题（支持 `LocalizedText`）；留空时保持 DSH 当前语言的默认文案，切换界面语言时重新解析。只替换新会话首屏，不改变已有会话标题。
- **受管本机图片**：支持 PNG/JPEG/WebP Logo 与 PNG/ICO/静态 SVG Favicon；Host 校验格式、尺寸与大小，通过内容寻址存入插件数据目录，配置只保存 `asset:<id>` 引用，不记录原始本机路径。
- **公开接入文档 URL**：配置页的“服务端接入文档”只展示一个公开发布文档地址，提供“复制文档地址”和“打开文档”。服务端智能体直接读取该 URL，即可找到接入说明、完整契约与 OpenAPI；不再复制提示词全文或插件目录里的相对路径。
- **主题与动效**：配置页使用 DSH 的 `--dsw-alias-*` 主题 token，跟随 DSH 明暗主题；两个配置来源以带简短说明的选项卡卡片呈现，选中态清晰并有内容淡入动效，尊重系统“减少动态效果”。
- **19 种界面语言**：跟随 DSH 当前语言，包含 `zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`，阿拉伯语按 RTL 排版；DSH 未内置的语言由插件向 DSH 语言菜单补充定义，已有语言包定义的不会重复注册。
- **支持项目入口**：配置页底部点击“支持项目”会在应用内打开弹窗，显示版本、项目主页、npm 包、QQ 交流群和赞助二维码；点击二维码可在应用内放大预览。
- **安全保存**：配置只通过 DSH `configEditor` 写入当前 profile；插件不直接改写 profile 文件。Host API 仅监听本机回环并校验请求来源。

## 效果预览

以下截图来自真实 DSH（演示品牌“星桥 CRM”与本机上传 Logo）。首图是配置生效后的 DSH 主界面：侧边栏品牌图形、品牌名称、新会话首屏品牌图形与首屏文案均已替换；其余图片展示英文/暗色界面、插件设置页与支持项目弹窗。

![应用品牌与首屏文案后的 DSH 主界面：侧边栏品牌图形、品牌名称、新会话首屏品牌图形与自定义首屏文案](docs/images/market/applied.zh.webp)

| 英文界面（亮色） | 暗色主题（中文） |
| --- | --- |
| ![英文应用界面](docs/images/market/applied.en.webp) | ![暗色应用界面](docs/images/market/applied.dark.zh.webp) |

| 插件设置页（手动配置） | 支持项目弹窗 |
| --- | --- |
| ![插件设置页](docs/images/market/config.zh.webp) | ![支持项目弹窗](docs/images/market/support.zh.webp) |

## 安装

发布后可在 DSH 插件市场检索 `DSH Customizer` 或包名 `@laraveladmin/dsh-customizer`。也可以直接把本仓库的 `market/index.json` 加为自定义索引源，再搜索安装。

在会话里让智能体安装：

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

本地源码目录（开发时）：在 DSH **插件 → 添加插件** 选择本目录，或使用 `plugin_manager` 的 `install_bundle`，target 填本目录绝对路径。安装后打开 **插件 → DSH Customizer → 设置**。不要手工修改 profile 的 `package.json` 或 `cordis.patch.yml`。

## 使用

1. 在“服务端自动配置”中粘贴 CRM 服务端提供的完整 bootstrap 地址，点击“验证并读取配置”，确认预览后点击“应用配置”。
2. 没有服务端时切到“手动设置”，填写品牌名称后保存；Logo、Favicon、账号入口、同步周期和完整登录/同步接口按需填写。
3. 在“服务端接入文档”中复制公开文档地址发给服务端智能体；它会从该文档进入完整契约和 OpenAPI。
4. 需要移除配置时，在当前生效区域点击“移除配置”并二次确认。移除会清理插件缓存、受管图片和后续插件状态，不影响 DSH 原生账号。

## 服务端接入

公开接入指南（发布 `@laraveladmin/dsh-customizer@0.1.2` 后可用）：

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.2/lib/SERVER_AGENT_GUIDE.md`

该指南内包含带版本号的完整契约和 OpenAPI 公开链接。服务端实现请不要依赖插件安装目录里的本地路径；以公开契约与 OpenAPI 为唯一事实源。

## 当前范围（0.1.x）

本版本实现配置中心、服务端 bootstrap 校验/预览、手动配置、本机图片管理、配置移除、公开接入文档地址、支持项目入口和完整多语言界面。DSH 主界面品牌位已经应用：侧边栏品牌图形与名称、新会话首屏品牌图形与首屏文案会跟随当前配置；移除配置后恢复 DSH 官方品牌与默认文案。**尚未实现**：OAuth 登录与令牌存储、entitlements 同步、模型路由与默认模型、MCP 动态挂载、技能下发、页面标题与 favicon 应用、左下角自定义账号入口，以及官方账号设置显隐。请不要把这些后续能力当作本版本已有功能。

## 开发

```bash
pnpm install
pnpm run build       # 生成 lib/client.js 与公开接入指南 lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # 手写代码文件必须 ≤ 800 行
pnpm test            # Node 原生测试
pnpm run verify      # 构建 + 行数检查 + 测试
pnpm run index       # 生成 market/index.json
pnpm run docs:check  # 发布后检查公开文档 URL 是否可达
```

项目规则见 [AGENTS.md](AGENTS.md)，结构与分区见 [docs/code-structure.md](docs/code-structure.md)，发布步骤见 [docs/RELEASE.md](docs/RELEASE.md)。服务端完整契约是 [docs/server-api-contract.md](docs/server-api-contract.md) 与 [docs/server-api-openapi.yaml](docs/server-api-openapi.yaml)；接入指南源文件是 [docs/SERVER_AGENT_GUIDE.md](docs/SERVER_AGENT_GUIDE.md)。

## 支持项目

如果 DSH Customizer 对你有帮助，可以请作者喝杯咖啡。赞助完全自愿，不影响开源许可、功能与更新。

- QQ 交流群：**391528810**
- [支付宝收款码](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [微信支付收款码](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- 插件内入口：配置页底部 **支持项目**

## License

MIT © 2026 zhangshiping
