<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/cover-dark.webp">
    <img src="docs/cover-light.webp" width="100%" alt="Qoder Design Kit 1.0 · 松间项目库的桌面与手机布局，展示森林明暗主题">
  </picture>
</h1>

<p align="center">
  <strong>让 Rust 应用和 Web 界面共用一套颜色、尺寸与控件状态。</strong><br>
  An offline design kit for Rust and the web, inspired by Qoder. No third-party runtime dependencies.
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#rust-接入">Rust 接入</a> ·
  <a href="#web-接入">Web 接入</a> ·
  <a href="#主题与设计数据">主题与设计数据</a> ·
  <a href="GUIDE.md">设计指南</a> ·
  <a href="CONTRIBUTING.md">参与贡献</a>
</p>

**Qoder Design Kit** 是一套非官方的开源设计工具。你可以在浏览器里挑选主题、试用控件，再把同一组样式带进自己的应用。比如森林亮色下的中号主按钮，在 Web 和 Rust 里都高 28 个逻辑像素，悬停时底色都是 `#436651`。

| 你在做什么 | 可以直接用什么 |
| --- | --- |
| 写 Rust 桌面应用 | [零依赖 `no_std` 库](RUST.md) 提供主题、布局常量、SVG 图标和控件状态样式 |
| 做 Web 工具 | [原生 HTML、CSS 和 JavaScript](INTEGRATION.md) 提供交互控件、可嵌入的工作台和三个应用模板 |
| 接入其他渲染器 | [`portable.json`](portable.json) 提供已解析的 RGBA 颜色、阴影、尺寸、动效时长与图标路径 |

## 快速开始

**只想看效果？** [下载源码 ZIP](https://github.com/OddlyLabs/QoderDesign/archive/refs/heads/main.zip)，解压后双击 `catalog.html`。组件目录可以离线使用，无需安装 Node.js、Rust 或 Qoder。

需要在多个页面之间共享主题和本地数据时，用 Node.js 20+ 启动预览。无需先运行 `npm install`。

```sh
git clone https://github.com/OddlyLabs/QoderDesign.git qoder-design-kit
cd qoder-design-kit
npm start
```

打开 <http://127.0.0.1:4173/>。如果端口已占用，可用 `npm start -- 4174` 切换端口。

| 本地入口 | 试试看 |
| --- | --- |
| [组件目录](http://127.0.0.1:4173/catalog.html) | 搜索控件，切换主题，复制代码，或将 27 个示例分别导出为 HTML |
| [Rust 取色与导出](http://127.0.0.1:4173/catalog.html#portable) | 选择 `shell`，切换 Linux 和 Windows，复制 RGBA、Rust 代码或下载当前主题 |
| [松间项目库](http://127.0.0.1:4173/examples/library.html) | 新建项目，按 <kbd>/</kbd> 搜索，拖动分栏，收藏、归档或导出 JSON |
| [松间笔记](http://127.0.0.1:4173/examples/workbench.html) | 按 <kbd>Enter</kbd> 保存笔记，切换笔记本，在活动图中查看每日写作量 |
| [工作区设置](http://127.0.0.1:4173/examples/starter.html) | 调整侧栏密度和阅读宽度，刷新页面检查草稿与保存结果 |
| [桌面工作台](http://127.0.0.1:4173/) · [官网展示页](http://127.0.0.1:4173/web.html) | 在工作台按 <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd> 搜索，再对照展示页里的缩放布局 |

<details>
<summary><strong>查看界面截图</strong> · 工作台、组件目录和设置页</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/app-dark.png">
  <img src="docs/screenshots/app-light.png" width="100%" alt="桌面工作台的侧栏、活动热图与底部输入区">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/components-dark.png">
  <img src="docs/screenshots/components-light.png" width="100%" alt="可搜索的组件目录，展示按钮尺寸、输入框和菜单">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/settings-dark.png">
  <img src="docs/screenshots/settings-light.png" width="100%" alt="工作区设置中的主题、开关和缩放滑块">
</picture>

[全部 18 张截图，包括手机布局与官网展示页](docs/screenshots)

</details>

## Rust 接入

将套件放在应用目录旁，多个应用可以共用一份。如果下载的是 GitHub 源码 ZIP，请把解压后的目录改名为 `qoder-design-kit`。

在应用的 `Cargo.toml` 中添加本地路径依赖。已有 `[dependencies]` 时，只需添加下面的第二行。

```toml
[dependencies]
qoder-design-kit = { path = "../qoder-design-kit" }
```

将下面的代码放进 `src/main.rs`，在应用目录运行 `cargo run --offline`。

```rust
use qoder_design_kit::{theme, Platform, Size, State};

fn main() {
    let ui = theme("forest-light").unwrap();
    let shell = ui.color_on(Platform::Linux, "shell").unwrap();
    let save = ui.primary_button(Size::Medium, State::Hover);

    assert_eq!(shell.rgba(), [255, 255, 255, 128]);
    println!("{}px  #{:08x}", save.height, save.fill.0);
}
```

输出 `28px  #436651ff`。最后两位是透明度。将 `State::Hover` 换成 `State::Idle`，按钮就会回到常态的 `#4b6f5aff`。

`primary_button`、`input` 和 `switch` 根据尺寸与状态返回绘制参数。窗口、绘制、输入和焦点管理交给宿主框架，1.0 不包含 GPUI 渲染器。需要内嵌 125 枚 Tabler SVG 时，启用 `icons` 特性。详见 [Rust API 与渲染接入](RUST.md)。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/rust-dark.png">
  <img src="docs/screenshots/rust-light.png" width="100%" alt="取色工具按主题、平台和颜色角色生成 Rust 代码，可复制颜色或导出 JSON">
</picture>

## Web 接入

把这段代码保存为套件根目录下的 `notes.html`，与 `assets/` 平级。双击打开就能输入笔记。按 <kbd>Enter</kbd> 提交，按 <kbd>Shift</kbd> + <kbd>Enter</kbd> 换行。

```html
<!doctype html>
<html lang="zh-CN" data-theme="forest-light">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>研究笔记</title>
  <link rel="stylesheet" href="assets/css/workbench.css">
  <style>body { margin: 0 } #app { height: 100dvh }</style>
  <main id="app"></main>
  <script src="assets/js/qoder-icons.js"></script>
  <script src="assets/js/qoder-ui.js"></script>
  <script src="assets/js/workbench.js"></script>
  <script>
    QWorkbench.createWorkbench(document.querySelector('#app'), {
      title: '研究笔记',
      heading: '今天有什么发现？',
      sections: ['随手记', '阅读摘录']
    });
  </script>
</html>
```

这个最小示例只在内存中保留笔记。要在刷新后继续写，可以直接使用[松间笔记](examples/workbench.html)，或在 `onSubmit` 中接入自己的存储。需要表格、分页与拖动分栏时，参看[松间项目库](examples/library.html)和[交互指南](PATTERNS.md)。

<details>
<summary><strong>在已有的 npm 项目中安装</strong></summary>

在套件根目录执行 `npm pack`，然后在与套件同级的应用目录安装本地包。

```sh
npm install ../qoder-design-kit/qoder-design-kit-1.0.0.tgz
```

使用支持 CSS 导入的打包工具时，页面中放置 `<main id="app" style="height:100dvh"></main>`，在客户端入口加载以下模块。

```js
import 'qoder-design-kit/workbench.css';
import 'qoder-design-kit/icons';
import 'qoder-design-kit/ui';
import { createWorkbench } from 'qoder-design-kit/workbench';

const app = createWorkbench(document.querySelector('#app'), {
  title: '研究笔记', sections: ['随手记', '阅读摘录']
});
```

卸载时调用 `app.destroy()`。只需单个控件时，可从 [`style.css` 入口和基础脚本](INTEGRATION.md)开始。指南还提供 React 与 Vue 的受控开关示例。

</details>

## 主题与设计数据

森林、薄荷、蜜色与羊皮纸各有明暗两种模式，加上基础亮色，共 **9 套主题**。默认主题是 `forest-light`。在 Web 中调用 `QTheme.set('mint-dark')`，在 Rust 中读取 `theme("mint-dark")`，就能使用同一套配色。

![Rust 示例生成的九套主题色卡，包含主题 ID、主色与按钮效果](docs/themes.svg)

在套件目录运行 `cargo run --offline --example preview > palette.svg`，即可用 Rust 重新生成这张色卡。

| 文件 | 内容 |
| --- | --- |
| [`portable.json`](portable.json) | 每套主题 112 个 sRGB 颜色和 6 组阴影，另有 85 项共享尺寸与动效参数。颜色按 `#RRGGBBAA` 存储，使用非预乘透明度 |
| [`tokens.json`](tokens.json) · [`linux-tokens.json`](linux-tokens.json) | 桌面基础样式与 Linux 覆盖值，包括窗口透明度、模糊和面板圆角 |
| [`web-tokens.json`](web-tokens.json) | 官网展示页独立的明暗配色、展示窗口与排版尺寸 |

**按用途选颜色。** 主按钮用 `action-fill` 搭配 `action-text`。薄荷亮色和羊皮纸亮色对按钮底色做了对比度调整，其他需要原始强调色的位置仍可用 `primary`。[设计指南](GUIDE.md) 说明了如何组合表面、间距、字号与布局。

## 数据与使用范围

- 项目库、松间笔记、已保存的设置和主题偏好保存在当前站点的 `localStorage`。设置页开启自动保存后，未提交的草稿会暂存到当前标签页的 `sessionStorage`。示例没有云端备份。
- 工作台和官网演示的对话、草稿与附件名在刷新时清空。演示不会读取附件内容、上传文件或调用模型。终端、图表与 Markdown 展示的是界面样式。
- 目录导出的 HTML 通过相对路径引用 `assets/`。将文件放在套件根目录即可运行，迁移到其他项目时请一并保留所需资源。

## 开发与验证

只改 Rust 时，在仓库根目录执行 `cargo test --offline --all-features` 即可。完整验证需要 Node.js 20+、Rust 和 Cargo。

```sh
npm ci
npm run test:install
npm run verify
```

`verify` 使用仓库内的参考数据，核对生成文件，在独立项目中安装本地包，并用 Chromium 检查交互、键盘操作、无障碍和窄屏布局。它还会对比 **360 组 Rust 与 CSS 样式**，覆盖 9 套主题、4 个静态状态与 10 种控件组合。

| 常用任务 | 命令 |
| --- | --- |
| 检查颜色、布局和 Rust 常量是否同步 | `npm run check:portable` |
| 检查 Rust 示例、色卡和跨端样式 | `npm run check:rust` |
| 检查本地 npm 包及导出入口 | `npm run check:package` |
| 更新明暗截图和 README 封面 | `node tools/screenshots.mjs` |
| 在 `dist/` 生成源码 ZIP、精简 Rust ZIP 和 Web 安装包 | `python3 tools/bundle.py` 后运行 `npm pack --pack-destination dist` |

欢迎按[贡献指南](CONTRIBUTING.md)提交改进。报告视觉差异时，请附上主题 ID、平台、视口宽度与截图，方便复现。

## 设计来源与许可

1.0.0 参考了 Qoder **0.6.9** 的 Linux 与 Windows 渲染资源，以及 [Qoder 中文官网](https://qoder.com/zh) **0.0.354**。项目库、可拖动分栏、表格交互和窄屏布局由本套件补充实现。[来源映射](SOURCE-MAPPING.md) 记录了版本、文件指纹、网页抽样范围和复核方法。

套件自有代码和文档使用 [MIT 许可](LICENSE)。Tabler Icons 使用 MIT 许可，字体使用 SIL OFL 1.1。Qoder 名称、标志、插画等第三方素材归各自权利人所有。复用时请使用自己的品牌素材，并查看[素材许可](licenses/README.md)。
