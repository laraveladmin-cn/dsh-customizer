# 上游建议：DSH Desktop 运行时应用外观扩展点（应用图标/品牌）

> 状态：已实现为上游分支并推送到 fork；**无法创建 PR，因为 `deepseek-ai/deepseek-harness` 已关闭 Pull Requests 功能**（GitHub 比较页提示 “An owner of this repository has disabled the ability to open pull requests.”，仓库 API `has_pull_requests: false`、`has_issues: false`、`has_discussions: true`）。已按用户确认改为在官方仓库发布 Discussions 提案：**Discussion #17065**（<https://github.com/deepseek-ai/deepseek-harness/discussions/17065>，Ideas 分类）。已导出可直接 `git am` 的补丁文件 [upstream-desktop-appearance.patch](upstream-desktop-appearance.patch)，并保留 Discussions 发帖草稿 [upstream-desktop-appearance-discussion.md](upstream-desktop-appearance-discussion.md)。对应上游仓库 `deepseek-ai/deepseek-harness`（`master` 当前为 0.4.1-alpha.1 开发线；0.4.0-rc.2 的行为以安装包源码为准）。

- 上游分支：`laraveladmin-cn/deepseek-harness:feat/desktop-appearance-service`
- 提交：`0f5df05 feat(desktop): expose runtime app appearance to plugins`
- 分支比较（页面已没有创建 PR 入口）：<https://github.com/deepseek-ai/deepseek-harness/compare/master...laraveladmin-cn:feat/desktop-appearance-service?expand=1>
- 可直接应用补丁：`git am docs/upstream-desktop-appearance.patch`

## 问题

DSH Desktop 的应用图标、托盘图标与关于面板图标在 Electron 主进程写死为打包资源：

- `apps/desktop/src/main.ts` 中 `app.setAboutPanelOptions({ iconPath: join(process.resourcesPath, 'icon.png') })`；
- 托盘使用 `process.resourcesPath/tray.ico`（Linux 为 `icon.png`）；
- Linux 窗口使用 `join(process.resourcesPath, 'icon.png')`（macOS Dock 图标来自 app bundle `Contents/Resources/icon.icns`，由系统固定加载）。

Host 插件运行在 `apps/desktop-host` 启动的 Node 子进程（HTTP 服务进程）中，不在 Electron 主进程，也没有公开的 Host Service 或 legacy IPC 可以修改窗口/托盘/Dock/任务栏图标。使用 `dsh-customizer` 的企业部署因此只能二选一：在插件设置页改网页 favicon/页面品牌，或走非正式的修改安装包兼容模式（破坏签名、更新覆盖、要求重启）。

## 建议方案：主进程托管的 `desktopAppearance` 扩展点

目标：任何遵循公开接口的插件都可以声明当前桌面外观（至少应用图标；可选应用显示名），由 Desktop 主进程统一应用到原生窗口、托盘、Dock/任务栏和关于面板；插件卸载/停用/配置移除时自动恢复官方外观。**不需要修改安装包、不需要重签、不需要重启，且跨 macOS/Windows/Linux 一致。**

### 1. Host 侧公开服务

在 Desktop Host composition 中注册一个公开 Host Service（名字示例：`desktopAppearance`；是否归入 `@deepseek-ai/dsh-host-desktop` 或独立包由上游决定）：

```ts
export interface DesktopAppearancePatch {
  /** PNG/JPEG/WebP 字节；建议正方形 1024px，最大 1 MiB。null 表示恢复默认。 */
  readonly icon?: Uint8Array | null
  /** 可选显示名，用于关于面板/窗口标题的兜底；不修改 Web 文档标题。 */
  readonly displayName?: string | null
}

export interface DesktopAppearanceService {
  /** 注册外观提供者；返回值释放函数。多个提供者按 Cordis 作用域/优先级合并。 */
  registerProvider(provider: () => DesktopAppearancePatch | undefined): () => void
  /** 当前是否由 Desktop 主进程承载（Web composition 不提供此服务）。 */
  readonly available: true
}
```

插件通过公开文档和类型声明使用；未注入该服务的 composition（纯 Web/CLI）保持现有行为，不报错。非 Desktop 环境没有此服务，插件可选注入。

### 2. Desktop Host → 主进程 协议

在 `apps/desktop-host` 增加一种受校验的父进程 IPC 事件（`host-protocol.ts` 增加协议版本，例如 v6）：

```ts
{ type: 'desktop-appearance', patch: { iconPngBase64?: string | null, displayName?: string | null } }
```

- `apps/desktop/src/host-process.ts` 的 `isDesktopHostEvent` 增加严格 schema 校验（大小上限、base64/图片魔数/尺寸，拒绝路径、任意代码）。
- 主进程 `main.ts` 保存启动时官方默认图标（`nativeImage` / 各平台原始资源），收到 patch 后：
  - 校验并解码为 `nativeImage`；
  - macOS：`app.dock?.setIcon(image)`；`app.setAboutPanelOptions({ iconPath? })` 若不支持 NativeImage，则保存临时受管文件或仅保留 Dock 图标；托盘（如有）更新；
  - Windows：`BrowserWindow.getAllWindows().forEach(w => w.setIcon(image))`，托盘 `tray.setImage(image)`，关于面板图标更新；必要时刷新任务栏窗口图标；
  - Linux：窗口 `window.setIcon(image)`、托盘 `tray.setImage(image)`；是否更新用户 `.desktop` 由 DSH 自身决定，插件不直接写用户文件；
  - 发出 `desktop-appearance` 状态给 renderer/preload（可选，供设置页展示生效状态）。
- patch 为 `undefined/null` 或提供者释放时恢复主进程启动时保存的官方默认图标。
- 应用退出、插件卸载、Host 重启时由主进程清理临时文件/恢复默认；图标数据只走本机父子 IPC，不写日志、不暴露到 URL。

### 3. 校验与回退

- 主进程只接受受支持图片格式（PNG/JPEG/WebP，建议同时限制 1 MiB 与最大 2048px）；解码失败时保留上一个有效外观并记录稳定诊断码，不崩溃。
- 多插件同时提供外观时按 Cordis 作用域/优先级取一个确定 owner（与品牌 slot occupant 规则一致），避免拼凑不同插件图标。
- 不修改 `app.asar`、app bundle、Windows exe 或 Linux AppImage；不依赖管理员权限，不受自动更新影响。
- 该服务只能修改应用外观（图标/显示名），不能修改窗口内容、菜单权限、账号、凭据或执行命令。

### 4. 验收用例

1. 未安装任何插件：Dock/任务栏、托盘、关于面板均为官方默认图标。
2. 启用 `dsh-customizer` 并设置有效 Logo：设置页不重启即可更新 Dock（macOS）、任务栏/窗口（Windows/Linux 窗口管理器）、托盘、关于面板；卸载、停用或移除配置后恢复官方图标。
3. 无效图片/超大文件：返回稳定校验错误并保留上一个有效图标；主进程不崩溃。
4. 同时启用两个外观插件：按确定优先级只显示一个 owner 的图标，释放 owner 后回退到下一个或默认。
5. DSH 自动更新：品牌配置仍在，更新后仍由扩展点在运行时应用，不依赖安装包资源。
6. 纯 Web composition（无 `desktopAppearance`）：插件不注入错误，保持现有 Web favicon/title 行为。

### 5. `dsh-customizer` 迁移

- 保留现有 Web `branding.pageTitle` / `branding.favicon` 文档元数据兼容实现。
- `dsh-customizer` 可在 `apply()` 时探测 `ctx.get('desktopAppearance')`；存在时注册 provider，把当前生效配置中的 Logo（建议新增可选的专用应用图标槽位，或沿用正方形 Logo）及显示名交给官方服务；不存在时继续当前的 Desktop 图标兼容模式。
- 官方服务可用时，设置页隐藏“兼容模式”提示与重启/恢复/更新覆盖警告，仅保留“应用到桌面图标”开关；卸载时释放 provider 即可自动还原。

## 相关上游文件（供实现 PR 参考）

- `apps/desktop/src/main.ts`：窗口/托盘/关于面板设置图标的位置。
- `apps/desktop/src/host-process.ts`：Desktop Host 生命周期、IPC schema、父进程消息分发。
- `apps/desktop/src/ipc.ts`：Desktop IPC 通道与类型声明。
- `apps/desktop-host/src/index.ts`：Desktop Host Cordis composition 入口，可在此注册 Host Service。
- `packages/` 中新增/复用 Host Service 定义与 `dsh-doc` 公开文档说明。

## 交付说明

### 上游分支实际实现

- `apps/desktop-host/src/desktop-appearance.ts`：`installDesktopAppearance(ctx, publish)` 提供 `ctx.desktopAppearance`，按后注册优先（LIFO）合并 provider 的 `iconPng` / `displayName`，校验 PNG 魔数与 1 MiB 上限，生成 `desktop-appearance` 父进程消息，释放 provider 或卸载时清空；`apps/desktop-host/src/index.ts` 在 Host 就绪后安装该服务；`types.ts` 导出类型。
- `apps/desktop/src/host-process.ts`：新增 `desktop-appearance` 事件 schema 校验（base64 PNG/名称长度）和 `onDesktopAppearance` 回调；`apps/desktop/src/main.ts` 在 Main 再次解码并校验 PNG/尺寸（≤2048px），写入受管 `userData/appearance/app-icon.png`，更新 macOS Dock、Windows/Linux 窗口/任务栏图标、托盘和关于面板，并在 provider 释放/Host 退出后恢复打包默认；新窗口与新托盘也读取当前外观。`apps/desktop/src/tray.ts` 增加 `setImage`。
- `apps/desktop-host/tests/desktop-appearance.spec.ts`：3 个 Vitest 用例覆盖发布/释放清空、LIFO 字段合并、非法 provider/抛错隔离；本机以最小 Vitest 配置（源码 alias）实际运行 **3/3 通过**。
- 另对修改的 `.ts` 文件执行 `node --check` 语法检查通过；`apps/desktop-host/src/desktop-appearance.ts` 用真实 Cordis 源码做了 Node 冒烟测试（provider 注册/释放/清空/非法输入隔离）。
- **尚未验证**：Main/Electron 侧的真实 Electron 进程启动、Dock/任务栏/托盘/关于面板显示、真实 DSH 插件加载与 `ctx.inject(['desktopAppearance'])` 晚注入激活；上游完整 monorepo 构建/typecheck 与全部测试尚未在当前稀疏工作区运行。提交 PR 后需由上游 CI/维护者在真实 DSH Desktop 中验证这些路径。

分支已推送并确认显示 9 个文件改动、可合并（Able to merge），但上游仓库设置关闭了 Pull Requests，任何用户都无法在该仓库创建 PR；Issues 也关闭，仅 Discussions 开放。下一步只能通过 Discussions/维护者指定渠道发送补丁和 RFC（草稿已准备，发布到公开讨论区前需用户确认）。

2026-12-30 已获用户确认并通过 GitHub 页面发布：<https://github.com/deepseek-ai/deepseek-harness/discussions/17065>。
