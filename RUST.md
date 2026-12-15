# 在 Rust 应用里使用 Qoder Design Kit 1.0

精简包和完整源码都带有 `Cargo.toml`。解压其中一份，将包含它的目录放到应用旁，命名为 `qoder-design-kit`。多个应用可以指向同一个目录。库使用 Rust 2021、`no_std`，没有第三方依赖、构建脚本或网络请求。无需安装 Node 或桌面客户端。

## 用一分钟验证接入

在套件目录运行 `cargo test --offline --all-features`。执行 `cargo run --offline --example preview > palette.svg` 可生成 [九套主题的色卡](docs/themes.svg)。预览示例使用标准库，将 SVG 写到标准输出。

在应用的 `Cargo.toml` 中加入这一行。如已有 `[dependencies]`，将依赖放在该节中即可。

```toml
[dependencies]
qoder-design-kit = { path = "../qoder-design-kit", features = ["icons"] }
```

可直接放入应用的 `src/main.rs` 试用。

```rust
use qoder_design_kit::{icon, metrics, theme, Platform, Size, State, SwitchSize};

fn main() {
    let ui = theme("forest-light").unwrap();
    let platform = Platform::Linux;
    let bg = ui.color_on(platform, "shell").unwrap().rgba();
    let save = ui.primary_button(Size::Medium, State::Hover);
    let name = ui.input(Size::Medium, State::Focus);
    let toggle = ui.switch(SwitchSize::Small, true, State::Idle);

    assert_eq!(bg, [255, 255, 255, 128]);
    assert_eq!(platform.content_radius(), 8);
    assert_eq!(metrics::SIDEBAR_WIDTH, 280);
    assert_eq!(save.height, 28);
    assert_eq!(name.padding_x, 12);
    assert_eq!(toggle.width, 28);
    assert!(icon("book-2").unwrap().contains("<svg"));
    println!("{}  #{:08x}", ui.label, save.fill.0);
}
```

在应用目录运行 `cargo run --offline`。如果不使用 SVG，可删除 `features = ["icons"]` 以及相应的 `icon` 导入和调用。`cargo doc --offline --no-deps --all-features` 可生成本地 API 文档。

## 在自己的渲染层里使用

| 调用 | 用途 |
| --- | --- |
| `THEMES`、`theme(id)` | 遍历九套主题，读取 `id`、`label`、`dark`。`dark` 是 `forest-dark` 的别名。未知名称返回 `None` |
| `ui.color("text")`、`ui.color_on(Platform::Linux, "shell")` | 读取基础色或平台覆盖后的颜色。`Platform::Windows` 使用基础值。宿主自己选择平台 |
| `ui.shadow("shadow-raised")` | 按 CSS 顺序取阴影图层，含颜色、偏移、模糊、扩散和 `inset`。绘制时将第一层放在最上方 |
| `ui.web("primary-btn")` | 按明暗模式取得独立的官网页面配色，不受桌面强调色家族影响 |
| `metrics::BUTTON_HEIGHTS`、`metrics::SPACE` | 使用逻辑像素。控件数组按小、中、大排列，动效时长以毫秒计 |
| `icon("book-2")` | `icons` 特性提供 125 个 Tabler SVG。渲染器需要为 `currentColor` 设置前景色。分发时保留 `licenses/MIT-Tabler-Icons.txt` |

`Color.0` 是直通 alpha 的 `0xRRGGBBAA`，`rgba()` 返回四个字节，`normalized()` 返回 0 到 1 的 sRGB 分量。若绘图库使用预乘 alpha、线性颜色或 ARGB，需要在适配层转换。Linux 的 `chrome_blur` 为逻辑像素，是否允许窗口透明由应用和合成器决定。没有窗口模糊时，可用 `bg-layout` 作不透明底色。`window-top` 与 `window-bottom` 用于有渐变的窗口。

`primary_button` 与 `input` 支持 `Size::{Small, Medium, Large}`，`switch` 支持 `SwitchSize::{Small, Medium}`。宿主传入 `State::{Idle, Hover, Focus, Pressed, Disabled}` 中的一个状态。`Focus` 表示键盘焦点样式，开关的 `Pressed` 对应吸附动效最宽处。轨道边框为 1px，`thumb_x` 从边框内侧计算。`opacity` 只在整个控件上应用一次。轻按、输入法、焦点移动以及动画由所用的 UI 框架处理。按钮用 `action-fill`、`action-text`、`action-hover` 和 `action-active`，其中两套浅色主题已调整小字号文字的对比度。开关依然使用原始 `primary`。

## 换主题与更新

推荐只在应用设置中保存主题 ID。恢复时使用 `theme(&saved_id).unwrap_or_else(|| theme("forest-light").unwrap())`，主题切换后让宿主重新绘制。完整源码的 `catalog.html#portable` 可以选择任一平台和角色，复制代码或下载单个主题。精简包内也有 [通用数据](portable.json)，包括 112 个颜色、6 组阴影、85 项尺寸与时间参数、图标索引。

日常使用不需要发布或同步上游。更新时先在完整源码目录运行 `npm run check:portable` 和 `npm run check:rust`，再替换本地依赖目录。请把针对具体框架的绘制代码放在应用或独立适配 crate 中。当前版没有引入 GPUI 依赖，也不创建原生窗口。套件代码许可见 `LICENSE`。
