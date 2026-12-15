# 复用项目库里的交互

直接打开 [松间项目库](examples/library.html)，试用新建、编辑、收藏、归档、搜索与导出。复制页面时一并保留同目录的 `library.js`、`library.css`、`landscapes.webp` 和上级的 `assets/`。目录中的 `component-table`、`component-split`、`component-timeline`、`component-snippet`、`component-disclosure` 可分别导出。

静态 HTML 加载 `assets/css/kit.css` 与普通脚本 `assets/js/patterns.js`。模块项目可使用下面的导入方式。

```js
import 'qoder-design-kit/style.css';
import { bindTable, bindSplit, bindCopy, enhance } from 'qoder-design-kit/patterns';
```

脚本自动绑定初始页面。动态插入 DOM 后调用 `enhance(container)`，普通脚本使用 `QPatterns.enhance(container)`。同一节点多次绑定返回已有实例。用 `destroy()` 解除单个实例的事件和尺寸观察器。以下示例应放在 `.q-ui` 容器内。

## 数据表

```html
<div class="q-grid" data-q-table data-page-size="7">
  <label class="q-searchbox">搜索<input type="search" data-q-filter></label>
  <div class="q-grid__viewport">
    <table aria-label="文件统计">
      <thead><tr>
        <th><input type="checkbox" data-q-all aria-label="选择当前页"></th>
        <th><button type="button" data-q-sort>项目</button></th>
        <th><button type="button" data-q-sort="number">文件数</button></th>
      </tr></thead>
      <tbody><tr data-state="active">
        <td><input type="checkbox" data-q-row aria-label="选择松间笔记"></td>
        <td>松间笔记</td><td data-value="12">12 个</td>
      </tr></tbody>
    </table>
    <p data-q-empty hidden>没有匹配的项目</p>
  </div>
  <div class="q-grid__footer">
    <span role="status" data-q-count></span>
    <button type="button" data-q-prev>上一页</button>
    <button type="button" data-q-next>下一页</button>
  </div>
</div>
```

- `bindTable(root)` 绑定一个有 `tbody` 的表格。筛选默认使用行文本，行上的 `data-search` 可提供额外字段并替代文本。排序使用单元格文本或 `data-value`，数字列应给出纯数值。表头按实际列顺序对齐。
- `table.filter(row => row.dataset.state === 'active')` 可叠加自定义条件，`table.filter(null)` 清除条件。插入或移除行后调用 `table.refresh({ resetPage: true })`。`table.visible` 返回当前页行节点，`table.selected` 返回所有已选行。全选只操作当前页可用行，翻页保留勾选。替换节点时由宿主恢复业务状态。
- `q:table` 的 `detail` 含 `page`、`pages`、`total` 和 `visible`。勾选后的 `q:selection` 提供 `detail.rows`。事件向上冒泡。筛选和排序都在本地 DOM 上进行，适合中小型数据集。
- 桌面表头高 36px、行高 40px、搜索框高 32px。展示页可加 `q-grid--web`、`q-searchbox--web` 增大字号和间距。

## 侧栏分隔条

```html
<div class="q-split" data-q-split data-width="234" data-min="194" data-max="340" data-keep="580">
  <aside id="library-nav">收藏项目</aside>
  <div role="separator" tabindex="0" aria-orientation="vertical" aria-label="侧栏宽度" aria-controls="library-nav"></div>
  <section>项目清单</section>
</div>
```

拖动或按左右方向键调整，按住 Shift 每次移动 40px，默认 8px。Home 与 End 到达两端，Enter 或双击恢复初始宽度。`data-keep` 优先为第二栏保留空间，父容器缩小时可暂时压缩第一栏，恢复后记住用户设定。`bindSplit(root)` 返回的实例支持 `.set(px)`、`.width`，监听 `q:split` 读取 `detail.width`。手机布局参见 `examples/library.css`。

## 代码复制、时间线和折叠详情

```html
<div class="q-snippet" data-q-snippet>
  <code>cargo run --offline --example preview</code><span role="status"></span>
  <button type="button" data-q-copy>复制</button>
</div>
<ol class="q-timeline"><li><time datetime="2026-12-15">12 月 15 日</time><p>项目已归档</p></li></ol>
<details class="q-disclosure"><summary>更多信息</summary><p>归档后可恢复。</p></details>
```

`bindCopy(root)` 优先使用剪贴板 API。写入受限时尝试系统复制，失败则保留选中的文本供手动复制。`q:copy` 返回 `detail.ok` 和 `detail.text`。时间线与折叠详情使用语义化 HTML 和 CSS。

## 项目库数据

按 `/` 聚焦搜索框，按 Esc 关闭弹窗。数据以 JSON 数组写入 `localStorage` 的 `songjian-projects-v1`，包含 `title`、`kind`、`state`、`memo`、`star`、`archive` 和毫秒时间戳 `changed`。默认项目由 `seed()` 生成。导出包括已归档项目。浏览器拒绝存储或旧数据无效时，页面保留内存副本并提示导出。示例未提供导入、云同步或多标签冲突处理。要长期保存到本机文件，可在宿主中替换读取和 `save()` 逻辑。
