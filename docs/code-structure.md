# dsh-customizer 代码结构与实施规划

- **日期**：2026-12-29
- **状态**：实施中（配置中心 + 品牌位 + 首屏文案 + OAuth/凭证/entitlements 消费 + 模型/MCP/技能运行时 + 账号页；页面标题/favicon 与账号项显隐采用用户批准的 DSH 0.4.0-rc.1 文档元数据/延迟隐藏兼容绕行；待发布、Desktop 专项验证与完整真实 DSH E2E）
- **规则来源**：[AGENTS.md](../AGENTS.md)
- **插件包名**：`@laraveladmin/dsh-customizer`（npm 与插件市场发布目标；`dsh-customizer` 已被其它包占用）

## 1. 目标与边界

第一版先交付**可运行的配置中心与 Host 配置服务**，让部署管理员能在 DSH 的插件详情页直接完成：

1. 服务端自动配置（`serviceUrl` 填写、bootstrap 校验预览、应用、已保存配置摘要）；
2. 手动设置（品牌、Logo/favicon、账号界面模式、同步周期、可选登录/同步端点、本机图片上传）；
3. 两种来源互斥、保存校验、错误反馈、当前生效配置展示与移除配置；
4. 配置页只展示/复制版本化的公开接入文档 URL，服务端智能体从该 URL 直接读取指南、契约与 OpenAPI；
5. 全程跟随 DSH 主题 token 与 19 种 Client locale，不增加插件级主题/语言控件；页签有清晰选中态和切滑动效。
6. 有效配置下的 DSH 主界面品牌渲染：通过公开 slot 替换侧边栏品牌图形/名称、新会话首屏品牌图形与首屏主标题，支持明暗 Logo 与品牌首字母回退；留空或无配置时保留 DSH 官方品牌与默认文案。

本批**不把 OAuth 登录、模型路由、MCP/技能下发伪装成已完成**；这些能力按第 6 节分批实现，Host 与 Client 的分层已经为它们预留模块。

## 2. 技术选型

- Host：纯 ESM JavaScript（Node.js），不引入运行时第三方依赖；只使用 DSH 公开 Service（`webServer`、`configEditor`、`attachments` 可选）和 Node 内置模块。
- Client：React + JSX，使用 DSH 注入的 `react` / `react/jsx-runtime`；由仓库内 `scripts/build-client.mjs` 通过 esbuild 打包成 `lib/client.js` 的 `window.__ModuleLoader__.load(...)` 格式。
- 入口：Host `src/host/index.js`；Client slot 注册为 `plugins.bundle.config`，key 为插件包名，显示在 DSH Plugins 页该插件的详情中。
- 配置持久化：通过 Host `configEditor.edit()` 写入当前 profile 配置；不直接改写 profile 的 `cordis.patch.yml`。
- 测试：Node 原生 `node --test` 覆盖共享校验、配置归一化、图片头校验、HTTP 请求安全、Host service 逻辑；浏览器视觉效果在真实 DSH 页面中验证。

## 3. 目录树

```text
dsh-customizer/
├─ AGENTS.md                         # 项目规则（800 行限制、复用优先、平台约束）
├─ README.md                         # 安装、构建、当前范围与后续阶段
├─ package.json                      # bundle manifest / exports / scripts
├─ cordis.patch.yml                  # 插入 @laraveladmin/dsh-customizer 行
├─ icon.svg                          # 插件图标（原创）
├─ locale/                           # 19 种语言的插件管理器展示元数据
├─ docs/
│  ├─ DETAIL.md / DETAIL.<locale>.md # 19 种语言的插件详情页说明
│  ├─ SERVER_AGENT_GUIDE.md          # 公开接入指南模板（唯一来源；构建时展开公开 URL）
│  ├─ readme/<locale>.md             # 根 README 之外的 18 种语言 README
│  ├─ code-structure.md              # 本文件
│  ├─ server-api-contract.md / .yaml # 既有服务端契约（唯一事实源）
│  └─ ...                            # 既有需求/规划/审计/演示文档
├─ scripts/
│  ├─ build-client.mjs               # esbuild 打包 Client 为 ModuleLoader bundle
│  ├─ build-docs.mjs                 # 展开接入指南的公开 URL 到 lib/
│  ├─ build-index.mjs                # 生成插件市场 market/index.json
│  ├─ check-public-docs.mjs          # 发布后检查公开文档 URL 可达性
│  └─ check-lines.mjs                # 手写代码单文件 ≤ 800 行检查
├─ src/
│  ├─ shared/                        # 纯逻辑；无 Node/DOM/DSH/React 依赖
│  │  ├─ constants.js                # 字段默认值、限制、错误码、asset 前缀
│  │  ├─ localize.js                 # LocalizedText 校验/解析/回退
│  │  ├─ url-policy.js               # serviceUrl、HTTPS/回环、同源与 trustedOrigins
│  │  ├─ image-meta.js               # PNG/JPEG/WebP/ICO/SVG 魔数与尺寸解析、格式限制
│  │  ├─ config-model.js             # 插件配置归一化、手动模式校验、effective 配置
│  │  ├─ bootstrap.js                # 服务端 bootstrap 响应校验（契约 1.x）
│  │  ├─ public-docs.js              # 集中解析版本化公开文档 URL 与占位符展开
│  │  └─ branding.js                 # 从 effective 配置派生主界面品牌快照、校验图片引用
│  ├─ host/
│  │  ├─ index.js                    # Host 入口；注册 routes/effects
│  │  ├─ paths.js                    # 插件数据目录与缓存文件位置
│  │  ├─ http.js                     # 请求体限制、JSON 响应、同源/回环 fence
│  │  ├─ config-service.js           # 读/写插件配置；configEditor；手动/服务端动作
│  │  ├─ bootstrap-service.js        # Host 拉取 bootstrap、响应限制、缓存读写
│  │  ├─ asset-service.js            # 本机图片校验、落盘、读取、引用清理
│  │  ├─ package-meta.js             # 包名/版本读取
│  │  ├─ public-docs.js              # Host 公开文档描述（缺失时为 null）
│  │  └─ routes.js                   # /dsh-customizer/api/* 与 /assets/* 路由
│  └─ client/
│     ├─ index.jsx                   # ModuleLoader 工厂 + slot/locale 注册
│     ├─ api.js                      # Host 路由 fetch 封装、asset URL 构造
│     ├─ branding-store.js           # 应用级品牌状态、locale 订阅与保存/焦点刷新
│     ├─ config-page-state.js        # 当前标签页的配置草稿与待应用预览持久化
│     ├─ config-draft.js             # 从 Host 状态派生服务端/手动表单草稿
│     ├─ account/                    # 定制系统账号页、左下角 launcher、账号状态与显隐兼容逻辑
│     ├─ branding/
│     │  ├─ BrandingSlots.jsx        # 侧边栏品牌图形/名称、首屏品牌图形与首屏文案组件
│     │  ├─ occupant.js              # 动态 occupant 注册/释放规则（JSX-free，可单测）
│     │  └─ registration.js          # 三个公开 slot 的注入与组件绑定
│     ├─ i18n/                       # 19 种语言字典与注册
│     ├─ styles/config.css           # 表单/状态等基础样式
│     ├─ styles/controls.css         # 页签动效、公开文档 URL、支持项目
│     ├─ pages/
│     │  └─ ConfigPage.jsx           # 页签、状态、当前生效摘要、保存/移除流程
│     └─ components/
│        ├─ ServerPanel.jsx          # 服务端地址、trustedOrigins、验证/预览/应用
│        ├─ ManualPanel.jsx          # 手动品牌/界面/更多设置表单
│        ├─ ImageField.jsx           # URL/本机图片二选一、上传、预览、移除
│        ├─ use-image-source.js      # 受管 asset 与安全远程 URL 的统一图片加载
│        ├─ ConfigSummary.jsx        # 可复用的配置摘要（当前生效/候选）
│        ├─ Modal.jsx                # 可访问的模态弹窗基础组件
│        ├─ ApplyPreviewDialog.jsx   # 服务端验证结果的确认弹窗
│        ├─ GuidePanel.jsx           # 默认折叠的「配置说明」
│        ├─ ServerDocsPanel.jsx      # 仅展示/复制公开接入文档 URL
│        ├─ SupportPanel.jsx         # 支持项目入口、版本、二维码与链接
│        ├─ Fields.jsx               # 通用输入/选择/复选/提示/按钮
│        └─ Feedback.jsx             # 错误/成功/加载/确认块
├─ test/
│  ├─ shared/                        # 纯逻辑测试
│  └─ host/                          # HTTP fence、服务逻辑测试
└─ lib/                              # 构建产物（lib/client.js 由脚本生成）
```

> 当前实际文件以仓库为准；上表中后续阶段新增的模块会在对应阶段创建，不预先生成空壳。

## 4. Host 接口

所有路由挂在 DSH WebServer 上，仅同源回环页面可用，并依赖默认的已认证 Peer 准入；Host 再检查 `Host` 为回环、`Origin` 同源、`Sec-Fetch-Site` 非 cross-site。

| 路由 | 方法 | 用途 |
|---|---|---:|
| `/dsh-customizer/api/state` | GET | 返回当前 profile 中的插件配置、当前配置来源、effective 配置摘要/错误 |
| `/dsh-customizer/api/bootstrap` | POST | 校验并拉取 `serviceUrl` 的 bootstrap，返回候选配置供预览；不写配置 |
| `/dsh-customizer/api/config` | POST | 执行 `apply-server` / `apply-manual` / `remove`；经校验后通过 configEditor 保存 |
| `/dsh-customizer/api/assets` | POST | 上传本机 Logo/favicon 字节，校验并保存为受管素材，返回 `asset:<sha256>` |
| `/dsh-customizer/assets/:id` | GET | 从插件数据目录读取受管素材字节 |
| `/dsh-customizer/api/docs` | GET | 返回当前版本唯一的公开接入文档 URL、包版本与可用状态 |

约定：

- 请求/响应 JSON 形状、错误码和字段错误统一由 `src/shared/` 定义，Host 与 Client 复用。
- `serviceUrl` 写入即服务端来源；`apply-manual` 清空 `serviceUrl` 并保存手动配置；二者互斥，不清空/合并对方的字段。
- `apply-server` 与 `apply-manual` 只有校验（含资产引用、bootstrap 响应）通过后才调用 configEditor；失败不改配置。
- 本机图片默认保存在 `$DSH_HOME/plugin-data/dsh-customizer/assets`，bootstrap 缓存保存在同目录 `server-cache.json`；测试可用 `DSH_CUSTOMIZER_DATA_DIR` 覆盖。
- 服务端响应只做有界读取（bootstrap ≤ 64 KiB；图片 ≤ 512 KiB），拒绝重定向到未授权源、TLS 降级和结构不合法的响应。

## 5. Client 配置页结构

- 顶部两个页签：`服务端自动配置` / `手动设置`；选中项有更强的对比度、滑动指示与内容淡入动效（尊重 reduced-motion）；右上显示当前来源。
- 默认收起 `配置说明`（与 Demo 保持同一口径：来源互斥、本机图片、登录完整性、账号界面、DSH 主题/语言）。
- 当前生效摘要：品牌、页面标题、账号入口模式及其对应的设置账号项、同步周期、登录状态、来源；手动本机 Logo 使用受管素材。
- 服务端页签：`serviceUrl` + 折叠的 `trustedOrigins`；验证成功后在模态确认弹窗中显示候选摘要、切换来源提示和“应用配置”/“修改地址”，不再在页面底部直接展开；验证失败仍在表单下方就地提示。下方常驻 `服务端接入文档` 区域，只展示/复制带版本号的公开指南 URL，并可打开文档；不再复制提示词正文或本地 docs 路径。
- 手动页签：品牌名、页面标题、Logo/favicon（URL 或本机图片）、账号界面模式（登录/同步配置不完整时禁用定制系统账号选项）；`更多设置` 折叠同步周期、登录页说明、Client ID、Scopes、5 个登录/同步端点。
- 文案全部走 DSH locale 字典：覆盖 `zh`、`zh-Hant`、`en`、`ar`、`de`、`es`、`fr`、`hi`、`id`、`it`、`ja`、`ko`、`nl`、`pl`、`pt`、`ru`、`th`、`tr`、`vi`，并保留 `zh-TW` 兼容别名；`ar` 使用 RTL 方向。颜色/边框/状态全部走 `--dsw-alias-*` token。
- 页面底部有“支持项目”入口，展示版本、项目主页、npm 包、QQ 群与赞助二维码；公开接入文档地址由 Host 统一提供，版本化 URL 使用 jsDelivr 或 `DSH_CUSTOMIZER_DOCS_BASE_URL` 覆盖。
- 表单组件（Input/Select/Checkbox/Notice/Summary/CopyButton/ImageField）在两种模式间复用；不在 JSX 中内联重复样式。

## 6. 后续阶段（已预留分层）

| 阶段 | 内容 | 新增主要模块 |
|---|---|---|
| 2 | **已实现（兼容绕行）**：sidebar/hero 品牌位、新会话首屏文案、managed asset 解析、自定义账号入口、Settings 官方账号页延迟隐藏、运行时页面标题/favicon 文档元数据适配（用户批准的 DSH 0.4.0-rc.1 绕行，配置恢复/卸载还原；Web 已验证，Desktop 原生窗口专项待验） | `src/client/branding-store.js`、`src/client/branding/`、`src/shared/branding.js`、`src/client/account/settings-visibility.js`、`src/client/document-meta.js` |
| 3 | OAuth 2.0 + PKCE、Host 凭证存储、token 刷新、退出登录（sessionRevokeUrl） | `src/host/auth/`、`src/client/account/` |
| 4 | entitlements 同步、模型路由与默认模型、MCP 动态挂载、技能 provider | `src/host/sync/`、`src/host/model/`、`src/host/mcp/`、`src/host/skills/` |
| 5 | 账号状态页、同步/刷新生命周期、卸载清理、完整验收与真实 DSH/Desktop 验证 | `src/host/state/`、`src/client/account/`、端到端测试 |

服务端接口契约与 OpenAPI 已独立交付；本插件实现不修改服务端字段，只按契约消费。
