# Pelagia · Silent Night

An offline, on-device interactive particle Christmas tree with a star-whale sky and hand-gesture control.
Scene and gesture logic live in `web/`; the Windows and Android apps share that exact page. No account, no network, no upload, no recording — the hand model runs locally on CPU with WebAssembly.

一个可离线运行的粒子圣诞树交互项目：星空中的星鲸与粒子圣诞树，支持摄像头手势控制。场景与手势逻辑都在 `web/`，Windows 与 Android 应用共用同一份页面；不联网、不上传、不录制，手势模型在本机 CPU 上通过 WebAssembly 推理。

**[Download installers · 下载安装包 → Releases v1.0.5](https://github.com/SzyRE/Pelagia/releases/tag/v1.0.5)**

> **⚠️ 请务必下载最新的 v1.0.5。v1.0.4 及更早版本存在背景音乐失效（安卓无声 / 声音过小、鸿蒙容器静音）的问题，旧版请升级到 1.0.5。**
> **⚠️ Please download the latest v1.0.5. Versions 1.0.4 and earlier have a broken background-music bug (quiet or silent audio, especially on Android / HarmonyOS containers) — upgrade to 1.0.5.**

---

## English

### Download / 下载

> **Installers are in GitHub Releases → [v1.0.5](https://github.com/SzyRE/Pelagia/releases/tag/v1.0.5)**
> **安装包在 GitHub Releases（页面右侧 Releases，或直接点下面链接）**

| Asset | Direct download |
| --- | --- |
| Windows x64 installer (offline gesture edition) | [Pelagia-Setup-x64.exe](https://github.com/SzyRE/Pelagia/releases/download/v1.0.5/Pelagia-Setup-x64.exe) |
| Android APK (offline gesture edition, signed) | [Pelagia-Android.apk](https://github.com/SzyRE/Pelagia/releases/download/v1.0.5/Pelagia-Android.apk) |
| Source archive | [Pelagia-Source.zip](https://github.com/SzyRE/Pelagia/releases/download/v1.0.5/Pelagia-Source.zip) |

All releases: <https://github.com/SzyRE/Pelagia/releases>

### Features

- WebGL2 instanced particle tree (tens of thousands of needles, ornaments, snow, beams, ripples, tide and swirl), automatic fallback to Canvas 2D.
- Background star-whale formed by star density, with a dimmed Pisces constellation chart as a subtle backdrop.
- Offline hand-gesture control (MediaPipe Hand Landmarker, WASM, CPU): Fist / Open palm / Pinch + move / V sign. Camera frames never leave the device.
- Demo mode that plays the gestures without a camera, so the app is fully usable without granting camera access.
- Global **EN / 中** switch (top-right) for every UI label, persisted in local storage.
- Windows x64 installer (WebView2) and signed Android APK (Android 8.0+), both built from the same web sources.

### Downloads

Build artifacts are generated into `dist/` (git-ignored; attach them to GitHub Releases):

| File | Purpose |
| --- | --- |
| `Pelagia-Setup-x64.exe` | Windows installer: installs to `%LOCALAPPDATA%\Pelagia`, creates Desktop/Start Menu shortcuts, registers an uninstaller (needs Microsoft Edge WebView2 Runtime) |
| `Pelagia-Android.apk` | Android offline gesture edition (signed, Android 8.0+) |
| `Pelagia-Source.zip` | Complete source tree |
| `粒子圣诞树_深空潜境交互版.html` | Standalone offline interactive HTML (scene only, no camera; contains the original embedded music) |

### Quick start

**Windows** — download and run `Pelagia-Setup-x64.exe`. It installs the app to `%LOCALAPPDATA%\Pelagia\app` (WebView2 data goes to `%LOCALAPPDATA%\Pelagia\WebView`; keeping it under this ASCII path is what lets camera capture work), creates **Desktop** and **Start Menu** shortcuts, registers an uninstall entry (Settings → Apps → Pelagia), and offers to launch the app. The setup window is bilingual and checks the WebView2 Runtime. After launch, click **GESTURES → Enable camera**, or **Demo** to try gestures without a camera. Uninstall later via Settings → Apps (or run `Pelagia-Setup.exe --uninstall` from the install folder).

**Android** — install the APK, open the app, tap **GESTURES** (top-right) → **Enable camera** or **Demo**.

**Browser (development)** — `python -m http.server 8080 --bind 127.0.0.1 --directory web`, then open <http://127.0.0.1:8080/>.

### Controls

| Gesture | Action |
| --- | --- |
| Fist 握拳 | Gather particles into the tree 聚树 |
| Open palm 张掌 | Scatter particles into the galaxy 散开 |
| Pinch + move 捏合移动 | Rotate the scene 控制旋转 |
| V sign 比 V | Starfall 星瀑（未成树时先聚树） |
| Drag 拖拽 | Rotate the scene |
| Wheel / two-finger scroll 滚轮或双指 | Gather / scatter |
| Click tree top 点树尖 | Replay starfall |
| Click Silent / Dynamic | Toggle calm and dynamic mode |
| H / F / R | Hide panels / fullscreen / replay transition |
| EN / 中 (top-right) | Switch the whole UI language |

### Camera permission FAQ

The app only opens the camera after you press **Enable camera**. Video is processed locally and video tracks are stopped when the panel closes or the app goes to the background. Microphone is never requested.

**Windows**

1. **First use** — after clicking *Enable camera*, WebView2 asks the app for permission; Pelagia allows only `https://app.pelagia.local` and only the camera. Then Windows may ask for camera access for desktop apps.
2. **"Camera blocked…" dialog appears.** Either Windows or a security app is blocking the camera. Do the following, then click *Enable camera* again:
   - Windows Settings → Privacy & security → Camera → turn on **Camera access** and **Let desktop apps access your camera**. The dialog's **Yes** button tries to open the camera settings page directly; if Windows cannot open it (some systems lack the `ms-settings:` handler), open Settings manually along that path.
   - Security software (e.g. Huorong 火绒, 360, PC Manager) may have a **camera protection / 摄像头保护** feature. Chromium opens the camera from the WebView2 process `msedgewebview2.exe`, so allow that process (or turn camera protection off) rather than only trusting `Pelagia-*.exe`.
3. **Keep the app folder on an ASCII path.** Some systems deny camera capture when the executable lives under a path with Chinese characters or certain folders. The launcher solves this by extracting to `%LOCALAPPDATA%\Pelagia\app`; if `%TEMP%\Pelagia` is used as fallback, that is also fine. Do not set the app to run directly from `dist\...\粒子圣诞树\...`.
4. **"No camera found"** — no camera device is present/disabled. Use Demo, or enable the camera in Device Manager.
5. **"Camera is busy in another app"** — close video-call / meeting / camera apps and retry.
6. **Windows Settings won't open from the app** — open it from the Start menu and go to Privacy & security → Camera.
7. **"Tracking unavailable. Try Demo."** — the hand model could not load or run: update the WebView2 Runtime, make sure hardware/WARP WebGL 2 is available, and retry. Demo still works.
8. **Remote desktop / virtual machines** — some remote tools (e.g. ToDesk) reserve or redirect the camera; disconnect them or test locally.
9. **Privacy** — no frames are saved or uploaded; closing the panel, switching apps or minimising releases the camera immediately.

**Android**

1. **First use** — the system permission dialog asks for Camera. Grant it, then the preview starts and status shows `Show hand`.
2. **Denied once** — tap *Enable camera* again; Android shows the system prompt again.
3. **Denied twice / "Don't ask again"** — Pelagia detects that the system will no longer prompt and shows its own dialog explaining why, with an **Open settings** button that jumps to the app's permission page. Turn on **Camera**, come back, tap *Enable camera* again — the app resets the blocked flag automatically.
4. **Nothing happens / tracking unavailable** — update **Android System WebView** (and Chrome) from the store. Gesture tracking needs WebGL 2, Web Workers and a recent WebView (Android 8.0+).
5. **Old Android** — the APK targets Android 8.0 (API 26) and above; on devices with an old WebView the camera may open but hand tracking may fall back to `Tracking unavailable. Try Demo.`
6. **Background** — leaving the app releases the camera and cancels any pending permission request.
7. **Demo mode** never touches the camera and needs no permission.

**Standalone HTML**

The standalone HTML contains the scene only (no camera code, no gesture panel). Opening it from `file://` works for the scene; gestures are available in the EXE/APK or when served over `http://127.0.0.1` / HTTPS.

### Build from source

Requirements: Python 3.10+, .NET Framework 4.8 (csc), JDK 17, Android SDK 35 / Build Tools 35.0.0 (or point the script at equivalent jars). No network is needed once dependencies are present.

```bash
# Windows x64 EXE (optionally pass a local Microsoft.Web.WebView2 1.0.5903.40 nupkg)
python tools/windows.py [path/to/wv2.nupkg]

# Android APK (signing keys must live outside the repository)
python tools/android.py --keys ../private-signing \
  [--platform android.jar] [--aapt aapt2] [--d8 d8.jar] [--apksig apksigner.jar]
```

- Outputs: `dist/Pelagia-Setup-x64.exe` (installer), `dist/Pelagia-Windows-x64.exe` (portable alternative), `dist/Pelagia-Android.apk`.
- Windows smoke test: `Pelagia-Windows-x64.exe --smoke C:\path\to\log.txt` runs the scene with a blank test frame and never opens the camera. The installer also supports `Pelagia-Setup-x64.exe --silent <log>` for unattended installs and `--uninstall`.
- Reuse the same signing key to upgrade in place; increment `versionCode` in `android/AndroidManifest.xml` for each release. Never commit `private-signing/`, `*.p12`, `password.txt` (already covered by `.gitignore`).

### Project layout

```
android/   Android WebView shell: local asset serving, camera permission flow
windows/   WinForms WebView2 shell + self-extracting launcher
web/       Shared app: index.html, scene.js, gestures.js, hands.js, i18n.js, worker.js, vendor/
tools/     Build scripts (windows.py, android.py, Sign.java)
```

### Dependencies and licenses

- [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) JS/WASM, model and notices are redistributed under `web/vendor/` (Apache-2.0; see `web/vendor/LICENSE`, `web/vendor/NOTICE`).
- JetBrains Mono font: SIL OFL 1.1 (`web/vendor/OFL.txt`).
- WebView2 local content and Android in-app asset loading follow Microsoft/Android documentation for local origins.
- Background music: the Windows and Android apps ship a self-synthesised 32 s ambient loop (`web/bgm.mp3`, generated by `tools/make_bgm.py`, played through an `<audio>` element) and fall back to the Web Audio synth if the file is missing. The original embedded song is present only in the standalone HTML; keep that file under separate custody and do not commit it to a public repository if redistribution is not intended.

---

## 中文

### 下载

> **安装包在 GitHub Releases → [v1.0.5](https://github.com/SzyRE/Pelagia/releases/tag/v1.0.5)**
> 在仓库页面右侧的 **Releases** 里，或直接点下面的链接下载。

| 文件 | 直接下载 |
| --- | --- |
| Windows x64 安装版（离线手势版） | [Pelagia-Setup-x64.exe](https://github.com/SzyRE/Pelagia/releases/download/v1.0.5/Pelagia-Setup-x64.exe) |
| 安卓离线手势版 APK（已签名） | [Pelagia-Android.apk](https://github.com/SzyRE/Pelagia/releases/download/v1.0.5/Pelagia-Android.apk) |
| 源码压缩包 | [Pelagia-Source.zip](https://github.com/SzyRE/Pelagia/releases/download/v1.0.5/Pelagia-Source.zip) |

全部版本：<https://github.com/SzyRE/Pelagia/releases>

### 特点

- WebGL2 实例化粒子圣诞树（数万针叶、彩球、雪、光束、涟漪、潮汐与旋涡），不可用时自动回退 Canvas 2D。
- 背景星鲸由星点密度自然堆成，双鱼座星图做暗处理作为背景底图，不与星鲸抢视觉。
- 离线手势控制（MediaPipe Hand Landmarker，WASM，CPU 推理）：握拳 / 张掌 / 捏合移动 / 比 V；画面不出本机。
- Demo 演示不打开摄像头，未授权相机也能完整体验。
- 右上角 **EN / 中** 全局中英文切换，选择会记忆。
- Windows x64 安装程序（WebView2）与签名 Android APK（Android 8.0+），由同一份 web 源码构建。

### 下载与产物

构建产物输出到 `dist/`（已 git 忽略，建议作为 GitHub Releases 附件发布）：

| 文件 | 用途 |
| --- | --- |
| `Pelagia-Setup-x64.exe` | Windows 安装程序：安装到 `%LOCALAPPDATA%\Pelagia`，自动创建桌面/开始菜单快捷方式并登记卸载项（需 Microsoft Edge WebView2 Runtime） |
| `Pelagia-Android.apk` | 安卓离线手势版（已签名，Android 8.0+） |
| `Pelagia-Source.zip` | 完整项目源码 |
| `粒子圣诞树_深空潜境交互版.html` | 独立离线交互版（仅场景，无摄像头；保留原嵌入音乐） |

### 快速开始

**Windows**：下载并运行 `Pelagia-Setup-x64.exe`。安装程序会把应用装到 `%LOCALAPPDATA%\Pelagia\app`（WebView2 数据在 `%LOCALAPPDATA%\Pelagia\WebView`；放在这个英文路径下才能正常调用摄像头），自动创建**桌面**和**开始菜单**快捷方式，在“设置 → 应用”里登记卸载项，并可勾选安装完成后立即启动；安装界面中英双语，并会检测 WebView2 Runtime。进入后点 **GESTURES → Enable camera**，或点 **Demo** 无相机体验手势。之后可在 设置 → 应用 → Pelagia 卸载，或在安装目录运行 `Pelagia-Setup.exe --uninstall`。

**安卓**：安装 APK 打开应用，右上角点 **GESTURES** → **Enable camera** 或 **Demo**。

**浏览器/开发**：在项目根目录执行 `python -m http.server 8080 --bind 127.0.0.1 --directory web`，打开 <http://127.0.0.1:8080/>。

### 操作

| 提示 | 操作 |
| --- | --- |
| Fist 握拳 | 聚树 |
| Open palm 张掌 | 散开 |
| Pinch + move 捏合移动 | 控制旋转 |
| V sign 比 V | 星瀑（未成树时先聚树） |
| 拖拽 | 旋转场景 |
| 滚轮 / 双指缩放 | 控制聚散 |
| 点树尖 | 重播星瀑 |
| 点 Silent / Dynamic | 切换静夜与动态模式 |
| H / F / R | 隐藏面板 / 全屏 / 重播过渡 |
| 右上角 EN / 中 | 全局切换界面语言 |

### 摄像头权限常见问题

只有你主动点 **Enable camera** 才会请求摄像头；画面仅本机处理，关闭面板、应用切后台会立即停止视频轨道；从不请求麦克风，不保存、不上传任何画面。

**Windows**

1. **首次使用**：点 Enable camera 后，WebView2 先向应用申请权限——Pelagia 只放行 `https://app.pelagia.local` 且只放行摄像头；随后 Windows 可能询问是否允许桌面应用使用相机。
2. **弹出“Camera blocked…”提示**：说明被 Windows 或安全软件拦截。处理后重新点 Enable camera：
   - Windows 设置 → 隐私和安全性 → 相机：打开“相机访问”和“允许桌面应用访问相机”。提示框里的“是”会尝试直接打开相机设置页；如果本机 `ms-settings:` 协议打不开，请从开始菜单手动进设置。
   - 安全软件（如火绒、360、电脑管家）的**摄像头保护**可能拦截。Chromium 真正调用摄像头的是 WebView2 进程 `msedgewebview2.exe`，需要放行该进程或关闭摄像头保护，只信任 `Pelagia-*.exe` 通常不够。
3. **运行路径保持英文**：部分系统在中文路径或特定目录下会拒绝 WebView2 打开摄像头。启动器已自动解压到 `%LOCALAPPDATA%\Pelagia\app`（不可写时退到 `%TEMP%\Pelagia`）；不要直接把 `dist\...\粒子圣诞树\...` 里的 Viewer 当入口。
4. **“No camera found”**：没有可用相机设备，去设备管理器检查或先用 Demo。
5. **“Camera is busy in another app”**：关闭视频会议、相机、微信视频等占用摄像头的应用后重试。
6. **应用内打不开 Windows 设置**：从开始菜单打开“设置”→“隐私和安全性”→“相机”即可。
7. **“Tracking unavailable. Try Demo.”**：手势模型加载/运行失败——升级 WebView2 Runtime，确认系统支持 WebGL 2（含软件渲染），重试；Demo 仍可用。
8. **远程控制/虚拟机**：ToDesk 等远程工具可能占用或重定向摄像头，请本机测试或暂时断开。
9. **隐私**：不保存画面、不上传；关闭面板、切后台、最小化都会立刻释放摄像头。

**安卓**

1. **首次使用**：系统弹窗申请相机权限，允许后开始预览，状态会显示 `Show hand`（请伸出手）。
2. **拒绝一次**：再点 Enable camera，系统会再次弹出授权框。
3. **拒绝两次 / 勾选“不再询问”**：应用会识别到系统不再弹框，弹出自己的说明对话框并提供 **Open settings** 直达应用权限页；打开“相机”权限后返回，再点 Enable camera 即可，应用会自动复位拦截标记。
4. **没反应 / 识别不可用**：到应用商店更新 **Android System WebView**（及 Chrome）；手势识别依赖 WebGL 2、Web Worker 和较新的 WebView（Android 8.0+）。
5. **旧设备**：可能出现相机已打开但提示 `Tracking unavailable. Try Demo.`，此时可先用 Demo。
6. **切后台**：离开应用会停止相机并取消未完成的授权请求。
7. **Demo 演示**完全不碰相机，也不需要任何权限。

**独立 HTML**

独立交互版只含场景（没有摄像头代码和手势面板）。`file://` 直接打开可看场景；手势功能请用 EXE / APK，或通过 `http://127.0.0.1`、HTTPS 访问。

### 从源码构建

需要 Python 3.10+、.NET Framework 4.8（csc）、JDK 17、Android SDK 35 / Build Tools 35.0.0（或手动指定等价 jar）。依赖就绪后无需联网。

```bash
# Windows x64 EXE（可传入本地 Microsoft.Web.WebView2 1.0.5903.40 的 nupkg 离线构建）
python tools/windows.py [path/to/wv2.nupkg]

# 安卓 APK（签名密钥目录必须在仓库之外）
python tools/android.py --keys ../private-signing \
  [--platform android.jar] [--aapt aapt2] [--d8 d8.jar] [--apksig apksigner.jar]
```

- 产物：`dist/Pelagia-Setup-x64.exe`（安装程序）、`dist/Pelagia-Windows-x64.exe`（绿色便携版备选）、`dist/Pelagia-Android.apk`。
- Windows 冒烟测试：`Pelagia-Windows-x64.exe --smoke C:\path\to\log.txt`，用空白测试帧验证场景与模型加载，不会打开摄像头；安装程序另支持 `Pelagia-Setup-x64.exe --silent <log>` 静默安装与 `--uninstall` 卸载。
- 覆盖安装需复用同一签名；每次发版递增 `android/AndroidManifest.xml` 里的 `versionCode`。切勿提交 `private-signing/`、`*.p12`、`password.txt`（`.gitignore` 已忽略）。

### 目录结构

```
android/   安卓 WebView 壳：本地资源拦截、相机权限流程
windows/   WinForms WebView2 壳 + 自解压启动器
web/       共用应用：index.html、scene.js、gestures.js、hands.js、i18n.js、worker.js、vendor/
tools/     构建脚本（windows.py、android.py、Sign.java）
```

### 依赖与许可

- [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) 的 JS、WASM、模型与声明随 `web/vendor/` 分发（Apache-2.0，见 `web/vendor/LICENSE`、`web/vendor/NOTICE`）。
- JetBrains Mono 字体：SIL OFL 1.1（`web/vendor/OFL.txt`）。
- WebView2 本地内容与 Android 应用内资源加载遵循 Microsoft / Android 关于本地来源的文档。
- 背景音乐：Windows 与 Android 应用内置一段自研合成的 32 秒循环氛围音轨（`web/bgm.mp3`，由 `tools/make_bgm.py` 离线生成，用 `<audio>` 播放），文件缺失时退回 Web Audio 实时合成器。含原曲的独立 HTML 仅保存在本地，请单独保管，不要随公开仓库一起分发。
- 项目代码本身尚未声明开源许可证，如需公开请由仓库所有者补充 LICENSE。
