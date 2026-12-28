# DSH Customizer 服务端接入指南

> 把本页的公开地址发给负责实现 CRM 服务端的智能体即可。本指南说明接入范围和验收要求；字段、状态码和 schema 以公开契约与 OpenAPI 为准。

- 接入指南：https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md
- 完整契约：https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/docs/server-api-contract.md
- OpenAPI 3.1：https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/docs/server-api-openapi.yaml

你正在为 DSH Customizer 插件实现 **CRM 服务端 v1 标准接口**。请先读取上面的完整契约和 OpenAPI（唯一事实源）；如果链接无法访问，先向用户说明并请其提供文档内容，不要猜测或自行发明字段。

先总结你对契约的理解和实现计划，再开始写代码。不要修改插件的客户端、演示页或 DSH 本体，也不要自行发明契约以外的字段、路径或默认地址。

## 必须实现的能力

1. **部署配置引导（bootstrap）**
   - 对应插件配置 `serviceUrl` 的完整地址，方法 `GET`，无用户鉴权，返回 JSON。`serviceUrl` 是部署管理员填写的完整 URL，插件直接请求它，不追加固定路径。
   - 返回 `contractVersion`（v1 为 `1.x`，建议 `1.0`）、严格递增的 `revision`、`locales`（`default` + `supported`）、`branding`（`name` 必填；可选 `pageTitle`、`heroHeadline`、`logo`/`favicon` 浅深色 `ImageSet`、`loginCopy`；用户可见文本使用 `LocalizedText`）、`ui.accountEntry`（`custom`/`dsh`，缺省 `dsh`）、`ui.showDshAccountSettings`（boolean，缺省 `true`）、`sync.intervalSeconds`（60–86400，缺省 300）、`auth`（`clientId`、`scopes`、`authorizationUrl`、`tokenUrl`、`revocationUrl`、`sessionRevokeUrl`）和 `api.entitlementsUrl`。
   - bootstrap 不含任何员工数据、模型/MCP token、密码或密钥。响应体不超过 64 KiB。
   - 端点地址全部由 bootstrap 返回，没有默认路径；不要要求插件走固定 `/api/dsh-customizer/...` 路径。
   - 除 `serviceUrl` 外，bootstrap 返回的 OAuth/同步端点必须与 `serviceUrl` 同源，或属于部署管理员通过 `trustedOrigins` 预先授权的 HTTPS 源（本机回环开发地址可用 HTTP）。服务端响应不能扩大白名单。

2. **OAuth 2.0 授权登录**
   - 使用授权码 + PKCE S256（RFC 6749 + RFC 7636）的**公共客户端**；不得要求或接收 `client_secret`，不支持 implicit/hybrid flow。
   - 实现 `auth.authorizationUrl`（浏览器打开）、`auth.tokenUrl`（授权码兑换 + refresh token 刷新）、`auth.revocationUrl`（RFC 7009 单 token 撤销）和 `auth.sessionRevokeUrl`（退出登录/会话撤销）。
   - 浏览器回调是 DSH Host 的本地回环 `redirect_uri`；路径只是参考示例，必须校验授权请求里收到的完整 `redirect_uri` 并做精确匹配（含动态回环端口）。授权码一次性、短生命周期（≤120 秒），绑定 `client_id`、`redirect_uri`、`code_challenge`；state 原样返回并拒绝不匹配回调。
   - token 响应必须包含 `access_token`、`token_type=Bearer`、`expires_in`、`refresh_token`、`refresh_expires_in`，带 `Cache-Control: no-store`；刷新时轮换 refresh token，旧 refresh 重用返回 `invalid_grant` 并撤销该授权家族。
   - **退出登录接口是 `auth.sessionRevokeUrl`**：POST，携带 `Bearer access token`，成功返回 204，立即撤销该会话家族及其派生的模型/MCP 凭据。仅能撤销单个 token 的 `auth.revocationUrl` 不能替代退出登录。

3. **按员工的 entitlements 同步**
   - `GET api.entitlementsUrl`，`Authorization: Bearer <access_token>`，返回当前员工的完整能力快照（资料、模型、MCP、技能、提示等）。响应必须 `Cache-Control: no-store`，支持 `revision`/幂等语义和统一错误信封。
   - `model.protocol` 在 v1 **固定为 `openai-completions`**；模型/ MCP 配置缺失时按契约返回空值或对应 notice，不要伪造配置。
   - MCP 服务是账号绑定的只读能力：OAuth 授权后由 entitlements 下发，无需员工再填写 MCP URL/token 或二次登录 MCP；token 必须是账号级凭据，数据范围和工具由你的服务端按员工权限裁剪。v1 只支持只读 tools/resources，MCP prompt 模板不在范围内。
   - 技能由服务端按授权下发版本与内容，插件注册为插件管理技能，不写个人技能目录。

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
- 不要要求 `client_secret`、密码或任何插件端保存的 CRM 密钥。
- 不要让服务端返回模型/MCP 凭据给登录前 bootstrap，或把员工级内容放进部署配置。
- 不要实现写操作 MCP 工具、按账号切换多个品牌或自定义 agent prompt；这些不在 v1 范围。
- 不要修改公开契约或 OpenAPI 来让自己的实现通过；若发现契约矛盾，先列出冲突并说明影响，等待确认后再改契约。
