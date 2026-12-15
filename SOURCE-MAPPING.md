# 来源与验证方法

## Linux 桌面端

本次从 [官方下载页](https://qoder.com/download) 对应的 [Linux amd64 最新版入口](https://download.qoder.com/qoder-app/releases/latest/Qoder-linux-amd64.deb) 取得 Debian 包 `1:0.6.9`。该地址会随发布更新。文件大小 334,150,532 字节，SHA-256 与响应头 `x-oss-meta-sha256` 一致。版本、地址、包和 `app.asar` 指纹见 [安装包记录](source-evidence/linux-package.json)。只解包分析渲染资源，未运行该客户端。界面复测使用 Chromium。

- [Linux 记录](source-evidence/linux.json) 包括 9 套主题的 120 个字段映射、36 处组件与布局规则以及 7 个字体指纹。与 Windows 相同的 7 个渲染资源列在 `sharedWithWindows` 中。
- [Linux 差异](linux-tokens.json) 在 `tokens.json` 上叠加。内容圆角为 8px，大圆角窗口为 16px。外壳模糊为 24px，森林亮色和薄荷亮色使用半透明外壳。`assets/css/linux.css` 在根元素有 `data-platform="linux"` 时生效。`data-visual-effects="off"` 允许宿主关闭模糊。
- 完整预览默认 Linux，`index.html?platform=win32` 可直接对照 Windows。库保留原有基础样式，应用自行决定平台。不同合成器的真实透明与模糊效果可能有差异。

从源码目录使用匹配版本的本地安装包复核，提取目录可自行更换。

```sh
dpkg-deb -x Qoder-linux-amd64.deb .references/linux
npm run check:design -- .references/linux/opt/Qoder/resources
```

## Windows 桌面端

本次参考 Windows x64 国际版 Qoder 0.6.9 stable，构建号 `100910319`。从安装包取出 `resources/app.asar` 和 `resources/build-manifest.json` 进行只读核对。无需运行安装程序或启动客户端。源码与安装包均不包含 Qoder 客户端。

- [桌面记录](source-evidence/design.json) 收录构建信息、文件名、哈希、匹配片段和偏移。`tools/qoder-source.mjs` 读取打包目录、窗口尺寸和指定渲染层文件。`tools/scan-design.mjs` 在隔离的 Chromium 页面中计算选定 CSS 的颜色，拦截外部请求。
- [桌面令牌](tokens.json) 的 `layout` 记录窗口、标题栏、侧栏、输入区和活动图的尺寸。9 套主题各有 116 个样式字段，`dark` 为 `forest-dark` 的兼容别名。`assets/css/tokens.css` 是对应的生成样式。
- 同步器核对 32 处组件与布局样式、7 个字体文件。间距、字号等基础规则由 `tools/foundations.*` 和 `tools/roles.css` 提供。控件中的文字对比度、窄屏断点和键盘交互由套件单独实现，原始颜色角色保持不变。

在源码根目录执行以下命令。也可省略路径，自动选择 `%LOCALAPPDATA%\Programs\Qoder\.qoder-versions` 内最新的正式版本。核对历史版本时建议指定对应的资源目录。

```sh
npm run check:design -- "C:/Program Files/Qoder/resources"
```

## 中文官网

[官网记录](source-evidence/web.json) 对应 [中文首页](https://qoder.com/zh) 的 `qoder-web 0.0.354`。`tools/scan-web.mjs` 读取公开页面、关联的 11 个 CSS 文件、指定字体和预览资源。同步器过滤脚本，不执行站点业务代码。[官网令牌](web-tokens.json) 和 `assets/css/web-tokens.css` 分开记录每种模式的 19 个页面色、33 个产品窗口色，以及 52 个布局值。演示的 371 格活动数据来自公开样例。

```sh
npm run check:web
npm run check:layout
```

`tools/compare-web.mjs` 在 1440、1180、900px 三种宽度下分别测量标题、说明、产品窗口、侧栏、活动图和输入区等 15 个区域的左上角坐标及宽高。任一差值超过 1 CSS 像素即报错。对照只覆盖这些几何数据。字体栅格、系统控件与动态效果因平台而异。

## 公开网页覆盖范围

本次检查了 `qoder.com`、`qoder.cn`、两地文档站与更新日志、国际博客的七份站点地图，另查了论坛首页和补充路径。按 2026-12-15 本地记录统计。

| 统计单位 | 结果 |
| --- | --- |
| 站点地图 URL | 3,914 个，其中 3,909 个读取成功，5 个 `open-source-activity` 地址按站点抓取规则跳过 |
| 额外 URL | 32 个，其中 28 个读取成功，4 个国际站带语言前缀的 `activities` 地址返回 404 |
| 读取到的 HTML | 共 3,937 份，按最终地址去重后为 3,918 个 URL。未纳入登录区、用户私有内容或规则禁止的路径 |
| 样式分析 | 131 个 CSS 文件，按加载顺序形成 43 种样式表组合。选 42 个页面在 1440px 和 390px 分别读取代表元素的计算样式，覆盖其中 39 种组合 |

其余 4 种组合涉及活动页、国内站 agents、云端 home 与 cookbook 等 7 个地址。静态 HTML 只有应用容器，没有对动态界面作视觉验证。CSS 组合相同也可能对应不同内容。本次复核不代表逐页逐像素还原。

完整源码的 `source-evidence/site-index.json` 保存 URL、状态、页面与样式表指纹及分组，`source-evidence/site-styles.json` 保存双宽度测量。`tools/site-audit.mjs` 用已有的本地 HTML 和 CSS 缓存重算这两份记录，禁用页面脚本。原始缓存和第三方安装包仅供本机分析，未放进交付包。常规校验直接使用随包记录。

下载页和云端页的命令区、市场搜索、Agent SDK 对照表、更新日志等用于确定通用交互和展示尺寸。表格排序与分页、分栏拖动、折叠详情、键盘操作、项目库和响应式断点是本套件的扩展实现。`q-grid--web` 和 `q-searchbox--web` 采用网页展示密度，应用默认用桌面密度。

## 通用数据与一致性

`tools/portable.mjs` 在本地 Chromium 中解析颜色。基础 116 个字段含字体、阴影等，拆分窗口渐变端点并增加 4 个主按钮状态角色后，每套主题输出 112 个 RGBA 颜色，6 组阴影另存。Linux 的窗口差异保留在 `linux` 下，官网 19 个页面色按明暗独立保存。`tools/check-rust.mjs` 以独立路径依赖编译目录代码和指南示例，并核对 SVG 色卡。通过把伪类映射到同等优先级的测试类，比较 9 套主题 × 4 个状态 × 10 种控件组合。按下状态的动效不在这 360 组静态对照内。

## 更新与素材

`check` 系列命令不重写设计数据。上游发布新版后，先复核版本、选择器与素材使用范围，再用 `npm run sync:design -- "资源目录"` 或 `npm run sync:web` 更新生成文件。更新两个平台时，先同步 Windows，再同步 Linux。随后执行 `npm run sync:portable`，必要时用 `cargo run --offline --example preview > docs/themes.svg` 刷新色卡。复查差异后运行 `npm run verify`。

`assets/brand` 的历史标志来自 Qoder CN 0.4.8，出处见源码版 `BRAND.md`。旧版 `source-evidence/` 中的品牌、开关和交互验证资料仅供追溯。当前版本的桌面和官网基准分别以 `design.json`、`web.json` 为准。官网插画、背景与演示标志保存在源码预览目录 `assets/web-demo/`。接入自己的产品时请替换品牌和演示素材，详见 [素材说明](licenses/README.md)。
