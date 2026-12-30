# 建议：为 Desktop 插件增加运行时应用外观扩展点（桌面图标/显示名）

> 已发布于官方仓库 Ideas 分类：<https://github.com/deepseek-ai/deepseek-harness/discussions/17065>

## 背景

`dsh-customizer` 等企业部署插件需要把品牌 Logo 应用为 DSH Desktop 的本机应用图标。目前 Electron 主进程把 Dock、任务栏、托盘和关于面板图标写死为打包资源，Host 插件运行在 `desktop-host` 子进程中，没有公开的 Host Service 或 IPC 可以修改这些原生外观；插件只能走修改安装包/破坏签名/重启兼容模式（不稳定，且会被更新覆盖）。

## 已有实现

已基于 `deepseek-ai/deepseek-harness` 当前 `master` 实现并推送到 fork：

- 分支：`laraveladmin-cn/deepseek-harness:feat/desktop-appearance-service`
- 提交：`0f5df05 feat(desktop): expose runtime app appearance to plugins`
- 补丁文件：`docs/upstream-desktop-appearance.patch`（在本仓库 `docs/` 下，可 `git am` 到上游）
- 比较页：<https://github.com/deepseek-ai/deepseek-harness/compare/master...laraveladmin-cn:feat/desktop-appearance-service?expand=1>

改动内容：

- Desktop Host 新增公开服务 `ctx.desktopAppearance`（`apps/desktop-host/src/desktop-appearance.ts`），插件可注册同步 provider，返回 PNG 图标字节（≤1 MiB）与可选 About 显示名；provider 按后注册优先（LIFO）合并、支持字段回退、释放还原、非法输入/抛错隔离。
- Desktop Host 通过现有父子进程 IPC 新增 `desktop-appearance` 事件；`host-process.ts` 对 base64 PNG 与名称长度做严格校验；`main.ts` 再次校验 PNG/尺寸（≤2048px），写入受管 `userData/appearance/app-icon.png`，更新 macOS Dock、Windows/Linux 窗口与任务栏图标、托盘、关于面板，并在 provider 释放/Host 退出时恢复打包默认；新建窗口和新托盘也继承当前外观。
- `tray.ts` 增加 `setImage`；新增 `desktop-appearance.spec.ts`，3 个 Vitest 用例实测通过，修改文件通过 `node --check` 与真实 Cordis 服务烟雾测试。

## 为什么需要上游正式支持

兼容模式通过修改已安装应用/用户启动器条目实现，必须处理签名、回滚、更新覆盖、重启等高风险问题。若 DSH Desktop 提供上述公开扩展点：

1. 插件只调用公开服务，不修改任何安装包/启动器/签名；
2. 图标切换运行时生效、无需重启，DSH 更新后自动保持；
3. macOS/Windows/Linux 行为由 Electron 主进程统一实现；
4. 可与现有 Web 标题/favicon 品牌机制并存。

## 待确认/下一步

仓库已关闭 Pull Requests 与 Issues，因此在这里提交说明与补丁，请维护者评估并告知合适的接收补丁方式（或直接应用 `docs/upstream-desktop-appearance.patch`）。Main/Electron 真实启动与 Dock/任务栏/托盘/关于面板显示尚未在上游真实 Desktop 环境做端到端验证，需要上游 CI/真实设备验收。
