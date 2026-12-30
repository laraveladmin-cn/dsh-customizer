# 桌面应用图标兼容模式

> 状态：兼容实现。DSH 0.4.0-rc.2 没有公开的运行时应用图标扩展点，DSH 提供正式接口后应迁移。上游需求草案见 [upstream-desktop-app-icon-rfc.md](upstream-desktop-app-icon-rfc.md)。
>
> 风险提示：macOS 机制已在临时应用副本上验证；**Windows/Linux 兼容模式尚未在真实 Windows/Linux 机器上做端到端验证**，生产部署前请先在测试机确认，并保留恢复手段。若要求零安装包修改，请使用上游正式扩展点或等待官方支持。

## 功能

设置页的「桌面应用图标」区域允许部署管理员把当前生效配置中的品牌 Logo 应用为 DSH Desktop 的本机应用图标。默认是 macOS、Windows、Linux AppImage 均可触发的显式操作：

- 只有用户点击「应用为桌面图标」才会启动；不会在保存配置或安装插件时自动执行。
- 点击后不会立刻修改正在运行的应用，而是写入待处理状态并启动一个分离的 helper 进程；helper 等待 DSH Desktop 主进程完全退出后，再替换图标文件。
- 下次打开 DSH Desktop 时看到新图标；DSH 更新后可能恢复默认图标，需要重新应用。
- 「取消待执行更改」会终止尚未执行的 helper 并清理待处理状态；「恢复默认图标」在退出 DSH 后还原原始图标与原始签名/文件。
- 界面跟随 DSH 19 种语言与明暗主题；状态与错误只返回稳定错误码。

## 各平台行为

| 平台 | 触发条件 | 退出后修改的内容 | 备份与恢复 | 限制 |
|---|---|---|---|---|
| macOS（Apple 芯片与 Intel） | 从 `DSH Desktop.app` 内的 Electron 主进程启动插件 Host，应用 bundle id 为 `com.deepseek.dsh` | 仅替换 `Contents/Resources/icon.icns`（Dock/应用图标）与 `Contents/Resources/icon.png`（关于面板），然后用 `codesign --force --sign - <app>` 仅重签外层 bundle（不递归改嵌套签名） | 备份原图标、主可执行文件与外层 `_CodeSignature`；恢复时原样拷回，可恢复原始 Developer ID 签名 | 会临时把官方签名改为 ad-hoc，失去官方签名/公证状态；DSH 自动更新可能失败或覆盖；需要完全退出并重启；要求当前用户对应用可写；**不修改应用显示名/应用包文件名/`Info.plist`**，Dock、启动台与访达中的名称保持官方（`app.asar` 内硬编码文案同样不变） |
| Windows x64 | `process.execPath` 是官方安装的 `.exe`，同目录 `resources/app-update.yml` 含 `download.deepseek.com/dsh-desk`，且存在 `resources/app.asar`、`icon.png` | 用纯 JavaScript PE 资源补丁就地改写 exe 的 `RT_ICON` / `RT_GROUP_ICON`：新图标数据复用原 `.rsrc` 中的旧图标数据区，保持文件节表、节 RVA 与大小不变（只移除证书 overlay），并替换 `resources/icon.png`（关于面板）与 `resources/tray.ico`（托盘） | 完整备份原 exe、`icon.png`、`tray.ico`；恢复时原样拷回，可恢复原 Authenticode 签名 | 补丁副本移除 Authenticode 证书表，签名失效；DSH 更新可能失败或覆盖；需要完全退出并重启；仅接受 PNG 品牌标志（8 位、非隔行 PNG） |
| Linux x64 AppImage | 以 AppImage 方式启动（存在 `APPIMAGE` 环境变量），且 DSH 已写入用户级启动器条目 | 写入 `$XDG_DATA_HOME/pixmaps/deepseek-harness.png`，并改写 `$XDG_DATA_HOME/applications/deepseek-harness.desktop`：替换 `Icon=`、移除 DSH 的 `X-DeepSeek-Harness-Managed=true` 标记并加入 `X-DeepSeek-Harness-Customized=true`。DSH 下次启动时发现条目不再是它管理的，会保留条目；启动符号链接仍由 DSH 更新 | 备份原启动器条目与原始 pixmap；恢复时拷回并删除自定义标记，DSH 下次启动重新接管 | 只改当前用户启动器/图标，不改 AppImage 文件本身，因此窗口/任务栏图标取决于桌面环境（GNOME 等使用 desktop 条目的环境通常显示新图标；直接读取 `_NET_WM_ICON` 的环境可能仍显示官方图标）；仅接受 PNG 品牌标志；需要完全退出并重启 |

macOS 的 JPEG/WebP Logo 通过 `sips` 转换，安全的静态 SVG Logo（允许本地渐变/裁剪引用 `url(#id)`，拒绝脚本、外链和外部资源）也由 `sips` 栅格化为 PNG；Windows/Linux 用包内的纯 JS PNG 解码/缩放与 ICO 生成器（16/32/48 使用 BMP/DIB 帧，256 使用 PNG 帧），不依赖 Python/ImageMagick 等额外运行环境。

> **不支持修改应用名称**：本兼容模式只处理图标资源，不会修改 `Contents/Info.plist` 的 `CFBundleDisplayName` / `CFBundleName`，也不会重命名 `.app`。曾尝试在换图标时改写这两个字段并 ad-hoc 重签，结果在 macOS 27 上导致 DSH 0.4.0-rc.2 启动崩溃（`EXC_BREAKPOINT` / `SIGTRAP`），该逻辑已彻底移除，请不要再通过修改官方应用 `Info.plist` 的方式改名。应用显示名保持 `DeepSeek Harness`；品牌名称仅用于插件/网页界面（页面标题、登录页、设置页等）。如需原生应用显示名，需等待 DSH 上游提供正式扩展点。

## 使用

1. 先在「服务端自动配置」或「手动设置」中保存生效配置，并设置品牌 Logo（建议正方形、边长 ≥512 px；Windows/Linux 需 PNG）。
2. 在设置页「桌面应用图标」区域点击「应用为桌面图标」。界面显示「等待 DSH 退出」。
3. 完全退出 DSH（macOS：⌘Q；Windows：托盘/菜单退出；Linux：退出应用），再重新打开。helper 在退出后完成替换。
4. 更换品牌 Logo 后状态会提示「品牌标志已变更」，再次点击「重新应用桌面图标」即可；不想现在应用可点「取消待执行更改」。
5. 需要还原官方图标时点击「恢复默认图标」，退出 DSH 后重新打开。

macOS 在替换/恢复图标后会自动执行 `touch`、`lsregister -f` 并重启 Dock，刷新 LaunchServices/Dock 的图标缓存；如果 Dock 或启动台仍短暂显示旧图标，完全退出并重新打开 DSH 通常即可刷新。当前生成的图标沿用品牌标志的透明背景；如果 Logo 是透明底，macOS 启动台会自动补上浅色圆角底板（系统行为，不是官方鲸鱼底图），要自定义底色需要 Logo 自带不透明背景或后续增加底色配置。

**配置前置条件**：只有当前存在已保存且生效的品牌配置（服务端配置已成功拉取或手动配置校验通过）并且其中含可用 Logo 时才允许「应用桌面图标」；未配置时设置页禁用按钮并提示先保存配置，Host 路由也会返回 `DESKTOP_ICON_CONFIG_REQUIRED`，不会生成任何待执行任务。若存在待执行的 apply 任务时配置被保存/切换/移除，或 Logo 发生变更，Host 会自动取消该待执行任务并终止对应 helper，避免退出后仍使用旧配置的图标；「恢复默认图标」不依赖当前品牌配置，始终可用于还原。

## 紧急恢复（设置页无法打开时）

每次应用前 helper 都会把原始文件备份到插件数据目录 `desktop-icon/backup/`。如果补丁后的应用无法启动或设置页不可用，先完全退出/关闭 DSH，在安装有 Node.js 的环境里运行离线恢复脚本：

```bash
# 数据目录默认是 ~/.dsh/plugin-data/dsh-customizer，可用 DSH_HOME 或 --data-dir 指定
node scripts/restore-desktop-icon.mjs --app "/Applications/DeepSeek Harness.app"

# Windows（按实际安装位置传入 exe）
node scripts/restore-desktop-icon.mjs --app "C:\Users\<用户>\AppData\Local\Programs\DeepSeek Harness\DeepSeek Harness.exe"

# Linux AppImage（不传 --app 时读取 APPIMAGE 环境变量）
APPIMAGE="/path/to/dsh-latest-linux-x64.AppImage" node scripts/restore-desktop-icon.mjs
```

脚本只读取插件自己的备份目录并还原原文件，不修改 profile；成功输出 `DESKTOP_ICON_RESTORED`，失败输出稳定错误码。没有 `node` 命令时，也可以在关闭 DSH 后手动把 `desktop-icon/backup/` 中的文件拷回原位置：

- macOS：`icon.icns`、`icon.png` 回到 `Contents/Resources/`；`main-executable` 回到 `Contents/MacOS/<CFBundleExecutable>`；`signature/` 覆盖 `Contents/_CodeSignature/`。
- Windows：`main-executable` 覆盖安装目录 exe；`icon.png`、`tray.ico` 覆盖 `resources/` 下同名文件。
- Linux：`desktop-entry` 覆盖 `$XDG_DATA_HOME/applications/deepseek-harness.desktop`；`icon.png` 覆盖 `$XDG_DATA_HOME/pixmaps/deepseek-harness.png`（若原先没有 pixmap 则删除该文件）。

## 数据与内部接口

插件数据目录下 `desktop-icon/` 保存：

- `state.json`：`installed: default|branded`、`appliedSource`、`pending`、`lastError` 等，不包含本机绝对路径。
- `stage/`：生成的 `icon.icns` / `icon.png` / `icon.ico` 暂存文件。
- `backup/`：按平台保存的原始文件与 `meta.json`（版本指纹、是否有 png/tray 等）；恢复成功后删除。

Host 路由（仍需通过现有同源/Host 来源围栏和 Peer 认证）：

- `GET /dsh-customizer/api/desktop-icon`：返回 `{ ok, state }`，`state` 含 `platform`、`supported`、`reason`、`hasLogo`、`mode`、`canApply`、`canRestore`、`canCancel`、`upToDate`、`lastError`、`pending` 等；不返回本机路径、helper pid 或备份目录。
- `POST /dsh-customizer/api/desktop-icon`：`{ action: "apply" | "restore" | "cancel" }`，返回更新后的 `state`；错误使用 `DESKTOP_ICON_*` 稳定错误码。

helper 由 `src/host/desktop-icon/helper.js` 通过 Electron 的 Node 模式（`ELECTRON_RUN_AS_NODE=1`）以 `detached` 子进程启动，参数固定为动作、应用路径、数据目录、父进程 PID；等待父进程退出（默认 15 分钟，期间可取消）后执行。`src/host/desktop-icon/service.js` 仅负责环境探测、Logo 读取/安全下载、暂存资源生成与调度；`win-pe.js` 为纯函数 PE 补丁，便于 Node 原生测试覆盖。

## 安全约束

- 仅当 Host 确认自己运行在受支持的官方 DSH Desktop 上下文时才允许应用：macOS 校验 `Info.plist` 的 `CFBundleIdentifier=com.deepseek.dsh` 及所需系统工具；Windows 校验官方更新源标记与 `app.asar`；Linux 校验 `APPIMAGE` 与 DSH 生成的用户启动器条目。
- 不修改 `app.asar`、DSH profile 或任何其它应用；不自动执行、不静默安装；必须显式点击。
- Logo 与 `branding.logo` 使用相同的受管资源/HTTPS 校验；远程 Logo 在服务端模式限定同源/可信源，手动模式只接受合法 HTTPS（或回环 HTTP 开发地址），不跟随重定向、不发送凭据，限制 512 KiB。
- 失败时尽力从备份回滚并写入稳定错误码；不把本机绝对路径写入日志或 API 响应。
- macOS 重签只重签外层 bundle（不移动嵌套框架的官方签名），恢复时把备份的原主可执行文件、`_CodeSignature` 与图标拷回；Windows 恢复完整原 exe 可恢复原签名；Linux 恢复原用户条目与图标。

## 验证状态

已自动测试并通过 `pnpm run test`：

- `test/shared/desktop-icon.test.js`：路径/状态归一化/模式/动作可用性。
- `test/host/desktop-icon-assets.test.js`：PNG 解码/编码往返、非正方形白边补齐、ICO 16/32/48/256 帧、PNG 限制；当前 macOS 环境下真实 `sips` + `iconutil` 生成 1024px PNG 与 ICNS。
- `test/host/desktop-icon-helper.test.js`：macOS helper 暂存替换/ad-hoc 重签参数/恢复/失败回滚；Windows helper 对合成 PE 的替换/恢复；Linux desktop 条目改写/恢复；等待进程退出逻辑。
- `test/host/desktop-icon-pe.test.js`：合成 PE32+ 的 RT_ICON/RT_GROUP_ICON 定向、帧数少于图标 id 时的复用、证书表移除、非法 PE/未知 overlay 拒绝。
- `test/host/desktop-icon-service.test.js`：平台探测、macOS 调度/取消/恢复、Logo 下载失败、Windows/Linux 支持条件。
- `test/host/desktop-icon-routes.test.js`：路由方法/动作/错误码/不可用状态。
- `test/host/desktop-icon-recovery.test.js`：不依赖设置页的离线恢复脚本在 macOS/Windows 备份上的还原。
- `test/client/i18n.test.js`：19 种语言字典键与错误码覆盖。

本机真实环境已验证：

- macOS：在 `/tmp` 对官方应用的**临时副本**替换 `icon.icns`/`icon.png`、不递归重签、`codesign --verify --deep --strict` 通过，并验证恢复备份后官方 Developer ID 签名验证通过；未在真实运行中的官方应用上执行最终重启替换。
- Windows（资源层）：从官网当前 Windows x64 安装包（NSIS）中解出真实 `DeepSeek Harness.exe`（约 246 MB），对副本执行 `patchPeIcon` 生成补丁并用 7-Zip 25.01 完整校验资源（输出 `Everything is Ok`），证明节表、资源树和图标数据均可被标准 PE 工具读取；同时又用真实安装目录副本跑通 `applyWindowsPending` / `restoreWindowsPending`，恢复后的 exe 与原文件逐字节一致。仍未在 Windows 系统上启动该 exe 验证实际图标显示、SmartScreen/签名提示、运行中文件锁与自动更新行为。
- Linux：仅在临时伪造的 XDG 文件上验证改写/恢复逻辑，未在真实 Linux AppImage/桌面环境运行。

**尚未在真实机器上验证**：Windows 实际系统启动后的图标显示/SmartScreen/文件锁/自动更新；Linux 不同桌面环境（GNOME/KDE 等）对改写后 desktop 条目/窗口图标的显示；macOS 完整应用重启后的 Dock 显示与 DSH 更新覆盖行为。发布前应在 macOS、Windows、Linux 各做一次真实安装端到端验证并记录结果。
