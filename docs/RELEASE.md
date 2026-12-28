# 发布与插件市场上架说明

本文件是发布操作手册。0.1.0 已发布到 npm 与 GitHub；当前仓库为 0.1.1 发布准备：默认公开文档与插件市场图标改用 `fastly.jsdelivr.net`，并同步 `market/index.json`。尚未把索引提交到第三方插件列表。

## 1. 发布前确认

- 公开包名：`@laraveladmin/dsh-customizer`（建议值；需要确认该 npm scope 归发布者所有）。`dsh-customizer` 这个无 scope 名称已被其他 npm 包占用，不能直接发布。
- 公开仓库：`https://github.com/laraveladmin-cn/dsh-customizer`（已创建）。
- 如需改用其它仓库/文档域名，只需改 `package.json` 的 `name`、`repository`、`homepage`、`author`、`publishConfig` 和引用这些地址的 README/支持入口/市场文件，不要分散写死。
- 确认赞助二维码 URL 和 QQ 群信息可公开使用；当前沿用参考插件的 `laraveladmin.cn` 二维码地址。
- npm 登录凭据由发布者在本机配置；不要把 token 写入仓库、日志或会话。

## 2. 构建与检查

```bash
pnpm install
pnpm run verify
pnpm run index
npm pack --dry-run
```

检查打包输出包含：

- `src/host`、`src/shared`、`lib/client.js`、`lib/SERVER_AGENT_GUIDE.md`
- 19 个 `locale/*.json` 与对应 `docs/DETAIL*.md`
- `docs/server-api-contract.md`、`docs/server-api-openapi.yaml`
- `market/index.json`、`screenshots.json`、`docs/images/market/*.webp`、`README.md`、`LICENSE`

`lib/SERVER_AGENT_GUIDE.md` 由 `pnpm run build` 生成，包含当前版本的公开 URL；不要手工修改生成文件。

## 3. 首次公开仓库与发布 npm

1. 确认并推送 `https://github.com/laraveladmin-cn/dsh-customizer` 的 `main` 与标签 `v0.1.1`。
2. 确认 npm 登录（`npm whoami`）。首次发布 scoped 公共包：

```bash
npm publish --access public
```

3. 等待 npm 与 jsDelivr 同步后，验证公开文档：

```bash
pnpm run docs:check
```

该命令检查三个 JSON/Markdown 资源的 HTTP 可达性，并确认指南正文包含当前版本的契约和 OpenAPI 链接。若 jsDelivr 缓存未刷新，可访问 `https://purge.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/` 后重试。

4. 检查公开地址可直接读取：

- `https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`
- `https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/docs/server-api-contract.md`
- `https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/docs/server-api-openapi.yaml`

## 4. 插件市场索引

`pnpm run index` 会读取 19 份 locale 元数据，生成格式 1 的 `market/index.json`。发布后，其他人可在 DSH 的插件市场“添加索引源”中填写：

```text
https://raw.githubusercontent.com/laraveladmin-cn/dsh-customizer/main/market/index.json
```

或 jsDelivr：

```text
https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/market/index.json
```

索引中的标题、描述和标签用于搜索 `DSH Customizer`、`dsh-customizer`、CRM、branding、i18n 等关键词。提交索引后确认 19 种语言标题/描述可见，图标可加载；页面中的 `meta.detail` 指向对应语言详情文档。

发布索引后可用 DSH 的 `@deepseek-ai/dsh-plugin-market-index` 的 `parseMarketIndex` 对 `market/index.json` 做格式校验，并在 DSH Discover 中实际搜索安装。

## 5. 发布后真实验收

- 在干净 profile 用 `plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer` 从 npm 安装，确认 bundle 出现在插件页且标题/描述/图标/详情正确。
- 打开 Plugins → DSH Customizer → Settings，检查页签选中态和动效、19 语言、亮/暗主题、公开文档地址的复制与打开、支持项目入口。
- 验证公开文档 URL 在不带本机登录态的网络环境可读（可用另一台机器或 curl 检查），契约与 OpenAPI URL 返回 200 且版本一致。
- 在配置页执行 bootstrap 预览/应用与手动保存的最小回归；测试后恢复原配置并清理临时文件。
- 把 `docs/readme/*` 与 `market/awesome-dsh-plugin-entry.yml` 提交到公开仓库；可向 DSH 插件市场/awesome 列表提交索引条目。
