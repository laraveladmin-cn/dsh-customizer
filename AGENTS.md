# dsh-customizer 项目规则

本文件适用于整个仓库，所有实现、评审和后续迭代都必须先遵守这里的分层、复用和规模约束。

## 1. 代码规模限制

- **单个手写代码文件不得超过 800 行**，包括 `.js`、`.jsx`、`.ts`、`.tsx`、`.mjs`、`.cjs` 和 `.css` 等源文件。接近 700 行时就应按职责拆分。
- 自动生成或压缩产物（如 `lib/client.js`、`node_modules`）不计入手写源码行数，但必须能由仓库内的构建脚本从 `src/` 重建，不得直接手改。
- 测试文件同样遵守 800 行限制；共享 fixture 和测试 helper 必须抽到可复用模块中。
- 每次提交前运行 `pnpm run check:lines`，由 `scripts/check-lines.mjs` 统一检查源码/脚本/测试文件。

## 2. 复用优先

- 通用逻辑必须提取并复用，禁止在 Host、Client、服务端模式、手动模式之间复制实现。
- 纯逻辑统一放在 `src/shared/`，包括：URL/来源策略、配置归一化与校验、错误码、`LocalizedText` 解析、图片格式与尺寸规则、手动/服务端配置转换等。
- `src/shared/` 不得依赖 Node.js、浏览器 DOM、React、DSH 服务或数据库，以便 Host、Client、脚本和测试共用同一套规则。
- 表单字段、错误提示、状态块、复制按钮、图片选择与预览等 UI 结构必须抽成可复用组件，服务端/手动两个页签共用组件，不复制 JSX/CSS。
- 错误码只定义一次，Host 返回稳定机器码，Client 只做本地化显示；禁止 Host 和 Client 各自维护一套同义规则。
- 服务端接入指南只有一份：`docs/SERVER_AGENT_GUIDE.md`。配置界面只展示/复制版本化的公开文档 URL，不再复制指南正文或插件目录内的相对路径；公开 URL 由 Host 统一提供，禁止在 Client 写死另一份链接或文案。公开指南内再引用完整契约与 OpenAPI 的公开 URL。

## 3. 目录分层

- `src/shared/`：纯函数、校验、归一化、错误码和常量；可被 Host、Client 和测试同时使用。
- `src/host/`：DSH Host 入口、HTTP 路由、`configEditor` 持久化、bootstrap 拉取/校验、受管本机图片存储、公开文档 URL 解析。不得包含 React/浏览器代码。
- `src/client/`：DSH Web Client 插件、slot 注册、React 配置页面、组件、locale 字典和主题 token 样式。不得直接读写 profile 配置，所有读写都通过 Host 路由。
- `locale/`：插件在 DSH 插件管理器中的展示名称/描述等元数据（供 DSH 读取）。
- `docs/`：需求、契约、实现文档与给服务端智能体复制的提示词。
- `scripts/`：构建与检查脚本；`test/`：Node 原生测试。
- `lib/`：构建产物，只由构建脚本生成。

## 4. DSH 平台约束

- 只使用 DSH 公开的 Host Service、Client slot、Theme token 和 locale 服务，不修改 DSH 核心，不读取/改写其他插件 DOM，不 `require` 其他 Harness Client 包（`react`/`react/jsx-runtime` 除外）。
- **用户批准的兼容绕行例外（2026-12-29，2026-12-30 扩展）**：DSH 0.4.0-rc.1 未提供运行时页面标题/favicon 扩展点，且 `settings.section` 为只追加的 list 槽位、无法过滤官方账号设置导航项或未登录时隐藏插件自己的账号项。仅针对 `branding.pageTitle` / `branding.favicon` 与 `ui.accountEntry`（含旧字段 `ui.showDshAccountSettings` 的兼容忽略），允许 Client 修改文档自身的 `<title>` / 插件自有 favicon `<link>`，并按公开槽位账本定位、延迟隐藏已渲染的官方 Settings `account` 导航按钮（`accountEntry="custom"` 时，同时把激活的官方页跳转到本插件账号页）以及未登录时的插件自有 `dsh-customizer-account` 导航按钮（左下角定制入口仍可打开插件登录页）。不得读取/修改 DSH 账号逻辑、凭据、余额或其它插件的非目标 DOM；必须在模式变化、配置恢复/移除、插件卸载时还原所有改动并注销插件账号槽位；该绕行须在文档中标注为 DSH 0.4.0-rc.1 的兼容实现，DSH 提供公开扩展点后应迁移。
- **用户批准的桌面应用图标兼容模式例外（2026-12-30）**：DSH 0.4.0-rc.2 没有公开的插件运行时应用图标扩展点。仅当用户在插件设置页显式触发「应用桌面图标」时，允许 Host 分离出的 helper 在 DSH Desktop 主进程退出后处理当前安装的官方桌面应用：macOS 仅改写 `.app` 的 `Contents/Resources/icon.icns` / `icon.png` 并 ad-hoc 重签外层 bundle；Windows 仅针对 `resources/app-update.yml` 指向 `download.deepseek.com/dsh-desk` 的安装（改写 exe 的图标资源并替换 `resources/icon.png` / `tray.ico`，补丁副本移除 Authenticode 证书表）；Linux 仅改写当前用户的 `~/.local/share/applications/deepseek-harness.desktop` 与 `pixmaps/deepseek-harness.png`，不得修改 AppImage 文件本身。必须保存原始文件/签名备份并支持显式「恢复默认图标」、失败回滚、取消待处理操作；**不得修改应用名称、`Contents/Info.plist` 或 `app.asar`**（改写 `CFBundleDisplayName` / `CFBundleName` 配合 ad-hoc 重签已在 macOS 27 上导致 DSH 0.4.0-rc.2 启动崩溃，应用显示名不在本兼容能力范围内）；不得修改 DSH profile 或其它应用；不得静默或自动触发；不得在日志/错误响应中返回本机绝对路径；Windows/Linux 兼容模式仅接受 PNG 品牌标志。该能力必须在 UI 与文档中标注为兼容模式；DSH 提供公开扩展点后应迁移到正式接口。
- 配置只通过 `ctx.configEditor.edit()` 保存到当前 profile；禁止插件直接读取、过滤、重写 profile 的 `cordis.patch.yml`，禁止自行写 profile 的 `package.json`。
- 敏感性 employee/模型/MCP 凭据必须走 DSH 凭据服务或 Host 私有存储，不能放进部署配置 JSON、日志、浏览器状态或 URL。手动配置模式不得出现模型/MCP token 输入框。
- 图片写入插件受管数据目录；配置只保存受管引用或 URL，不保存原始绝对本机路径，不用 `file://` 加载。
- 配置页和所有插件界面必须使用 `--dsw-alias-*` 主题 token（如 `--dsw-alias-bg-base`、`--dsw-alias-bg-layer-1/2`、`--dsw-alias-label-primary/secondary`、`--dsw-alias-border-l1/l2`、`--dsw-alias-brand-primary`、`--dsw-alias-state-*`），不写死单一主题颜色。
- 所有可见 UI 文案必须通过 DSH Client `locale` 命名空间字典提供，不写死中文/英文；字典至少覆盖参考插件的 19 种界面语言（`zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`），阿拉伯语等 RTL 语言需要正确的布局方向。插件不自行提供主题/语言选择控件。
- 界面、文档、插件元数据和示例统一使用「定制系统」「对接系统」等通用称呼，不限定具体接入系统类型（不得使用某个系统类别的专有名词作为产品范围）；任何遵循插件接口契约的系统均可接入。
- 配置页文案保持简洁：长说明默认收进可展开的“配置说明”；来源切换、登录禁用、校验失败等影响操作后果的提示必须常驻且清楚。

## 5. 配置与接口契约

- `docs/server-api-contract.md` 与 `docs/server-api-openapi.yaml` 是服务端接口的唯一事实源；实现、校验、提示词和文档不得出现与它们冲突的字段或路径。
- `serviceUrl` 非空 = 服务端配置模式；为空 = 手动配置模式；两种来源不合并。服务端地址非空但失败时不得静默回退手动配置。
- 所有端点 URL 由配置/引导响应给出，没有默认路径、固定 `/api/...` 路径；插件不得拼接或写死服务端地址。
- 修改契约字段前先改契约文档/OpenAPI，再同步校验代码、测试和公开接入指南。给服务端智能体的指南以 `docs/SERVER_AGENT_GUIDE.md` 为准，其公开 URL 配置集中管理，并与完整契约保持一致。

## 6. 质量与验证

- 新逻辑优先写纯函数和 Node 测试（`node --test`）；Host 路由的请求/响应、错误码和边界必须有测试。
- 版本必须提交前运行：`pnpm run build`、`pnpm run check:lines`、`pnpm test`（或 `pnpm run verify`）。
- 不修改用户已有的 DSH profile 来“修好”代码；插件安装只通过 DSH Plugins / `plugin_manager` 的正式安装流程。未在真实 DSH 中验证的能力要在交付说明中明确标注。
- 不记录 token、密码、完整授权码、原始员工数据或本机绝对路径到日志/错误响应。
