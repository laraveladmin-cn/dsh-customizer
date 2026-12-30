# 发布与插件市场上架说明

本文件是发布操作手册。0.1.0、0.1.1、0.1.2 与 0.2.0–0.2.3 已发布到 npm 与 GitHub；从 0.1.2 起使用 GitHub Actions Trusted Publishing 自动发布。`dshmarket` 目录条目已提交 awesome-dsh-plugin（PR #27656），等待上游审核合并。

## 1. 发布前确认

- 公开包名：`@laraveladmin/dsh-customizer`（建议值；需要确认该 npm scope 归发布者所有）。`dsh-customizer` 这个无 scope 名称已被其他 npm 包占用，不能直接发布。
- 公开仓库：`https://github.com/laraveladmin-cn/dsh-customizer`（已创建）。
- 如需改用其它仓库/文档域名，只需改 `package.json` 的 `name`、`repository`、`homepage`、`author`、`publishConfig` 和引用这些地址的 README/支持入口/市场文件，不要分散写死。
- 确认赞助二维码 URL 和 QQ 群信息可公开使用；当前沿用参考插件的 `laraveladmin.cn` 二维码地址。
- 自动发布使用 npm Trusted Publishing（OIDC），不需要在本机保存 npm token；手动发布凭据只保留在发布者本机，不要写入仓库、日志或会话。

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

## 3. 自动发布（推荐）

推送 `v*` 标签会触发 [`.github/workflows/release.yml`](../.github/workflows/release.yml)：从 `CHANGELOG.md` 对应版本小节生成 GitHub Release，并在通过 `pnpm run verify` 后发布到 npm。npm 使用 Trusted Publishing（OIDC），无需本机登录、浏览器授权或 OTP。

一次性配置：npmjs.com → 包 `@laraveladmin/dsh-customizer` → **Settings → Trusted Publisher → GitHub Actions**：

| 字段 | 值 |
| --- | --- |
| Organization or user | `laraveladmin-cn` |
| Repository | `dsh-customizer` |
| Workflow filename | `release.yml` |
| Environment name | 留空 |

允许 `npm publish` 并完成 2FA 确认。流水线优先使用 OIDC；只有在 OIDC 不可用时才回退到仓库 secret `NPM_TOKEN`（Automation / bypass 2FA granular token）。

日常发布步骤：

1. 更新 `package.json` 版本、`CHANGELOG.md` 对应小节，并运行 `pnpm run index -- --timestamp <unix秒>` 更新市场索引时间。
2. 运行 `pnpm run verify`，提交并推送 `main`。
3. 创建并推送标签：`git tag -a vX.Y.Z -m "DSH Customizer X.Y.Z"`、`git push origin vX.Y.Z`。
4. 等 Actions 完成后运行 `pnpm run docs:check` 并验证 npm 版本。

## 4. 手动发布（备用）

1. 确认并推送 `https://github.com/laraveladmin-cn/dsh-customizer` 的 `main` 与对应版本标签。
2. 确认 npm 官方 registry 登录有效（`npm whoami --registry=https://registry.npmjs.org/`）；首次发布 scoped 公共包或登录失效时执行：

```bash
npm login --auth-type=web --registry=https://registry.npmjs.org/
npm publish --access public --registry=https://registry.npmjs.org/
```

3. 等待 npm 与 jsDelivr 同步后，验证公开文档：

```bash
pnpm run docs:check
```

该命令检查三个 JSON/Markdown 资源的 HTTP 可达性，并确认指南正文包含当前版本的契约和 OpenAPI 链接。若 jsDelivr 缓存未刷新，可访问 `https://purge.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.4/` 后重试。

4. 检查公开地址可直接读取：

- `https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.4/lib/SERVER_AGENT_GUIDE.md`
- `https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.4/docs/server-api-contract.md`
- `https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.4/docs/server-api-openapi.yaml`

## 5. 插件市场索引

`pnpm run index` 会读取 19 份 locale 元数据，生成格式 1 的 `market/index.json`。发布后，其他人可在 DSH 的插件市场“添加索引源”中填写：

```text
https://raw.githubusercontent.com/laraveladmin-cn/dsh-customizer/main/market/index.json
```

或 jsDelivr：

```text
https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.4/market/index.json
```

索引中的标题、描述和标签用于搜索 `DSH Customizer`、`dsh-customizer`、定制系统、branding、i18n 等关键词。提交索引后确认 19 种语言标题/描述可见，图标可加载；页面中的 `meta.detail` 指向对应语言详情文档。

DSH 自带的“发现”支持通过“添加索引源”直接填上面的 URL。已安装的 `dshmarket` 只读取 awesome-dsh-plugin 合并后的目录，不能添加自定义索引源；提交时向 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 添加 `data/plugins/laraveladmin-cn__dsh-customizer.yml`（内容见 `market/awesome-dsh-plugin-entry.yml`）。上游要求仓库创建满 1 天，并由上游自动检查与维护者合并；`dshmarket` 会随后自动同步。

发布索引后可用 DSH 的 `@deepseek-ai/dsh-plugin-market-index` 的 `parseMarketIndex` 对 `market/index.json` 做格式校验，并在 DSH Discover 中实际搜索安装。

## 6. 发布后真实验收

- 在干净 profile 用 `plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer` 从 npm 安装，确认 bundle 出现在插件页且标题/描述/图标/详情正确。
- 打开 Plugins → DSH Customizer → Settings，检查页签选中态和动效、19 语言、亮/暗主题、公开文档地址的复制与打开、支持项目入口。
- 验证公开文档 URL 在不带本机登录态的网络环境可读（可用另一台机器或 curl 检查），契约与 OpenAPI URL 返回 200 且版本一致。
- 在配置页执行 bootstrap 预览/应用与手动保存的最小回归；测试后恢复原配置并清理临时文件。
- 确认 `docs/readme/*` 与 `market/awesome-dsh-plugin-entry.yml` 在公开仓库中；awesome-dsh-plugin 条目 PR #27656 已提交，待上游检查通过后合并。
