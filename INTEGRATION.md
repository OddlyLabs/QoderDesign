# 接入 Qoder Design Kit

要运行完整示例，直接打开 [松间项目库](examples/library.html)、[松间笔记](examples/workbench.html) 或 [工作区设置](examples/starter.html)。三个页面都能从源码和安装包中单独运行。使用自己的产品名称和数据即可，无需预览插画、官网脚本或 Qoder 客户端。

## 安装与入口

在宿主项目运行 `npm install ./qoder-design-kit-1.0.0.tgz`，按文件位置调整路径。也可以在源码根目录运行 `npm pack` 自行生成安装包。包的运行时代码没有第三方依赖。浏览器框架请在客户端挂载，渲染服务端页面时不要加载依赖 DOM 的脚本。

| 需要的内容 | 包内导入路径 | 静态文件 |
| --- | --- | --- |
| 令牌与控件 | `qoder-design-kit/style.css` | `assets/css/kit.css` |
| 工作台，已含控件 | `qoder-design-kit/workbench.css` | `assets/css/workbench.css` |
| 工作台交互 | `qoder-design-kit/workbench` | `assets/js/workbench.js` 提供 `QWorkbench` |
| 图标与通用交互 | 依次导入 `qoder-design-kit/icons`、`qoder-design-kit/ui` | `assets/js/qoder-icons.js`、`assets/js/qoder-ui.js` |
| 表格、分栏与复制 | `qoder-design-kit/patterns`，样式已含在 `style.css` | `assets/js/patterns.js` 提供 `QPatterns` |
| 展示页布局 | `qoder-design-kit/web.css` | `assets/css/web.css`，插画由宿主提供 |
| 纯数据 | `qoder-design-kit/portable.json`、`qoder-design-kit/tokens.json`、`qoder-design-kit/linux-tokens.json`、`qoder-design-kit/web-tokens.json` | 根目录同名文件 |

在 `<html>` 上加 `data-platform="linux"` 可启用 Linux 外壳。默认使用 Windows 基础数据。可用 `data-visual-effects="off"` 关闭 Linux 窗口模糊。表格事件、分栏尺寸和复制反馈见 [交互指南](PATTERNS.md)。Rust 用户请使用独立的精简包或完整源码，见 [Rust 指南](RUST.md)。

## 无构建的静态页面

把下面的 HTML 放在与 `assets/` 同级的位置。复制资源时保留 `assets/css/`、`assets/fonts/` 和 `assets/js/` 的相对路径。样式文件通过 `@import` 引入同目录的基础样式。使用 `file://` 时采用普通脚本，浏览器会限制从磁盘加载 ES 模块。

```html
<!doctype html>
<html lang="zh-CN" data-theme="forest-light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>工作记录</title>
  <link rel="stylesheet" href="assets/css/workbench.css">
  <style>body { margin: 0 } #workspace { height: 100dvh }</style>
</head>
<body>
  <main id="workspace"></main>
  <script src="assets/js/qoder-icons.js"></script>
  <script src="assets/js/qoder-ui.js"></script>
  <script src="assets/js/workbench.js"></script>
  <script>
    const workspace = QWorkbench.createWorkbench(document.querySelector('#workspace'), {
      title: '工作记录', heading: '今天有什么发现？', sections: ['随手记', '摘录']
    });
  </script>
</body>
</html>
```

未传入 `onSubmit` 时，工作台在内存中按分组保存文本，刷新或销毁实例就会清空。Enter 提交，Shift+Enter 换行，中文输入法确认候选词时不会触发提交。容器宽度不足 1024px 时侧栏改用抽屉，`compactBelow` 可调整这一阈值。

## 接管保存和渲染

下面的模块适用于支持 CSS 导入的构建工具。页面需包含 `<main id="workspace"></main>`。示例把写入与展示分开，接入后端时可以把 `save` 换成返回 Promise 的业务函数。

```js
import 'qoder-design-kit/workbench.css';
import 'qoder-design-kit/icons';
import 'qoder-design-kit/ui';
import { createWorkbench } from 'qoder-design-kit/workbench';

const key = 'observations-v1';
let notes = [];
try {
  const stored = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(stored)) notes = stored.filter(n => n && typeof n.text === 'string');
} catch { /* 读取失败时仍可编辑，提交时显示保存结果。 */ }

async function save(next) {
  localStorage.setItem(key, JSON.stringify(next));
}
function render(view) {
  const list = notes.filter(n => view.selected === -1 || n.book === view.selected);
  view.setEntries(list.map(n => n.text));
  view.status.textContent = `共 ${list.length} 条`;
}
const app = createWorkbench(document.querySelector('#workspace'), {
  title: '研究笔记', sections: ['随手记', '阅读摘录'], submitLabel: '保存笔记',
  onSelect(index, view) { render(view); },
  async onSubmit(text, view) {
    const next = [...notes, { text, book: Math.max(0, view.selected) }];
    await save(next);
    notes = next;
    if (view.root.isConnected) render(view);
  }
});
render(app);
// 组件卸载或路由离开时调用 app.destroy()。
```

- `onSubmit(text, view)` 接收已去掉首尾空白的文本。等待保存时会阻止重复提交，仍允许输入。成功后仅清空未改动的草稿。返回 `false` 可保留输入。抛错或 Promise 拒绝时显示失败提示，`view.root` 上的 `q:submit-error` 事件通过 `detail.error` 传递原因。
- `app.selected` 是从 0 开始的分组序号，`-1` 表示全部。用 `app.select(index)` 切换并通知 `onSelect(index, view)`。初始化时自行渲染一次。这里约定从“全部”提交时归入第一个分组。
- `app.setEntries(strings)` 按传入顺序展示纯文本，空数组恢复欢迎区。`app.setActivity(days, months)` 需要 371 项 `{ level, label }`，每项等级为 0 到 5 的整数。月份使用 `[起始列, 文字]`，列从 1 开始。先设置活动数据，再用 `app.setEntries(strings, { showActivity: true })` 同时展示记录和活动图。传入 `app.setActivity(null)` 可隐藏图表。
- `app.composer.setValue(text)` 填入草稿，`app.focus()` 聚焦输入区。不同容器可同时挂载，同一容器再次挂载会销毁旧实例。`app.destroy()` 可重复调用，会移除工作台、事件监听和尺寸观察器。宿主负责取消自己的网络请求。

## 独立控件与主题

只使用控件时加载 `kit.css`、`qoder-icons.js` 和 `qoder-ui.js`。在页面或局部容器加上 `q-ui` 可启用基础排版。

```html
<button type="button" class="q-switch" data-q-switch aria-checked="false" aria-label="自动保存"></button>
<div class="q-composer" data-chat-composer>
  <textarea class="q-composer__editor" data-q-composer-input aria-label="内容"></textarea>
  <button type="button" class="q-composer__send" data-q-composer-send>发送</button>
</div>
```

初始页面会自动绑定。动态插入后调用 `QSwitch.init(container)`、`QComposer.init(container)`，重复初始化不会重复触发。开关变化监听 `q:switch` 并读取 `event.detail.checked`。独立输入框提交时监听 `q:composer-submit`，可用 `event.preventDefault()` 保留内容。`QComposer.setRunning(el, true)` 将发送按钮切换为停止，接到 `q:composer-stop` 后由业务侧停止操作并传入 `false`。

`QTheme.set('mint-light')` 切换页面主题，`QTheme.toggle()` 在同一配色的亮暗模式间切换。`QTheme.set(id, { persist: false, animate: false })` 只更改本页且不播放过渡。监听 `document` 上的 `q:themechange` 可取得 `event.detail.theme`。指定 `?theme=forest-dark` 可覆盖页面初始配色。9 套主题的实际值见 [桌面令牌](tokens.json)，`dark` 与 `forest-dark` 使用同一组颜色。

## React 和 Vue

两种适配器都只依赖宿主框架和 `qoder-design-kit/style.css`。使用支持 JSX 或 Vue 单文件组件的构建工具，必要时将这个包的组件文件纳入转译。宿主负责保存受控值。默认尺寸为 32 × 20px，`size="sm"` 为 28 × 16px。

```jsx
import { useState } from 'react';
import 'qoder-design-kit/style.css';
import QSwitch from 'qoder-design-kit/react/QSwitch';

export function Autosave() {
  const [enabled, setEnabled] = useState(true);
  return <QSwitch aria-label="自动保存" checked={enabled} onCheckedChange={setEnabled} />;
}
```

```vue
<script setup>
import { ref } from 'vue';
import 'qoder-design-kit/style.css';
import QSwitch from 'qoder-design-kit/vue/QSwitch';
const enabled = ref(true);
</script>
<template><QSwitch aria-label="自动保存" v-model:checked="enabled" /></template>
```
