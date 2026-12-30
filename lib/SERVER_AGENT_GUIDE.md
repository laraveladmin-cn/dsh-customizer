# DSH Customizer 服务端接入指南

> 把本页的公开地址发给负责实现定制系统服务端的智能体即可。本指南说明接入范围和验收要求；字段、状态码和 schema 以公开契约与 OpenAPI 为准。

- 接入指南：https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.6/lib/SERVER_AGENT_GUIDE.md
- 完整契约：https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.6/docs/server-api-contract.md
- OpenAPI 3.1：https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.6/docs/server-api-openapi.yaml

你正在为 DSH Customizer 插件实现 **定制系统服务端 v1 标准接口**。请先读取上面的完整契约和 OpenAPI（唯一事实源）；如果链接无法访问，先向用户说明并请其提供文档内容，不要猜测或自行发明字段。

先总结你对契约的理解和实现计划，再开始写代码。不要修改插件的客户端、演示页或 DSH 本体，也不要自行发明契约以外的字段、路径或默认地址。

**模型接入边界：** 定制系统服务端只需保存并下发官方模型 API Key 与配置（官方 API Base URL、模型清单、默认模型等）；**不需要实现模型调用接口网关、虚拟 Key 管理、模型请求代理或额度系统**。模型请求由 DSH 直接调用官方接口。

**品牌与文案来源：** `branding.name`、`branding.pageTitle` 必须取当前系统实际配置的应用名称（如 `APP_NAME`），`branding.logo`/`favicon` 必须取当前系统实际配置的品牌图片（如 `APP_LOGO`），并随系统配置变化更新 `revision`。不得写死插件名、演示品牌或具体业务类别名称。`heroHeadline`、`loginCopy` 可省略；若返回，文案必须使用当前应用名称并保持简洁（登录按钮使用“登录 / Sign in”等动作词），不得写死“定制系统账号”等占位文案。

## 必须实现的能力

1. **部署配置引导（bootstrap）**
   - 对应插件配置 `serviceUrl` 的完整地址，方法 `GET`，无用户鉴权，返回 JSON。`serviceUrl` 是部署管理员填写的完整 URL，插件直接请求它，不追加固定路径。
   - 返回 `contractVersion`（v1 为 `1.x`，建议 `1.0`）、严格递增的 `revision`、`locales`（`default` + `supported`）、`branding`（`name` 必填且取当前系统应用名称；可选 `pageTitle`、`heroHeadline`、`logo`/`favicon` 浅深色 `ImageSet`、`loginCopy`；用户可见文本使用 `LocalizedText`）、`ui.accountEntry`（`custom`/`dsh`，缺省 `dsh`，同时决定左下角与 Settings 的账号显示二选一；`custom` 需要完整登录配置，而 bootstrap 的 `auth` 本来就必须完整）、`sync.intervalSeconds`（60–86400，缺省 300）、`auth`（`clientId`、`scopes`、`authorizationUrl`、`tokenUrl`、`revocationUrl`、`sessionRevokeUrl`）和 `api.entitlementsUrl`。`ui.showDshAccountSettings` 已废弃，v1 兼容期内会被接受并忽略，请不要再发送。
   - bootstrap 不含任何员工数据、模型 API Key/MCP token、密码或密钥。响应体不超过 64 KiB。
   - 端点地址全部由 bootstrap 返回，没有默认路径；不要要求插件走固定 `/api/dsh-customizer/...` 路径。
   - 除 `serviceUrl` 外，bootstrap 返回的 OAuth/同步端点（`auth.*Url`、`api.entitlementsUrl`）可以是绝对 HTTPS URL，也可以是以 `/` 开头、按 `serviceUrl` 原点解析的根相对 URL（`//host/...` 不接受）；解析后必须与 `serviceUrl` 同源，或属于部署管理员通过 `trustedOrigins` 预先授权的 HTTPS 源（本机回环开发地址可用 HTTP）。服务端响应不能扩大白名单。entitlements 的 `model.baseUrl` 例外：可指向跨源的官方模型 API，按 HTTPS/回环与 URL 安全规则校验，不需要 `trustedOrigins`。

2. **OAuth 2.0 授权登录**
   - 使用授权码 + PKCE S256（RFC 6749 + RFC 7636）的**公共客户端**；不得要求或接收 `client_secret`，不支持 implicit/hybrid flow。
   - 实现 `auth.authorizationUrl`（浏览器打开）、`auth.tokenUrl`（授权码兑换 + refresh token 刷新）、`auth.revocationUrl`（RFC 7009 撤销：撤销 refresh token 时撤销整个授权家族、撤销 access token 时仅撤销自身）和 `auth.sessionRevokeUrl`（退出登录/会话撤销）。
   - 浏览器回调是 DSH Host 的本地回环 `redirect_uri`，当前插件实际路径为 `/dsh-customizer/oauth/callback`（历史契约示例 `/api/dsh-customizer/oauth/callback` 仅为兼容参考）；必须校验授权请求里收到的完整 `redirect_uri` 并做精确匹配（含动态回环端口），不要写死或猜测路径。授权码一次性、短生命周期（≤120 秒），绑定 `client_id`、`redirect_uri`、`code_challenge`；state 原样返回并拒绝不匹配回调。
   - token 响应必须包含 `access_token`、`token_type=Bearer`、`expires_in`、`refresh_token`、`refresh_expires_in`，带 `Cache-Control: no-store`；刷新时轮换 refresh token，旧 refresh 重用返回 `invalid_grant` 并撤销该授权家族。
   - **退出登录接口是 `auth.sessionRevokeUrl`**：POST，携带 `Bearer access token`，成功返回 204，立即撤销该会话家族及其派生的 MCP 凭据；部署级官方模型 API Key 不由该接口吊销。`auth.revocationUrl` 是 RFC 7009 撤销入口：撤销 refresh token 时须立即撤销其所属整个授权家族（含定制系统 access/refresh 与派生 MCP，且不可恢复）；撤销 access token 时只撤销该 access token。它不能替代退出登录。

3. **按员工的 entitlements 同步**
   - `GET api.entitlementsUrl`，`Authorization: Bearer <access_token>`，返回当前员工的完整能力快照（资料、模型、MCP、技能、提示等）。响应必须 `Cache-Control: no-store`，支持 `revision`/幂等语义和统一错误信封。
   - `model.protocol` 在 v1 **固定为 `openai-completions`**；`model.baseUrl` 可指向官方模型 API（允许跨源 HTTPS，本机回环可 HTTP），`model.displayName` 表示模型 provider 显示名，应使用当前系统应用名称；`model.models[].displayName` 使用官方模型显示名，可选 `models[].badge`（`{ text: LocalizedText, tone }`）；`model.token` 下发当前后台用户配置的官方 API Key；DSH 直连官方接口。不需要也不应要求定制系统提供模型网关或虚拟 Key；模型配置缺失时按契约返回空值或对应 notice，不要伪造配置。DeepSeek 官方模型由插件自动提供与官方 DeepSeek 一致的推理等级（低 / 高 / 最高，默认高），通过官方 OpenAI 兼容接口的 `thinking` 与 `reasoning_effort` 传递并回传思考内容；`deepseek-flash` 同时自动声明图片输入能力，DSH 图片附件会转换为官方 OpenAI 兼容请求中的 `image_url` data URL（支持 JPEG/PNG/GIF/WebP）直传官方接口，`deepseek-v4-pro` 保持纯文本。服务端只需正确配置官方 `baseUrl`、模型 ID 和 API Key，不需要实现推理或图片代理。
   - **全局模型配置与 API Key 管理**：全局模型配置复用当前系统现有配置管理（例如 HyperfAdmin 的 `/admin/configs` 与 `configs` 表配置项 `dsh_customizer_model_config`），不要另建插件专用配置页/表；默认使用 DeepSeek 官方 OpenAI 兼容接口 `https://api.deepseek.com` 与 `deepseek-flash`，管理员可调整 Base URL、模型清单、默认模型、显示名和可选徽标。模型使用权限应通过现有角色/菜单权限节点单独控制（如 `/admin/dsh-model-access`「使用 DSH 模型」），与“谁可以编辑全局配置”的权限分离；不满足条件时返回 `model: null` 和 notice。
   - **每个后台用户的官方 API Key**：在对应后台用户编辑页维护（如 `/admin/admins/{id}`），不要在配置表里为每个用户单独建配置项。服务端必须采用**可逆的应用层加密**保存 Key（因为需要解密后下发给该用户的 DSH），不得保存明文列；后台只展示“已配置”和末 4 位脱敏信息，完整 Key、密文和末 4 位原值不得出现在接口响应、列表、URL 或日志中；输入新值保存才替换，留空保存保持原值，删除需显式操作并保存。bootstrap 永不返回 Key；entitlements 只向当前授权用户返回其自己的 Key；全局配置或 Key 变化必须递增 `revision`；退出登录、会话撤销和员工失效不吊销官方 API Key。
   - MCP 服务是当前授权用户拥有的服务（不是部署共享或其他账号的服务）：OAuth 授权后由 entitlements 下发，无需员工再填写 MCP URL/token 或二次登录 MCP；token 必须是账号级凭据，数据范围、工具和写操作权限由你的服务端按该用户权限强制执行。**不限定是否只读**：只读查询和写入工具都可以提供，插件不会按只读过滤工具，也不使用 `readOnly` 字段。v1 支持 DSH 当前的 tools/resources 能力，MCP prompt 模板不在范围内。
   - 技能由服务端按授权下发版本与内容：支持版本化维护（内容或资源变化必须升级版本并递增 `revision`）、启用/停用、按全部员工/多个角色/指定员工授权（角色授权必须支持多选，而不是只能选一个角色）；插件注册为插件管理技能，不写个人技能目录。HyperfAdmin 提供后台菜单 System settings → Agent skills（`/admin/agent-skills`）管理技能、正文、资源与授权范围；`resources` 是 `{ path, mediaType, content }` 的 JSON 数组，必须按契约校验相对路径、唯一性、文本编码与大小。

4. **错误、安全与可观测性**
   - 按契约使用统一错误信封、稳定机器错误码、`Retry-After`（429/503）和可重试标记。
   - 生产环境所有端点/素材使用 HTTPS；拒绝未授权跨源重定向、TLS 降级和带用户信息的 URL。不得在日志、错误消息或 GET URL 中记录 token、密码、完整授权码或员工隐私数据。
   - 插件所有 API 请求都由 DSH Host 发起，浏览器仅打开授权页；服务端不要求为 DSH API 提供 CORS，也不能只凭浏览器 cookie 识别 API 身份。

## 交付与验收

- 按上面的 OpenAPI 3.1 定义实现服务，并用该 OpenAPI 做 schema 校验。
- 提供可直接启动的本地 mock/测试服务，包含正常 bootstrap、正常员工 entitlements，以及错误版本、缺少字段、过期/重放授权码、错误 state、未授权跨源回调、撤销后的 token、无效 refresh 等负例测试。
- 给出启动命令、测试命令和一份真实 bootstrap 响应示例；确认示例不含密钥。
- 只实现服务端与测试，不修改 DSH 插件或客户端；完成后列出你实现/修改的文件与验证结果。

## 不要做

- 不要加入契约没有的字段，或把参考 path 当作固定路径。
- 不要要求 `client_secret`、密码或任何插件端保存的定制系统密钥。
- 不要让服务端返回模型 API Key/MCP 凭据给登录前 bootstrap，或把员工级内容放进部署配置。
- 不要把 `branding.name`、页面标题或 Logo 写死为演示系统、插件名或具体业务类别名称；品牌必须跟随当前系统实际配置。
- 不要在 `configs` 表按后台用户创建 API Key 配置项，不要明文存储、回显或记录官方模型 API Key；不要要求或实现模型调用网关、虚拟 Key、模型请求代理或额度系统。
- 不要让技能角色授权只能单选；同一技能必须可以关联多个角色，并按版本和授权范围正确下发/撤销。
- 不要把 MCP 限定为只读或要求 `readOnly` 字段；不要按账号切换多个品牌或自定义 agent prompt；这些不在 v1 范围。MCP 写入工具若提供，必须按该用户权限授权并拒绝越权调用。
- 不要修改公开契约或 OpenAPI 来让自己的实现通过；若发现契约矛盾，先列出冲突并说明影响，等待确认后再改契约。
