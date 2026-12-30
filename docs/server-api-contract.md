# 定制系统服务端标准接口契约（DSH Customizer v1）

| 项目 | 内容 |
|---|---|
| 契约版本 | **1.0**（v1 实施基线；同一主版本内按第 10 节兼容演进） |
| 文档日期 | 2026-12-30 |
| 目标读者 | 定制系统服务端、授权服务、MCP 服务和技能服务的实现者 |
| 机器可读定义 | [OpenAPI 3.1：server-api-openapi.yaml](server-api-openapi.yaml) |
| 关联需求 | [DSH 定制插件需求文档](requirements.md) |
| 规范用语 | **必须／不得**（MUST / MUST NOT）、**应／不应**（SHOULD / SHOULD NOT）、**可**（MAY），含义按 RFC 2119 |

> **独立交付说明**：本文与 [OpenAPI 3.1 定义](server-api-openapi.yaml) 可直接交给定制系统服务端团队实施，不依赖内部需求文档或审计报告。服务端需要实现的是第 5～11 节定义的 HTTP 接口与字段；DSH 界面如何展示由插件负责，服务端只需按第 5.4 节返回显示配置。
>
> **模型接入说明**：定制系统服务端只需维护并下发官方模型 API Key 与模型配置（官方 API Base URL、模型清单、默认模型等）；**不需要实现模型调用网关、虚拟 Key 管理、模型请求代理或额度系统**。模型请求由 DSH 直接发往官方 `model.baseUrl` 接口。
>
> **适用范围**：本契约仅用于**服务端配置模式**（部署管理员填写了 `serviceUrl`）。插件另支持不填 `serviceUrl` 的本地手动配置模式，该模式不调用 bootstrap，服务端无需提供部署配置引导接口；若不使用定制系统登录则不需要任何服务端实现，若管理员手动填写 OAuth/同步端点，对应服务仍须遵循本契约第 6～9 节的协议语义。

## 1. 目的与范围

DSH Customizer 插件安装到标准 DSH 后，部署配置支持两种互斥来源：服务端自动配置（`serviceUrl` 非空）和插件内手动配置（`serviceUrl` 为空）。**本契约只用于服务端配置模式**：部署管理员在插件配置里填写一个 `serviceUrl`，插件从该地址读取本契约定义的部署配置，并自动应用品牌、Logo、DSH 侧边栏/首屏品牌位、页面/桌面窗口标题、favicon、多语言文案、账号界面模式（`ui.accountEntry`）、OAuth 参数和同步周期。手动配置模式不调用 bootstrap，不要求服务端提供部署配置引导接口。

服务端实现本契约需要提供以下能力：

1. **部署配置引导（bootstrap）**：登录前获取品牌、界面开关、语言和 OAuth/同步端点。
2. **OAuth 登录**：OAuth 2.0 授权码 + PKCE（S256）公共客户端流程，含刷新和撤销。
3. **员工能力同步**：返回当前员工的模型、MCP、技能、资料和必要提示。
4. **退出登录**：调用 `auth.sessionRevokeUrl`（会话撤销），撤销本次 DSH 授权及其派生的 MCP 凭据；部署级官方模型 API Key 不随会话吊销。

其中 MCP 不是一个独立于登录的配置：OAuth 授权成功后，entitlements 中该员工的
`mcpServers` 即成为当前账号可用的 MCP 服务，不需要员工再填写 MCP 地址/token 或二次登录。

不在本契约内：

- DSH 不代理模型请求。模型 API 请求由 DSH 直接发往 `model.baseUrl` 对应的官方模型服务，不经过定制系统网关；定制系统不需要实现模型接口网关、虚拟 Key 或模型请求代理，只需下发官方模型 API Key 与配置。
- 本契约不定义定制系统自己的账号、密码、注册、密码重置或权限管理页面；授权页可以使用定制系统现有登录/同意授权页面。
- 本期不定义按员工下发不同 agent / prompt preset 的接口。定制系统通过授权决定可用的模型、用户拥有的 MCP 服务（工具/资源）、技能和资料。

### 1.1 一期验收前提

本契约按需求文档中的建议默认编写：一个 DSH profile 绑定一个定制系统部署；本机单个 profile 的标准 Web GUI（含 SSH 本地转发）和 Desktop；授权回调使用本机回环地址。远程浏览器、多人共享一个 DSH Host、按账号切换多个品牌或智能体不在 v1 范围；若以后支持，需要单独扩展回调白名单或契约。

## 2. 地址与端点

### 2.1 `serviceUrl`：部署配置引导接口地址

在服务端配置模式下，`serviceUrl` 由部署管理员填写，是返回部署配置的**完整接口地址**，可以带任意路径，不得带 query 或 fragment。插件直接请求这个地址本身，不追加固定路径、不从域名推断接口，也不假设任何默认地址。例如：

```text
https://custom.example.com/custom/api/bootstrap
https://custom.example.com/customizer/config
```

该地址必须是 HTTPS；本地回环开发地址允许 HTTP。其余 OAuth/会话/同步接口的完整地址都由该地址返回的 bootstrap 配置给出。

### 2.2 端点总表

在服务端配置模式下，所有接口地址都由配置给出，**没有默认路径、固定路径或必须使用的 `/api/...` 路径**：

| 名称 | 地址来源 | 方法 | 发起方 | 鉴权 | 成功 | 失败体 |
|---|---|---|---|---|---|---|
| 部署配置引导 | 插件配置 `serviceUrl` 本身（完整地址） | GET | DSH Host | 无 | 200 JSON | 统一错误信封 |
| 定制系统授权页 | `auth.authorizationUrl` | GET | 员工浏览器 | 定制系统登录/同意 | 302 回 `redirect_uri` | 302 或错误页 |
| 令牌兑换/刷新 | `auth.tokenUrl` | POST | DSH Host | 公共客户端 + PKCE / refresh token | 200 JSON | OAuth 2.0 错误对象 |
| 单 token 撤销 | `auth.revocationUrl` | POST | DSH Host | 公共客户端 | 200 空 | OAuth 2.0 错误对象 |
| 退出登录（会话撤销） | `auth.sessionRevokeUrl` | POST | DSH Host | Bearer access token | 204 空 | 统一错误信封 |
| 员工能力同步 | `api.entitlementsUrl` | GET | DSH Host | Bearer access token | 200 JSON | 统一错误信封 |

除 `serviceUrl` 外，插件实际调用的每个端点地址都从 bootstrap 的 `auth.*Url`、`api.entitlementsUrl` 读取。这些地址必须是绝对 HTTPS URL，或以 `/` 开头、解析到 `serviceUrl` 原点的根相对 URL，并满足 2.3 的可信来源限制；服务端可以使用任意路径、网关前缀或独立域名。根相对地址解析后仍受同源/可信来源规则约束，`//host/...` 协议相对地址不被接受。文中以及 OpenAPI/示例中出现的 `/api/dsh-customizer/v1/...` 路径**只是参考示例，不是强制路径或默认路径**；插件不得写死它们或自行拼接。

手动配置模式不使用 bootstrap：部署管理员在插件本地配置中直接填写 OAuth/同步端点，插件按相同的 OAuth、同步和退出登录语义调用。手动模式不要求与 `serviceUrl` 同源（此时没有 `serviceUrl`），但端点仍须为绝对 HTTPS（本机回环开发地址可为 HTTP）；具体校验规则由插件本地配置负责，不属于服务端契约的实现范围。

浏览器只打开授权页；其余请求均由 DSH Host 发起。服务端**不要求**提供 CORS，也不得只依赖浏览器 cookie 来识别 DSH 的 API 请求。

### 2.3 URL 可信来源

- 在服务端配置模式下，bootstrap 返回的 `auth.*Url`、`api.entitlementsUrl` 可以是绝对 HTTPS URL（本机回环开发地址可为 HTTP），也可以是以 `/` 开头、解析到 `serviceUrl` 原点的根相对 URL；解析后的地址必须与 `serviceUrl` 同源，或属于部署管理员在插件配置 `trustedOrigins` 中预先列出的源；响应本身不能扩大这个白名单。entitlements 返回的 `mcpServers[].url` 必须是绝对 HTTPS URL（本机回环开发地址可为 HTTP），并且遵循相同的同源/白名单规则。TLS 降级、带用户信息的 URL 和列表之外的跨源调用一律拒绝。**例外：** entitlements 的 `model.baseUrl` 是定制系统后台配置的官方模型 API 地址，允许跨源；仍须为绝对 HTTPS（本机回环开发地址可为 HTTP），不得带用户信息、查询参数或锚点，不需要 `trustedOrigins` 白名单。手动配置模式不使用此同源/白名单规则，手动填写的端点和素材由部署管理员直接指定，仍须 HTTPS 并经过插件校验。
- 品牌、Logo、favicon 的工作由 DSH Host 拉取。素材 URL 可以是绝对 HTTPS URL，也可以是以 `/` 开头、解析到 `serviceUrl` 原点的 URL；Host 必须验证格式、来源、解码结果和大小，客户端不直接加载任意远端图片。
- 禁止重定向到未授权源、TLS 降级、带用户信息的 URL、超过限制的响应体和结构不合法的响应。

### 2.4 授权回调地址（不是定制系统服务端路由）

授权完成后浏览器回到 DSH Host 的本地回调；该地址不是定制系统服务端接口。插件会在授权请求的 `redirect_uri` 参数中直接给出完整地址，服务端必须以请求中收到的完整 `redirect_uri` 做精确校验和白名单，不要猜路径，也不要把下例当作定制系统自己的路由：

```text
{DSH Host origin}/dsh-customizer/oauth/callback
```

上面的路径是当前 DSH 插件实际使用的回调路径；历史文档/兼容部署中也可能出现 `/api/dsh-customizer/oauth/callback`，服务端不要写死任何单一示例路径，应以授权请求中实际收到的 `redirect_uri` 为准做登记与精确匹配。一期按本机/SSH 本地转发场景，Host origin 属于 `http://127.0.0.1:<port>`、`http://localhost:<port>` 或 `http://[::1]:<port>`。授权服务必须允许该公共客户端使用回环地址加动态端口的回调（RFC 8252 的 loopback 规则），并在授权请求和 token 请求中核对 `redirect_uri` 原样一致。其他 origin 的回调必须被拒绝；需要远程访问时由后续需求单独扩展。

## 3. 通用约定

### 3.1 HTTP、JSON 与编码

- 除 OAuth token/revoke 使用 `application/x-www-form-urlencoded` 外，请求/响应体使用 UTF-8 JSON，`Content-Type: application/json; charset=utf-8`。
- 时间使用 RFC 3339 UTC 秒精度，例如 `2027-01-25T00:00:00Z`；`expires_in`、`refresh_expires_in` 表示从响应时刻起算的剩余秒数。
- ID、token、scope、provider 标识都是大小写敏感的原始字符串，插件不得擅自改写；业务文本按第 4 节做本地化。
- API JSON 字段使用 camelCase；OAuth 标准表单参数及 token 响应字段沿用 RFC 的 snake_case（如 `access_token`、`grant_type`）。
- 插件**必须忽略**同主版本内的未知可选字段；服务端不得在 v1 内改变既有字段的含义、类型或可空性。

### 3.2 请求头与缓存

- API 请求使用 `Authorization: Bearer <access_token>`；token 只放在请求头，不得放在 URL、日志或错误消息中。
- 插件在 bootstrap 和 entitlements 请求中带 `Accept-Language` 表示 DSH 当前界面语言；授权页 URL 带 `ui_locales`。
- 任何包含 token、员工资料、模型/MCP/技能快照的响应**必须**设置 `Cache-Control: no-store`。bootstrap 不含密钥，可缓存；建议使用 `Cache-Control: no-cache`，插件以自己的 revision 缓存为准。
- 401 响应**应**带 `WWW-Authenticate: Bearer error="invalid_token"`。429 和 503 **应**尽可能带 `Retry-After`（秒）。

### 3.3 响应大小与数量上限

以下限制同时用于服务端契约校验和插件侧防护；服务端不得故意返回超限内容。超限、结构不合法或解码失败的响应由插件丢弃并保留该 `serviceUrl` 的上次成功状态。

| 项目 | 上限／范围 |
|---|---|
| bootstrap 响应体 | 64 KiB |
| token 响应体 | 16 KiB |
| entitlements 响应体 | 4 MiB |
| 单条端点 URL 或素材 URL | 2048 字符 |
| `LocalizedText` 的每个字符串 | 1–1000 个 Unicode 码点，不得为空 |
| Logo | 单张 ≤ 512 KiB、长边 ≤ 2048 px、宽高比 1:4–4:1；PNG/JPEG/WebP |
| favicon | 单张 ≤ 512 KiB、长边 ≤ 2048 px；PNG/ICO，或经清洗的静态 SVG |
| `model.models` | 1–100 项 |
| `mcpServers` | 0–8 项 |
| `skills` | 0–50 项 |
| 单个技能 `content` | 1–262144 字符（UTF-8） |
| 单个技能的 `resources` | 0–50 项；每项 `content` ≤ 262144 字符；`path` ≤ 256 字符 |
| `notices` | 0–20 项 |
| `sync.intervalSeconds` | 60–86400，默认 300 |
| `code_verifier` | 43–128 字符（PKCE） |
| OAuth `state` | 16–512 字符，由 Host 生成的一次性随机值 |

## 4. 多语言规范

### 4.1 语言标签

语言标签使用 BCP 47（如 `zh-CN`、`zh-TW`、`zh-Hant-TW`、`en`），在 `locales.supported` 与 `translations` 的 key 中使用。匹配时大小写不敏感，下划线按连字符处理；标签必须语法合法。

bootstrap 的 `locales` 必须声明：

```json
{
  "default": "zh-CN",
  "supported": ["zh-CN", "zh-TW", "en"]
}
```

- `default` 必须是 `supported` 中的一项。
- `supported` 是服务端可提供品牌/界面文案的语言白名单和展示顺序，至少有一项。
- 插件界面自身有内置 locale 资源，不因服务端只声明两种语言而被限制；服务端文案的字段级解析见 4.2。

### 4.2 `LocalizedText`

所有**服务端下发的用户可见文本**都使用下面这个结构；它既支持多语言，也保证服务端漏掉某个翻译时仍有确定回退：

```json
{
  "default": "示例应用",
  "translations": {
    "en": "Example App",
    "zh-TW": "範例應用"
  }
}
```

规则：

- `default` 必填、非空，是最终回退；`translations` 可选，key 为 BCP 47，value 为非空字符串。`translations` 不重复定义 `default` 的 key（大小写不敏感）。
- 所有文本按纯文本渲染，不得当作可信 HTML；换行可使用 `\n`。插件不把服务端文本当作代码或模板执行。
- 解析时按当前 DSH 界面语言构造候选标签：去掉 Unicode 扩展，依次截去最右子标签（例如 `zh-Hant-TW` → `zh-Hant-TW`、`zh-Hant`、`zh`），逐项在 `translations` 中查找；都不命中时返回 `default`。
- `locales.default` 是部署的主语言声明；字段没有命中时**以该字段的 `default` 回退**，不会拿另一种语言的字符串冒充当前语言。
- 当前语言没有翻译不是错误，不阻断登录、同步或能力使用。

实现伪代码：

```text
resolve(text, dshLocale):
  locale = normalizeBcp47(dshLocale)            # 例如 zh-Hans-CN
  for tag in candidateTags(locale):              # zh-Hans-CN → zh-Hans → zh
    if tag in text.translations (case-insensitive):
      return text.translations[tag]
  return text.default
```

### 4.3 使用 `LocalizedText` 的字段

以下字段必须或可以是 `LocalizedText`：

| 位置 | 是否必须 |
|---|---|
| `branding.name` | 是 |
| `branding.pageTitle` | 否，缺省时插件回退到名称 |
| `branding.heroHeadline` | 否，省略时使用 DSH 当前语言的默认新会话首屏文案 |
| `branding.loginCopy.heading` / `.description` / `.buttonLabel` | 否，省略时用插件内置多语言文案 |
| `model.displayName`、`model.models[].displayName`、`model.models[].badge.text` | 否 |
| `mcpServers[].displayName` | 否 |
| `skills[].description`、`skills[].whenToUse` | `description` 是，`whenToUse` 否 |
| `notices[].message` | 是（每条 notice 有 message 时） |

`user.displayName` 是员工的定制系统姓名，不翻译。`serviceUrl`、ID、scope、provider、模型 ID、技能 `name`/`version`、token 和机器错误码不本地化。技能 `content` 是单一 UTF-8 Markdown 文本；若定制系统需要按语言提供不同技能内容，应通过不同技能或更新版本并递增 revision 表达，不在 `content` 内混排语言键。

### 4.4 请求与授权页的语言

- bootstrap 和 entitlements 请求带 `Accept-Language: <DSH 当前语言>`；服务端可以用它选择纯人类可读的日志/辅助信息语言，但结构化展示字段仍以 `LocalizedText` 为主，不能只返回当前请求语言而丢掉 `default`。
- OAuth 授权请求带 `ui_locales`（空格分隔的 BCP 47 标签）；定制系统授权/登录页应优先按它显示对应语言。
- 插件自身界面语言：跟随 DSH 当前 UI 语言；首期至少提供 `zh-CN`、`zh-TW`、`en` locale 资源，其他语言通过新增 locale 资源包扩展，不在业务代码中写死语言枚举。
- 插件 UI 缺翻译时按「当前语言 → 同语种 → 英文 → 默认资源」回退，不显示空白或 key；整个切换不能要求重新安装插件，必要时随 DSH 的语言刷新机制重开页面。
- 布局要适应俄语、德语等较长文案；窄屏不能截断主操作。

## 5. 部署配置引导（bootstrap）

仅服务端配置模式调用本接口：`GET {serviceUrl}`（直接使用插件配置中的完整地址，不追加路径），无用户鉴权，无请求体；可带 `Accept-Language`。手动配置模式不请求 bootstrap。

响应是完整的部署配置。字段或结构无效时，插件不得部分应用；应保留该 `serviceUrl` 上次成功配置并显示错误。

### 5.1 响应字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `contractVersion` | string `major.minor` | 是 | 本契约版本；v1 契约对应 1.x。插件拒绝不兼容的主版本，不部分应用。 |
| `revision` | integer ≥ 1 | 是 | 部署配置单调递增版本。任何字段变化必须递增，不得回退或重复。 |
| `locales` | object | 是 | `default`、`supported`，见第 4 节。 |
| `branding.name` | LocalizedText | 是 | 品牌名称，用于插件自有界面与 DSH 品牌位；**必须取当前系统实际配置的应用名称（如 `APP_NAME`）**，不得写死插件名、演示品牌或具体业务类别名称。 |
| `branding.pageTitle` | LocalizedText | 否 | 页面/Desktop 窗口标题的产品名部分；缺省回退 `branding.name`；若返回也必须取当前系统应用名称。会话标题由 DSH 维护。 |
| `branding.heroHeadline` | LocalizedText | 否 | 空白新会话首屏的主标题文案；缺省时保留 DSH 当前语言的默认文案（中文为「探索未至之境」）。只替换新会话首屏，不改变已有会话的标题。若配置，应使用当前系统应用名称。 |
| `branding.logo` | ImageSet | 否 | `{ light, dark? }`。Host 拉取、校验并缓存；应取当前系统实际配置的品牌图片（如 `APP_LOGO`）；未配置缺失时回退品牌名。 |
| `branding.favicon` | ImageSet | 否 | `{ light, dark? }`。仅影响 Web 浏览器 favicon；应取当前系统实际配置的品牌图片（如 `APP_LOGO` 或独立 favicon 配置）。 |
| `branding.loginCopy` | object | 否 | 可选的 `heading` / `description` / `buttonLabel`，均为 LocalizedText。省略时插件使用内置多语言文案（自动带入当前应用名称）；若返回，文案应使用当前应用名称、登录按钮保持简洁，不要写死“定制系统账号”等占位文案。 |
| `ui.accountEntry` | string enum：`custom` / `dsh` | 否 | 账号界面模式，同时决定左下角账号入口与 Settings 中显示哪套账号项：`custom` 使用对接系统的定制系统账号界面，`dsh` 保留 DSH 原生账号界面；缺省 **`dsh`**。语义见 5.4。 |
| `ui.showDshAccountSettings` | boolean | 否 | **已废弃，仅为 v1 兼容接受并忽略**；取值不再影响界面，请统一使用 `ui.accountEntry`。 |
| `sync.intervalSeconds` | integer | 否 | 60–86400，缺省 300。超出范围视为无效配置。 |
| `auth.clientId` | string | 是 | OAuth 公共客户端 ID；不能包含 client secret。 |
| `auth.scopes` | string[] | 是 | 授权时提交的 scope；可为空数组。 |
| `auth.authorizationUrl` | URL | 是 | 授权端点（见第 6 节），绝对 HTTPS URL 或解析到 `serviceUrl` 原点的根相对 URL。 |
| `auth.tokenUrl` | URL | 是 | token/refresh 端点，绝对 HTTPS URL 或解析到 `serviceUrl` 原点的根相对 URL。 |
| `auth.revocationUrl` | URL | 是 | RFC 7009 单 token 撤销端点。 |
| `auth.sessionRevokeUrl` | URL | 是 | 退出登录/会话撤销端点；撤销当前授权家族及其派生的 MCP 凭据，不吊销部署级官方模型 API Key。 |
| `api.entitlementsUrl` | URL | 是 | 当前员工能力快照端点。 |

`auth.*Url` 与 `api.entitlementsUrl` 都支持绝对 HTTPS URL 或根相对 URL；根相对地址以 `/` 开头、按 `serviceUrl` 的原点解析，解析后必须满足 2.3 的同源/可信来源规则；`//host/...` 协议相对地址不接受。手动模式端点没有 `serviceUrl` 作为基准，仍须填写绝对 HTTPS URL。

`ImageSet` 的 `light` 是默认/浅色图；`dark` 缺省时与 `light` 共用。Logo 和 favicon 的 URL 解析、格式与上限见 2.3、3.3、4.2。Logo 不是按语言区分的素材。

**品牌来源要求：** `branding.name`、`pageTitle`、`logo`、`favicon` 必须来自当前系统实际配置（例如环境变量 `APP_NAME`、`APP_LOGO` 或系统品牌设置），不得写死为插件名、演示品牌或具体业务类别名称；系统品牌配置变化时 bootstrap 的 `revision` 必须递增。`heroHeadline` 与 `loginCopy` 未显式配置时可以省略，由插件使用内置文案；如配置，文案必须使用当前应用名称而不是“定制系统”等固定占位称呼。

### 5.2 版本与刷新

- bootstrap 通过插件配置的 `serviceUrl` 原样请求，不拼接或推导；其他端点由 bootstrap 返回。插件在每次加载、打开登录页、手动刷新或页面保持打开时的约定刷新时机重新获取 bootstrap。
- `revision` 更高且通过校验的新 bootstrap 才可替换旧值；同一 `serviceUrl` 的旧 revision 不得覆盖新值。切换 `serviceUrl` 等于切换环境，旧环境缓存、凭证和已下发能力按需求 4.1 清理。
- 图片素材按其 URL 单独拉取和缓存；bootstrap 更新后应按 revision 重新应用品牌位和品牌资源，失败时沿用该 `serviceUrl` 上次成功的图片缓存。
- 服务端不必须支持 304；若支持条件请求，不得让 304 破坏 revision 比较。任何签名/授权失败都不得回退到另一个环境。

### 5.3 示例

```json
{
  "contractVersion": "1.0",
  "revision": 12,
  "locales": {
    "default": "zh-CN",
    "supported": ["zh-CN", "zh-TW", "en"]
  },
  "branding": {
    "name": {
      "default": "示例应用",
      "translations": {
        "en": "Example App",
        "zh-TW": "範例應用"
      }
    },
    "pageTitle": {
      "default": "示例应用",
      "translations": {
        "en": "Example App",
        "zh-TW": "範例應用"
      }
    },
    "heroHeadline": {
      "default": "欢迎使用示例应用",
      "translations": {
        "en": "Welcome to Example App",
        "zh-TW": "歡迎使用範例應用"
      }
    },
    "logo": {
      "light": "/assets/customizer/logo-light.png",
      "dark": "/assets/customizer/logo-dark.png"
    },
    "favicon": {
      "light": "/assets/customizer/favicon-light.png",
      "dark": "/assets/customizer/favicon-dark.png"
    },
    "loginCopy": {
      "description": {
        "default": "使用您的示例应用账号继续",
        "translations": {
          "en": "Continue with your Example App account",
          "zh-TW": "使用您的範例應用帳號繼續"
        }
      },
      "buttonLabel": {
        "default": "登录",
        "translations": {
          "en": "Sign in",
          "zh-TW": "登入"
        }
      }
    }
  },
  "ui": {
    "accountEntry": "custom"
  },
  "sync": {
    "intervalSeconds": 300
  },
  "auth": {
    "clientId": "dsh-customizer-public",
    "scopes": ["customizer:sync"],
    "authorizationUrl": "https://custom.example.com/custom/oauth/authorize",
    "tokenUrl": "https://custom.example.com/custom/oauth/token",
    "revocationUrl": "https://custom.example.com/custom/oauth/revoke",
    "sessionRevokeUrl": "https://custom.example.com/custom/session/revoke"
  },
  "api": {
    "entitlementsUrl": "https://custom.example.com/custom/entitlements"
  }
}
```

### 5.4 账号界面显示配置（`ui`）

服务端只在 bootstrap 的 `ui` 对象里返回一个生效的账号界面模式 `ui.accountEntry`；它只控制 DSH 的账号相关 UI，**不会改变 DSH 原生账号的登录、退出、凭证、余额、用量、API Key 或模型账户逻辑**。插件使用 DSH 公开的 slot/优先级机制注册自己的界面，不直接操作 DSH 账号服务。

| 取值 | 左下角账号入口 | Settings 中的账号项 |
|---|---|---|
| `custom`（定制系统账号） | DSH 左下角账号位置由插件按 DSH 原生 `settings.launcher` 菜单逻辑接管：未登录定制系统时保持省略号 +「更多」入口，菜单提供「设置」和「登录」；点击登录直接发起定制系统 OAuth 并在 DSH 中显示等待登录弹窗（可取消、重试、复制登录链接），不打开设置页；登录后显示 24px 头像（有 `user.avatarUrl` 时显示头像，否则用户图标）与定制系统显示名，菜单提供「设置」「账号」「退出登录」。不得显示 DSH 官方账号头像、名称或登录入口。 | 隐藏 DSH 官方「账号与余额」；仅当定制系统账号已登录时显示插件「账号」项。未登录时该设置项不显示，且设置页默认选中第一个通用设置（general）。 |
| `dsh`（缺省，DSH 原生账号） | 保持 DSH 原生账号入口，不占用该位置；原生登录/退出菜单与行为不变。 | 不显示插件定制系统账号项；DSH 官方「账号与余额」按 DSH 自身登录状态显示，插件不隐藏它。 |

- `ui.accountEntry` 是账号界面的唯一模式字段，两个位置必须按同一模式二选一显示，不允许独立组合。缺省 `dsh` 保持 DSH 原样。
- `ui.accountEntry="custom"` 要求登录与同步配置完整：服务端 bootstrap 的 `auth` 为必填且需通过校验，因此正常的服务端配置不受额外限制；本地手动配置只有在 `auth.clientId`、所有登录/撤销端点与 `api.entitlementsUrl` 全部填写且合法时才可选择 `custom`，否则配置页禁用该选项并以 `ACCOUNT_ENTRY_LOGIN_REQUIRED` 拒绝保存，旧的不完整手动配置读取时按 `dsh` 兼容处理。
- `ui.showDshAccountSettings` 已废弃：v1 兼容期内插件仍接受该字段但不校验、不应用、不影响任何界面；服务端应停止发送，新接入只发送 `ui.accountEntry`。
- 插件只做界面显隐，不注销 DSH 账号、不删除 DSH 凭证、不停用官方账号或 API Key，也不控制其他 DSH 登录流程（例如模型引导的登录步骤）。
- DSH 0.4.0-rc.1 的 `settings.section` 是只追加列表槽位，无法通过公开过滤接口移除官方或插件账号导航项；插件按已批准的兼容绕行在已渲染的 Settings 面板中隐藏目标导航项（定制模式隐藏官方「账号与余额」及未登录时的插件账号项）；未登录时激活的官方账号页切回通用设置（general），登录后激活的官方账号页切到插件账号页，并在模式变化、配置移除或插件卸载时还原。DSH 提供公开扩展点后应迁移。
- bootstrap 变化后，插件在成功刷新配置时应用新的模式；刷新失败保留上次成功的值。`serviceUrl` 切换、切回 `dsh` 或卸载时恢复 DSH 原生账号入口与设置页。
- 字段缺失时按缺省 `dsh` 保持 DSH 原样，不能默认隐藏 DSH 官方账号界面。

## 6. OAuth 登录与令牌

### 6.1 流程

使用 OAuth 2.0 授权码模式（RFC 6749）加 PKCE S256（RFC 7636）。必须使用公共客户端：**不保存、不提交 client_secret**；不得使用 implicit/hybrid flow。

```text
1. DSH Host 生成一次性 state、code_verifier 和 S256 code_challenge。
2. 浏览器打开 auth.authorizationUrl，携带 client_id、redirect_uri、state、PKCE 参数、scope、ui_locales。
3. 员工在定制系统页面登录并同意授权；服务端校验后 302 回 redirect_uri，带 code 与 state。
4. DSH Host 校验 state，确认回调属于当前未取消的授权尝试；向 tokenUrl POST code + code_verifier 等。
5. 服务端核验 PKCE/redirect_uri，返回 access_token、refresh_token 及其剩余秒数。
6. Host 将令牌存入 Host 凭证存储，再用 Authorization: Bearer 调用 entitlementsUrl。
```

- `state` 是一次性的、不可预测的；服务端必须原样返回；Host 在兑换前校验。
- `code` 是一次性的、短生命周期的（**不得超过 120 秒**），并绑定 `client_id`、`redirect_uri` 和 `code_challenge`。重复使用、state 不匹配、尝试取消/过期或被新尝试取代的回调，都不得产生可用凭证。
- 服务端必须拒绝未登记或非精确匹配的 `redirect_uri`；一期只接受 2.4 的回环回调。回调在浏览器地址栏中只出现 `code` 和 `state`，不得出现 access/refresh token。
- Host 读取回调 URL 中的 `code` 并校验 `state` 后立即兑换，随后重定向到不含 `code`/`state` 的页面；插件前端页面/DOM 不读取、不保存授权码或令牌。授权码只应在 Host 的回调处理路径中被消费，不能进入页面状态或日志。

### 6.2 授权请求

`GET {auth.authorizationUrl}`（服务端配置模式下由 bootstrap 返回；手动配置模式下由部署管理员直接填写）：

| 参数 | 必填 | 说明 |
|---|---:|---|
| `response_type=code` | 是 | 仅允许授权码模式。 |
| `client_id` | 是 | `auth.clientId`。 |
| `redirect_uri` | 是 | DSH Host 的完整回调地址；服务端按 2.4 精确校验。 |
| `state` | 是 | Host 生成的一次性随机值，16–512 字符。 |
| `code_challenge` | 是 | `BASE64URL(SHA-256(ASCII(code_verifier)))`，43–128 字符。 |
| `code_challenge_method=S256` | 是 | 拒绝 plain。 |
| `scope` | 否 | 来自 `auth.scopes`，空格分隔。 |
| `ui_locales` | 否 | 空格分隔的 BCP 47 标签，如 `zh-CN en`。 |

成功：302 到完全匹配的 `redirect_uri`，带 `code` 与 `state`。失败：按 OAuth 2.0 以 `error`（如 `access_denied`、`invalid_request`）、可选 `error_description` 和 `state` 回跳；不得把内部堆栈、密码或 token 放进 URL。

### 6.3 令牌兑换与刷新

`POST {auth.tokenUrl}`（服务端配置模式下由 bootstrap 返回；手动配置模式下由部署管理员直接填写），请求体必须是 `application/x-www-form-urlencoded`，无 client secret。

**授权码兑换：**

| 字段 | 必填 | 说明 |
|---|---:|---|
| `grant_type=authorization_code` | 是 | |
| `code` | 是 | 刚收到的授权码。 |
| `redirect_uri` | 是 | 与授权请求、授权码绑定的值完全一致。 |
| `client_id` | 是 | 与授权请求一致。 |
| `code_verifier` | 是 | 原始 PKCE verifier（43–128 字符），不得出现在授权 URL 中。 |

**刷新：**

| 字段 | 必填 | 说明 |
|---|---:|---|
| `grant_type=refresh_token` | 是 | |
| `refresh_token` | 是 | 上次响应中的 refresh token。 |
| `client_id` | 是 | 同一个公共客户端。 |
| `scope` | 否 | 只能缩小，不得扩大原 scope。 |

成功响应（`200`，`Cache-Control: no-store`）：

| 字段 | 必填 | 说明 |
|---|---:|---|
| `access_token` | 是 | 不透明 Bearer token，插件不解析其内部结构。 |
| `token_type` | 是 | 固定 `Bearer`。 |
| `expires_in` | 是 | access token 剩余有效秒数，正整数。 |
| `refresh_token` | 是 | 刷新用 token；每次刷新**必须轮换**为新值。 |
| `refresh_expires_in` | 是 | refresh token 剩余有效秒数，正整数；用于临近到期时提示重新授权。 |
| `scope` | 否 | 实际授予的 scope。 |

token 至少应有 256 位不可预测随机性；服务端必须在日志中脱敏。服务端可以签发 JWT，但插件只把它当不透明 Bearer token，不能要求插件解析 claims。

刷新规则：

- 每次刷新都签发新的 `refresh_token`，旧的立即失效；检测到旧 refresh token 被再次使用时，返回 `invalid_grant` 并撤销该授权家族。
- access token 到期、被撤销或收到 401 时，Host 在用户的同一登录上下文中尝试一次刷新；刷新失败（如 `invalid_grant`）提示重新授权，不静默切换账号或 provider。
- 不得用刷新 token 请求绕过退出登录接口 `auth.sessionRevokeUrl`。
- OAuth 授权成功后，该员工拥有的 MCP 服务及其账号级凭据由 entitlements 的 `mcpServers` 直接返回；授权页不需要另外的 MCP 授权步骤，插件也不在 DSH 设置里要求员工手工填写 MCP URL/token。

### 6.4 退出登录与撤销

退出登录的接口是 `auth.sessionRevokeUrl`（会话撤销/退出登录端点）。`auth.revocationUrl` 是 RFC 7009 撤销入口，撤销范围由 token 类型决定（见本节末），不能替代退出登录。两者的完整地址在服务端配置模式下由 bootstrap 返回，在手动配置模式下由部署管理员直接填写。

**退出登录（会话撤销）**：`POST {auth.sessionRevokeUrl}`，带 `Authorization: Bearer <access_token>`，无请求体。成功返回 204。服务端必须使本次授权家族的 access token、refresh token、MCP token 及其他由本次授权派生的定制系统凭据全部失效；部署级官方模型 API Key 不在撤销范围。重复调用幂等。若 token 已失效，返回 401。

Host 的退出顺序：

1. access token 仍有效时直接调用；已过期且 refresh token 有效时先尝试刷新，再用新的 access token 调用。
2. 定制系统不可达、返回 401/429/503 或超时时，仍继续完成本地清理：本地凭证、模型路由、MCP、技能和账号资料；退出不能被网络故障阻塞。
3. 卸载或切换 `serviceUrl` 同样执行本地清理，不依赖定制系统可达。

**RFC 7009 单 token 撤销**：`POST {auth.revocationUrl}`，表单字段 `token`（必填）、`token_type_hint`（`access_token` 或 `refresh_token`，可选）、`client_id`（必填）；`token_type_hint` 只是优化提示，服务端以 token 实际类型为准。**撤销 refresh token 时，必须立即使该 token 所属授权家族的 refresh token、全部 access token、MCP token 及其他定制系统派生凭据失效，并将家族置为不可恢复的撤销状态；撤销 access token 时，只使该 access token 失效，不撤销同家族的 refresh token 或 MCP 凭据。官方模型 API Key 由官方平台管理，不在定制系统会话撤销范围。** 对未知/已撤销的 token 也返回 200（空响应体）；不要回显 token。该接口不代表退出登录（退出登录仍调用 `auth.sessionRevokeUrl`），也不提供恢复已撤销家族的能力。

## 7. 员工能力同步（entitlements）

`GET {api.entitlementsUrl}`（服务端配置模式下由 bootstrap 返回；手动配置模式下由部署管理员直接填写），`Authorization: Bearer <access_token>`，可带 `Accept-Language`。返回当前员工的**完整**能力快照，响应必须带 `Cache-Control: no-store`。

### 7.1 顶层字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `revision` | integer ≥ 1 | 是 | 按员工单调递增。任何字段（包括 token、过期时间、模型、MCP、技能、资料）变化必须递增，不能回退或复用。 |
| `user` | object | 是 | 员工身份，见 7.2。 |
| `model` | object / null | 是 | 模型配置；没有可用模型时必须为 `null`，不是缺省字段。 |
| `mcpServers` | array | 是 | 当前授权用户拥有的 MCP 服务列表；没有时必须为 `[]`。 |
| `skills` | array | 是 | 技能列表；没有时必须为 `[]`。 |
| `notices` | array | 否 | 可选的用户提示，见 7.6。 |

同步规则：

- 登录成功后立即请求一次；之后按 `sync.intervalSeconds` 周期同步，并在启动、恢复前台、手动刷新、凭据被上游拒绝时提前同步。
- 每次返回的是完整最新状态；插件不能把缺失字段当成“未变化”。`revision` 更低的响应一律丢弃；同一账号的 `revision` 不得回退。
- 员工资料、模型配置（含官方 API Key 轮换）、MCP 配置/凭据、技能任何一项变化时，**必须递增 revision**。仅叶子字段的顺序变化不算变化，但实际值/有效状态变化都算。
- 服务端撤销某项能力时，新快照中必须返回 `model: null`、对应 MCP/技能不在数组中等明确状态，而不能保留旧值；服务端同时应撤销不再下发的 token。
- `mcpServers`、`skills` 缺项或 `model` 缺省都是无效响应，不得用缺省代替 `null`/`[]`。

### 7.2 员工资料

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `user.id` | string | 是 | 稳定员工 ID（不得随重新登录变化）。 |
| `user.displayName` | string | 是 | 员工显示名（不本地化）。 |
| `user.avatarUrl` | URL | 否 | 头像；取不到时可省略或由 Host 回退。 |
| `user.contact` | string | 否 | 可选的脱敏联系方式；不得超量返回敏感身份信息。 |

### 7.3 模型配置

没有模型权限时 `model: null`；存在时：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `provider` | string | 是 | 稳定路由标识，`[a-z][a-z0-9-]{0,31}`；插件映射到自己的 DSH provider 命名空间，不能与其他 provider 冲突。 |
| `displayName` | LocalizedText | 否 | 模型 provider 的显示名；应使用当前系统配置的应用名称（如 `APP_NAME`），用于 DSH 模型选择器分组显示。 |
| `protocol` | enum | 是 | v1 固定为 `openai-completions`（OpenAI Chat Completions 兼容协议）。其他协议不在 v1 范围；遇到未知 `protocol` 只禁用模型并显示不支持，不阻断登录、不切换 provider。 |
| `baseUrl` | URL | 是 | 官方模型 API 地址（HTTPS；本地回环开发可 HTTP）。由定制系统后台配置/下发，DSH 直连，不经过定制系统网关；允许跨源，不要求同源或 `trustedOrigins`；不得包含用户信息、查询参数或锚点。 |
| `token` | string | 是 | 官方模型 API Key，只在 Host 凭证存储中使用；应支持按后台用户分别配置并加密存储（HyperfAdmin 当前实现），也可按部署约定共享；不要求按员工唯一；不得明文落库或出现在 bootstrap/日志中。 |
| `expiresAt` | date-time | 否 | token 到期时间；缺失表示服务端未声明，不表示永不过期。 |
| `defaultModel` | string | 是 | 默认模型 ID，必须存在于 `models`。 |
| `models` | array | 是 | 1–100 个模型；每项至少包含 `id`，可有 `displayName`（LocalizedText）、`contextWindow`、`maxTokens`、`badge`（`{ text: LocalizedText, tone }`，tone 为 `neutral` / `info` / `success` / `warning`）。 |

- **全局模型配置**：复用当前系统现有配置管理（例如 HyperfAdmin 的 `/admin/configs` 与 `configs` 表配置项 `dsh_customizer_model_config`），不要求另建插件专用配置页或数据表；默认建议 DeepSeek 官方 OpenAI 兼容接口 `https://api.deepseek.com` 与 `deepseek-flash`。管理员可维护 Base URL、provider/显示名、模型清单、默认模型和可选 `models[].badge`。`models[].badge.text` 必须是非空 `LocalizedText`，`tone` 必须为 `neutral` / `info` / `success` / `warning` 之一（缺省 `neutral`），用于 DSH 模型选择器徽标展示；不合法时应拒绝该模型配置。
- **模型访问权限**：模型使用权限应由角色/菜单权限节点单独控制（例如 `/admin/dsh-model-access`「使用 DSH 模型」），与“谁可以编辑全局模型配置”分离；超管默认可用。没有权限、全局配置禁用/非法或员工自己的 API Key 为空/不可解密时返回 `model: null` 和对应 notice，不阻断登录、MCP 和技能。
- **DeepSeek 推理等级**：当 `provider`/`baseUrl`/模型 ID 指向 DeepSeek 官方模型时，插件会自动向 DSH 模型选择器提供与官方 DeepSeek 一致的推理等级（低 / 高 / 最高，默认高），并在直连官方 OpenAI 兼容接口时发送 `thinking` 与 `reasoning_effort`、回传历史思考内容；服务端无需实现推理转发或额外字段。
- **DeepSeek 图片输入**：当模型为官方视觉模型 `deepseek-flash`（含向后兼容的 `deepseek-v4-flash-vision-exp` 或带 `vision` 的 DeepSeek 模型 ID）时，插件会自动向 DSH 声明 `image` 输入能力，并将 DSH 图片附件按官方 OpenAI 兼容格式转换为 `image_url` data URL 直传；支持用户、系统与工具消息中的图片，历史中已卸载的图片会转为文本占位，`deepseek-v4-pro` 等纯文本模型保持不支持图片。服务端无需实现图片上传、转发或额外字段。
- **每个后台用户的 API Key**：在对应后台用户编辑页（例如 `/admin/admins/{id}`）维护，不要在配置表为每个用户单独建配置项；服务端必须采用**可逆的应用层加密**保存（需要解密后下发给对应 DSH），不得保存明文列；后台只展示“已配置”和末 4 位脱敏信息，完整 Key、密文与末 4 位原值不得回显或进入日志；输入新值保存时替换，留空保持原值，删除需显式操作并保存。bootstrap 永不返回 Key；entitlements 只返回当前授权用户自己的 Key；退出登录、会话撤销和员工失效不吊销官方 API Key。
- 管理员轮换官方 API Key 或修改模型配置必须产生新的 `revision`；插件在成功接收新快照后使用新配置，不继续使用旧 Key。`token` 可以是部署级共享或按员工配置的官方 API Key（不要求按员工唯一）；`expiresAt` 可省略，不表示永不过期。退出登录只撤销定制系统会话与派生 MCP，不能吊销官方 API Key；旧 Key 是否失效由官方模型平台和管理员轮换决定。
- `model: null`、模型不可用或 token 失效时，登录和工作区仍可用；插件阻止发送模型请求并显示原因，不自动切换到其他 provider。
- 服务端不得把模型 API Key 以外的无关密钥放进此对象。

### 7.4 用户拥有的 MCP

`mcpServers` 每项：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `id` | string | 是 | `[a-z][a-z0-9-]{0,31}`；同一员工快照内稳定且唯一；插件按这个 id 建立 MCP namespace，同一账号重连后保持不变。 |
| `displayName` | LocalizedText | 否 | 用户可见名称。 |
| `url` | URL | 是 | HTTPS 的 MCP Streamable HTTP 端点。 |
| `token` | string | 是 | 该员工与本次授权家族专用的账号级 token；仅由 Host 使用，不要放进 URL 或日志。 |
| `expiresAt` | date-time | 是 | token 的到期时间。 |

插件会在 OAuth 授权完成后把该账号的每个 `mcpServers` 实例自动挂在当前账号的 DSH 中，不需要员工手工填写 URL/token，也不需要在 DSH 里再次登录 MCP。服务端必须保证以下语义：

- **归属与账号级凭据**：`mcpServers` 中只能出现当前登录用户拥有的 MCP 服务，不是部署级共享服务或其他员工的服务。每个 token 必须绑定该员工及本次授权家族，不能是部署级共享 token、管理员 token 或其他员工的 token。服务端按 token 所属账号裁剪 MCP tools、resources 和数据范围，DSH 不额外扩权。
- **能力范围与权限边界**：通过 MCP Streamable HTTP 协议协商能力。一期使用 DSH 当前支持的 MCP 能力：MCP 工具（tools）以及服务器声明支持时的资源发现与读取（resources）。不限定工具是否只读：只读查询和写入操作均可按服务端授权提供，工具、资源、数据范围与写操作权限由 MCP 服务按该员工权限强制执行，DSH 不额外扩权，也不以只读为条件过滤工具。当前 DSH 不支持 MCP prompt 模板，prompt 模板不列入 v1 验收。
- **同步与撤销**：MCP token 变更、权限变化或能力撤销必须产生新 revision；插件拿到新快照后才停止使用旧 token。退出、切换账号或撤销授权时插件移除该账号的连接及工具/资源入口，服务端必须使旧 token 失效。MCP 暂时失败不影响登录、模型对话和其他能力。
- **隔离与恢复**：MCP 连接属于插件管理的 namespace，不覆盖用户原有 DSH MCP 服务；同一账号用稳定 `id` 保持工具 namespace 稳定。DSH 重启后，只要定制系统登录仍有效，插件恢复当前账号的 MCP 服务。

### 7.5 技能

`skills` 每项：

| 字段 | 类型 | 必填 | 说明 |
|---|---|---:|---|
| `name` | string | 是 | `[a-z0-9]+(-[a-z0-9]+)*`，1–64 字符；当前快照内唯一。 |
| `version` | SemVer | 是 | 例如 `1.2.0`；内容变化必须更新版本。 |
| `description` | LocalizedText | 是 | 技能描述。 |
| `whenToUse` | LocalizedText | 否 | 何时使用的说明。 |
| `content` | string | 是 | UTF-8 Markdown 正文，≤ 262144 字符；通过 DSH 技能扩展点注册，不写用户个人技能目录。 |
| `resources` | array | 否 | 0–50 个相对资源。 |

`resources` 每项为 `{ path, mediaType, content }`：`path` 必须是用 `/` 分隔的相对路径，不能以 `/` 开头，不能包含 `.` 或 `..` 路径段、反斜杠、空段；禁止归档、符号链接或插件目录外的文件；`content` 是 UTF-8 文本，≤ 262144 字符。重复 path 无效。插件只接受校验通过的完整版本，失败保留上次成功版本。

没有技能时返回 `skills: []`；撤销技能就是从新 revision 的数组中移除。不得通过删除用户个人技能文件的方式撤销。

### 7.6 用户提示（可选）

`notices` 每项包含 `code`（大写蛇形，如 `MODEL_DISABLED`）、`severity`（`info` / `warning` / `error`）和 `message`（LocalizedText）。它们用于说明当前快照中的能力为何不可用；插件仍会用自己的本地化兜底文案覆盖缺失/未知 code。不要用 notice 传递 token 或密码。

### 7.7 响应示例

```json
{
  "revision": 42,
  "user": {
    "id": "u_1001",
    "displayName": "王小明",
    "contact": "wang@example.com"
  },
  "model": {
    "provider": "example-system",
    "displayName": {
      "default": "示例应用模型",
      "translations": { "en": "Example model" }
    },
    "protocol": "openai-completions",
    "baseUrl": "https://model.example.com/v1",
    "token": "{model-api-token}",
    "expiresAt": "2027-01-25T00:00:00Z",
    "defaultModel": "system-chat",
    "models": [
      {
        "id": "system-chat",
        "displayName": {
          "default": "示例应用对话",
          "translations": { "en": "Example chat" }
        },
        "badge": {
          "text": { "default": "1214" },
          "tone": "info"
        },
        "contextWindow": 128000,
        "maxTokens": 8192
      }
    ]
  },
  "mcpServers": [
    {
      "id": "system-tools",
      "displayName": {
        "default": "定制系统工具",
        "translations": { "en": "定制系统 tools" }
      },
      "url": "https://mcp.example.com/customizer",
      "token": "{mcp-token}",
      "expiresAt": "2027-01-25T00:00:00Z"
    }
  ],
  "skills": [
    {
      "name": "weekly-report",
      "version": "1.2.0",
      "description": {
        "default": "周报摘要",
        "translations": { "en": "Weekly report summary" }
      },
      "content": "# 周报摘要\n\n按账号可见的数据输出本周进展、风险和下一步计划。",
      "resources": [
        {
          "path": "references/checklist.md",
          "mediaType": "text/markdown",
          "content": "# 周报检查清单\n"
        }
      ]
    }
  ],
  "notices": []
}
```

## 8. 错误、重试与状态处理

### 8.1 统一 API 错误信封

bootstrap、退出登录（sessionRevokeUrl）和 entitlements 使用：

```json
{
  "error": {
    "code": "ACCOUNT_DISABLED",
    "message": "The account is disabled.",
    "retryable": false,
    "requestId": "req_7f1c..."
  }
}
```

| 字段 | 必填 | 说明 |
|---|---:|---|
| `error.code` | 是 | 稳定的机器码（大写蛇形）；插件不向用户显示原始消息，只按状态和 code 选择本地化文案。 |
| `error.message` | 是 | 服务端诊断信息，可为英文；不得含 token 或密码。不要假设它被直接显示。 |
| `error.retryable` | 是 | true 表示同请求稍后可重试；401 等需要刷新/重新授权的错误为 false。 |
| `error.retryAfterSeconds` | 否 | 建议等待秒数；同时可在 HTTP 头 `Retry-After` 返回。 |
| `error.requestId` | 否 | 供日志关联的非敏感标识。 |

### 8.2 机器码与 HTTP 语义

| code | HTTP | retryable | Host 行为 |
|---|---:|---:|---|
| `INVALID_REQUEST` | 400 | false | 报告配置/请求错误并保留上次成功状态；不丢弃有效凭证 |
| `INVALID_TOKEN` / `TOKEN_EXPIRED` | 401 | false | 先尝试刷新一次；刷新失败则提示重新授权 |
| `INSUFFICIENT_SCOPE` | 403 | false | 提示权限配置问题，不把它当临时网络错误重试 |
| `ACCOUNT_DISABLED` / `ACCOUNT_LEFT` | 403 | false | 停止该账号同步并显示可理解原因；清理本地会话 |
| `RATE_LIMITED` | 429 | true | 按 `Retry-After` 退避重试，不丢弃已有效登录状态 |
| `SERVICE_UNAVAILABLE` | 503 | true | 保留最后成功能力，稍后重试 |
| `INTERNAL_ERROR` | 500/502 | true | 保留登录与最后成功能力，退避重试；恢复后重新同步 |

未知 code：按 HTTP 状态和 `retryable` 处理。401 的刷新与重新授权流程见第 6 节。`model: null` 等业务能力缺失不是 HTTP 错误，不应让登录失败。

### 8.3 OAuth 错误

token/revoke 端点使用 RFC 6749 的错误对象：

```json
{ "error": "invalid_grant", "error_description": "code_verifier verification failed" }
```

| error | 典型场景 | Host 行为 |
|---|---|---|
| `invalid_request` | 缺字段、参数重复/冲突 | 报告授权失败；可重新发起尝试 |
| `invalid_client` | client_id 不是已登记公共客户端 | 显示配置错误；不要重试同一密钥 |
| `invalid_grant` | code/verifier 失效、重复使用、refresh 被撤销 | 要求重新授权；不重放旧 code/refresh token |
| `invalid_scope` / `unauthorized_client` | scope 或授权不被允许 | 显示可理解原因并结束本次尝试 |
| `access_denied` | 员工拒绝同意 | 显示已取消，保留重新登录入口 |
| `temporarily_unavailable` | 服务端临时异常 | 退避后重试，不丢失待授权状态（若仍有效） |

`error_description` 只用于诊断，不向用户直接展示原始值；不得包含 token、密码、完整内部堆栈。

## 9. 安全要求（服务端必须落实）

- 生产环境所有端点/素材必须 HTTPS；不得向未授权源发送 token。`serviceUrl` 与白名单校验收插件侧共同约束。
- 公共客户端不得要求或接收 client secret；授权码必须一次性、短生命周期、绑定 `client_id`、`redirect_uri`、`code_challenge`，并且只接受 S256。
- 每个授权码/refresh token 仅属于一个员工与一个授权家族；不同员工、不同浏览器 profile 之间不得混用。员工停用/离职后，服务端必须拒绝刷新和同步。
- access token 仅通过 `Authorization: Bearer` 传输；不得放进 URL、Referer、日志、分析事件或错误响应。包含密钥和员工资料的响应必须 `Cache-Control: no-store`。
- 刷新 token 必须轮换；重用旧 refresh token 应返回 `invalid_grant` 并撤销该授权家族。服务端应对登录/令牌端点限流，429/503 提供 `Retry-After`。
- MCP 服务的工具、资源、数据范围与写操作权限由 MCP 服务端按该用户权限强制执行，不能仅依赖 DSH 插件过滤或隐藏工具。不要求 MCP 只读；若服务提供写入工具，必须有该用户对应的授权并拒绝越权调用。MCP token 必须是账号级凭据，不能是部署共享或管理员 token；会话撤销必须使该凭据失效。
- 用户资料、技能内容和 MCP 工具/资源范围遵循最小权限原则；服务端不返回与当前员工无关的租户数据。
- 素材（Logo/favicon）由 Host 在限制大小、格式、来源和超时后拉取；不得跟随未授权重定向。`token` 等密钥不得出现在 bootstrap 或任何 GET URL 中。
- 日志脱敏：`access_token`、`refresh_token`、`model.token`、`mcpServers[].token`、密码、完整 `code`、`code_verifier` 不得出现在服务端日志与追踪中。

## 10. 版本兼容与变更策略

- 接口地址由配置给出，URL 路径不是版本标识；版本以 bootstrap 的 `contractVersion: "1.0"` 为准。插件接受同一主版本（1.x）的次版本，拒绝不兼容的主版本并提示升级，不部分应用。
- 同一主版本内只能新增可选字段、可选响应头或新的错误/notice 码；不得改变现有字段的含义、类型、必填性、空值语义或状态码语义。插件忽略未知可选字段、未知 notice code，并对未知 protocol 等不可用能力显示明确不支持状态。
- 删除字段、改名、改变 `model: null` / `skills: []` 的语义、改变 OAuth 回调/PKCE 要求、改变 token/刷新行为，都必须发布新主版本（新的 `contractVersion` 主版本）；不能靠改路径规避兼容要求。
- 服务端可以按 `contractVersion` 协商，但不得静默改写已知字段。新增必填字段只能发生在新主版本。
- 变更记录写入本文末尾；正式联调前可对空缺补字段，但必须同步更新 [OpenAPI 文件](server-api-openapi.yaml) 和需求文档。

## 11. 服务端实现验收清单

- [ ] 直接对插件配置的 `serviceUrl` 发 `GET`，无鉴权可读，返回 5.1 的所有必填字段，body ≤ 64 KiB。
- [ ] bootstrap 的 `auth.*Url` 与 `api.entitlementsUrl` 可返回绝对地址或根相对地址；根相对地址按 `serviceUrl` 原点解析后满足同源/可信白名单约束，`//host/...` 被拒绝。
- [ ] bootstrap 的 `locales.default` 在 `supported` 中；所有用户可见文本字段使用 `LocalizedText`，缺翻译可回退 `default`。
- [ ] `ui.accountEntry` 缺省为 `dsh`，只允许 `custom` / `dsh`，同时决定左下角与 Settings 的账号显示二选一；`custom` 下未登录时隐藏插件设置项，`dsh` 下不隐藏官方账号页；废弃的 `ui.showDshAccountSettings` 被接受并忽略；不改变 DSH 账号凭证、登录状态、余额或模型路由。
- [ ] `branding.name`、`branding.pageTitle`、`branding.logo`、`branding.favicon` 来自当前系统实际品牌配置（如 `APP_NAME` / `APP_LOGO`），不写死演示品牌或业务类别名称；品牌配置变化时递增 `revision`；`loginCopy` 省略时使用插件内置应用名文案。
- [ ] Logo/favicon 有浅/深色变体或单图可共用，URL 同源/白名单可访问；格式与大小满足 3.3。
- [ ] OAuth 公共客户端使用授权码 + PKCE S256，无 client secret；code 一次性、≤120 秒，校验精确 `redirect_uri`。
- [ ] 只接受回环来源且与授权请求/client 登记精确匹配的 `redirect_uri`；不硬编码文档示例回调路径，也不允许任意 `redirect_uri`。
- [ ] token 响应包含 `access_token`、`token_type=Bearer`、`expires_in`、`refresh_token`、`refresh_expires_in`，并带 `Cache-Control: no-store`。
- [ ] 刷新会轮换 refresh token；旧 refresh 重用返回 `invalid_grant`；`auth.sessionRevokeUrl` 作为退出登录接口能立即使本次授权家族的 access/refresh 与派生 MCP 凭据失效（不吊销部署级官方模型 API Key）；单 token 撤销端点不能替代它。
- [ ] entitlements 返回完整快照；`model: null`、`mcpServers: []`、`skills: []` 语义正确；任何变化递增 `revision`。
- [ ] 模型、MCP、技能和资料字段符合第 7 节；`mcpServers` 仅包含当前用户拥有的 MCP 服务，支持账号级工具/资源权限且不限定只读；若提供写入工具，须按该用户权限授权并拒绝越权调用；授权后无需二次 MCP 登录；技能资源路径通过 7.5 的校验。
- [ ] 401/403/429/503 使用第 8 节的状态与错误信封；429/503 返回 `Retry-After`。
- [ ] 日志与错误消息无 token/密码；授权页与 API 的本地化行为符合第 4 节。
- [ ] 服务端只下发官方模型 API Key 与模型配置（Base URL、模型清单、默认模型等），未要求或实现模型调用网关、虚拟 Key 管理或模型请求代理；模型请求由 DSH 直连官方 `baseUrl`。
- [ ] 全局模型配置复用现有系统配置管理（如 `configs` 表），每个后台用户的官方 API Key 在后台用户编辑页维护而不是在配置表按用户建项；API Key 以可逆应用层加密存储、不存明文列、仅展示末 4 位脱敏状态，完整 Key/密文不进入响应或日志，bootstrap 不含 Key，退出/撤销不吊销官方 Key；模型权限与配置编辑权限分离，缺失任一条件时返回 `model: null` + notice；`models[].badge` 若提供则符合 text/tone 约束。
- [ ] 技能支持多版本、资源和启用/停用；授权范围支持全部员工、多个角色（可多选）和指定员工；内容或资源变化必须升级版本并递增 revision；技能资源通过 7.5 校验。

## 12. 变更记录

| 日期 | 契约版本 | 变更 |
|---|---|---|
| 2026-12-25 | 1.0 | 初版实施基线；覆盖 bootstrap、OAuth PKCE 公共客户端、entitlements 同步、撤销、多语言 `LocalizedText`、错误信封、限制和实现验收清单；对齐需求文档 v1（2026-12-25 第三轮） |
| 2026-12-25 | 1.0 | 补充账号绑定的只读 MCP 语义：OAuth 授权后由同一账号自动启用 MCP，账号级凭据、只读 tools/resources、同步/撤销隔离与验收清单；对齐需求文档 4.8、A18–A19 |
| 2026-12-28 | 1.0 | 澄清退出登录接口：`auth.sessionRevokeUrl`（会话撤销），补充调用顺序、失败仍本地清理以及单 token 撤销不能替代退出登录的说明 |
| 2026-12-28 | 1.0 | 一致性修订：澄清 OAuth 回调中授权码由 Host 立即消费并重定向清理、v1 模型协议限定为 `openai-completions`、URL 信任范围覆盖 OAuth/同步/模型/MCP 端点；对齐 DSH 0.4.0-rc.1 复核与需求第七轮 |
| 2026-12-28 | 1.0 | 账号界面配置：以 `ui.accountEntry`（custom / dsh）和 `ui.showDshAccountSettings` 取代 `ui.hideBuiltinLogin`；增加 5.4 说明服务端返回语义，强调不改变 DSH 账号逻辑 |
| 2026-12-28 | 1.0 | 适用范围说明：本契约仅用于服务端配置模式（`serviceUrl` 非空）；手动配置模式不调用 bootstrap，但手动填写的 OAuth/同步端点仍遵循相同的登录、同步和退出登录语义。契约字段结构不变 |
| 2026-12-29 | 1.0 | MCP 能力归属更正（v1 实施基线，MCP 同步尚未实现）：`mcpServers` 为当前授权用户拥有的 MCP 服务，不再限定只读；移除必填的 `readOnly` 字段与写操作禁令，工具、资源、数据和写权限由 MCP 服务按该用户权限强制执行；对齐需求文档第十三轮 |
| 2026-12-29 | 1.0 | 明确 RFC 7009 撤销语义（MCP 同步尚未实现，v1.0 尚未被消费端依赖）：撤销 refresh token 使该授权家族整体失效且不可恢复，撤销 access token 仅使该 token 失效；与 OpenAPI、定制系统服务端决定及主流实践（RFC 7009 §2.1、RFC 9700 §4.14.2）一致 |
| 2026-12-30 | 1.0 | 账号界面统一由 `ui.accountEntry` 单独决定：`custom` 同时接管左下角与 Settings 账号显示（隐藏官方「账号与余额」，插件「账号」项仅登录后显示），`dsh` 保留 DSH 原生账号界面；`ui.showDshAccountSettings` 标记废弃、兼容接受并忽略 |
| 2026-12-30 | 1.0 | 模型方案纠正：定制系统只维护并下发官方模型 API Key 与配置（官方 Base URL、模型清单、默认模型等），不要求实现模型网关/虚拟 Key/模型请求代理；`model.baseUrl` 可为跨源官方 HTTPS 接口（本地回环 HTTP 测试例外），不要求 `trustedOrigins`；退出登录与 RFC 7009 撤销只处理定制系统 access/refresh 与派生 MCP，不吊销官方模型 API Key |
| 2026-12-30 | 1.0 | URL 适配扩展：bootstrap 的 `auth.*Url` 与 `api.entitlementsUrl` 支持绝对 HTTPS URL，或按 `serviceUrl` 原点解析的根相对 URL（`/` 开头）；解析后仍须满足同源/可信白名单，`//host/...` 拒绝；手动模式端点仍须绝对 URL，entitlements 中 `mcpServers[].url` 与 `model.baseUrl` 不变 |
| 2026-12-30 | 1.0 | 品牌与模型配置补充：`branding.name`/`pageTitle`/`logo`/`favicon` 必须跟随当前系统实际品牌配置，不得写死演示品牌或业务类别名称；全局模型配置复用现有配置管理，后台用户 API Key 需可逆加密存储、仅末 4 位脱敏展示、不回显/不写日志；新增可选 `models[].badge` 展示字段，补充后台用户编辑页 API Key 管理、模型权限分离及技能多角色授权说明（无既有字段破坏性变更） |
