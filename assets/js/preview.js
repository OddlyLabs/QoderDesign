/* Shared offline preview for index.html and web.html. The installed kit has no dependency on this file. */
(() => {
  'use strict';
  const root = document.querySelector('[data-q-workbench]');
  const embedded = root.classList.contains('qw-product');
  const html = document.documentElement;
  if (!embedded && new URLSearchParams(location.search).get('platform') === 'win32') html.dataset.platform = 'win32';
  // A preview inside the catalog must never open a second catalog inside itself.
  const navigate = path => { window.top.location.href = new URL(path, location.href).href; };
  const icon = name => window.QIcon(name);
  const projectNames = ['Qoder Website Refresh', 'qoder-web', 'qoder-mobile'];
  const tasks = [[], ['更新落地页文案', '修复移动端导航菜单'], ['调整移动端主题']];
  const devices = ['本机', '云端', 'Mac mini', 'Windows PC'];
  const projects = [projectNames, ['cloud-studio', 'docs'], ['Desktop', 'qoder-mobile'], ['QoderDesign', 'Atlas']];
  const dockItems = ['新的任务', '首页', 'Bot', '讨论', '项目', '需要你', '扩展', '更多'];
  const search = [
    ['palette', '颜色、字体与主题', '基础', 'catalog.html#foundations'],
    ['layout-grid', '可复用组件目录', '组件', 'catalog.html#components'],
    ['adjustments', '开关 Switch', '组件', 'catalog.html#component-switch'],
    ['window-maximize', '页面与产品界面', '示例', 'catalog.html#surfaces'],
    ['database', '项目库 · 表格与分栏', '示例', 'examples/library.html'],
    ['book-2', '松间笔记工作台', '示例', 'examples/workbench.html'],
    ['book-2', '将样式系统接入项目', '指南', 'INTEGRATION.md'],
    ['browser', embedded ? '全屏工作台' : '官网风格预览', '页面', embedded ? 'index.html' : 'web.html']
  ];
  function menu(name, label, choices, left = '', className = '') {
    return `<div class="qwb-menu ${className}">
      <button type="button" class="qwb-choice" aria-controls="qwb-${name}" data-q-menu-trigger aria-label="${label}，当前为 ${choices[0]}">
        ${left}<span data-choice>${choices[0]}</span>${icon('chevron-down')}
      </button>
      <div id="qwb-${name}" class="q-menu q-menu--sm" role="menu" aria-label="${label}" hidden>
        ${choices.map((item, i) => `<button class="q-menu__item ${i ? '' : 'q-menu__item--checked'}" type="button" role="menuitemradio" aria-checked="${!i}" data-value="${item}">${item}</button>`).join('')}
      </div>
    </div>`;
  }
  const dock = dockItems.map((name, i) => `<button class="qwb-dock-button" type="button" data-dock="${i}" aria-label="${name}" data-q-tooltip="${name}" data-q-tooltip-placement="right" ${i === 1 ? 'aria-current="page"' : ''}>
    <span class="qdk-dock-icon" aria-hidden="true"></span></button>`).join('');
  const theme = `<button type="button" class="qwb-icon" data-q-theme-toggle aria-label="切换主题">${icon('moon')}</button>`;
  const title = embedded ? 'h2' : 'h1';
  root.innerHTML = `
    <nav class="qwb-dock" aria-label="切换工作面">
      ${dock}<span class="qwb-divider"></span>
      <button type="button" class="qwb-dock-button" data-dock="8" aria-label="查看活动" data-q-tooltip="查看活动" data-q-tooltip-placement="right">${icon('chart-bar')}</button>
      <button type="button" class="qwb-dock-button" data-dock="9" aria-label="显示偏好" data-q-tooltip="显示偏好" data-q-tooltip-placement="right"><span class="qwb-avatar">Q</span></button>
    </nav>
    <div class="qwb-window">
      <header class="q-titlebar qwb-header" aria-label="工作台标题栏">
        ${embedded ? '<div class="qwb-lights" aria-hidden="true"><i></i><i></i><i></i></div>' : ''}
        <button class="qwb-icon" type="button" data-q-sidebar-toggle aria-expanded="true" aria-controls="qwb-side" aria-label="收起侧边栏">${icon('layout-sidebar-left-collapse')}</button>
        ${embedded ? `<button class="qwb-icon" type="button" data-nav="-1" aria-label="上一个任务" disabled>${icon('arrow-left')}</button><button class="qwb-icon" type="button" data-nav="1" aria-label="下一个任务" disabled>${icon('arrow-right')}</button>` : `<span class="qwb-brand">Qoder</span><span class="qwb-version">0.6.9</span>`}
        <div class="qwb-links">
          <button class="qwb-icon qwb-quick-search" type="button" data-q-command-open aria-label="搜索组件与页面">${icon('search')}</button>
          ${embedded ? ['底部', '右侧'].map((label, i) => `<button type="button" class="qwb-icon" data-panel="${i}" aria-label="切换${label}面板" aria-expanded="false" aria-controls="qwb-extra-${i}">
            <svg class="q-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1"/><path fill="currentColor" stroke="none" d="${i ? 'M15 8h3v8h-3z' : 'M6 14h12v2H6z'}"/></svg>
          </button>`).join('') : ''}
          ${embedded ? '' : `${theme}<button type="button" class="qwb-link qwb-platform" data-platform-switch></button><a class="qwb-link qwb-web" href="web.html">官网风格</a><a class="qwb-link" href="catalog.html">组件与样式 ${icon('external-link')}</a>`}
        </div>
      </header>
      <div class="qwb-scrim" hidden></div>
      <aside class="qwb-sidebar" id="qwb-side" aria-label="工作区导航">
        <button class="qwb-icon qwb-close" type="button" aria-label="关闭工作区导航" data-qwb-close>${icon('x')}</button>
        <nav class="qwb-primary" aria-label="会话">
          <button class="qwb-row" type="button" data-q-new-task>${icon('plus')}新任务<kbd>Ctrl N</kbd></button>
          <button class="qwb-row" type="button" data-q-command-open>${icon('search')}搜索<kbd>Ctrl K</kbd></button>
        </nav>
        <div class="qwb-devices" role="group" aria-label="设备">
          ${devices.map((name, i) => `<button class="qwb-device" type="button" data-device="${i}" aria-label="${name}" aria-pressed="${!i}" data-q-tooltip="${name}"><img width="24" height="24" src="assets/web-demo/device-${i}.svg" alt=""></button>`).join('')}
        </div>
        <div class="qwb-projects">
          <button class="qwb-group" type="button" aria-controls="qwb-project-list" aria-expanded="true"><span>本机工作区</span>${icon('chevron-down')}</button>
          <div id="qwb-project-list" class="qwb-folders"></div>
          <section class="qdk-recent" hidden>
            <h2>当前页面的任务</h2>
            <nav aria-label="任务记录"></nav>
          </section>
        </div>
        <div class="qwb-footer">
          <button type="button" class="qwb-row" data-dock="10">${icon('clock')}自动化</button>
          ${embedded ? '' : `<button class="qwb-row" type="button" data-q-theme-toggle>${icon('moon')}<span data-q-theme-label>森林亮色</span></button>`}
        </div>
      </aside>
      <section class="qwb-panel" aria-label="新任务">
        <div class="qwb-scroll">
          <div class="qwb-home">
            <div class="qwb-greeting">
              <button type="button" class="qwb-art" data-inspire aria-label="苹果树下的灵感，点击填入提示" data-q-tooltip="1666 年，牛顿从一颗苹果想到万有引力。点击填入灵感。">
                <span class="qdk-card"></span><span class="qdk-tree"></span><span class="qdk-year" aria-hidden="true"></span>
                <span class="qdk-stamp-copy" aria-hidden="true"></span><span class="qdk-stamp"></span>
              </button>
              <${title}>不止于编程</${title}>
              <div class="qwb-prompt">用 ${menu('agent', '切换执行者', ['Qoder', '设计助手', '代码助手'])} 创造了不起的事物</div>
            </div>
            <section class="qwb-activity" aria-label="活跃对话">
              <h3>会话</h3><div class="qwb-activity-body"><div class="qwb-surface" data-q-activity></div></div>
            </section>
          </div>
          <div class="qwb-thread" data-q-demo-conversation hidden role="log" aria-label="本地演示消息"></div>
        </div>
        <div class="qwb-bottom">
          <form class="qwb-composer" data-q-composer data-qw-composer>
            <div class="qwb-files" hidden></div>
            <textarea rows="2" data-q-composer-input aria-label="任务描述" placeholder="一切从这里开始…"></textarea>
            <div class="qwb-toolbar">
              <button class="qwb-icon qwb-add" type="button" aria-label="添加任务提示" data-dock="11">${icon('plus')}</button>
              <button class="qwb-icon" type="button" aria-label="添加附件" data-attach>${icon('paperclip')}</button>
              <input type="file" multiple hidden>
              ${menu('permission', '授权方式', ['每次询问', '只读', '自动批准'], icon('shield-check'), 'qwb-permission q-select--up')}
              <div class="qwb-space"></div>
              ${menu('model', '选择模型', ['Qwen4-Max', 'Auto', 'Qwen Plus'], icon('sparkles-2'), 'qwb-model q-select--up')}
              <button class="qwb-icon qwb-voice" type="button" aria-label="语音输入说明" data-dock="12">${icon('microphone')}</button>
              <button class="qwb-icon qwb-send" type="submit" data-q-composer-send aria-label="发送" disabled>${icon('arrow-up')}</button>
            </div>
          </form>
          ${menu('workspace', '指定工作区', ['不指定工作区', ...new Set(projects.flat())], icon('folder'), 'qwb-workspace q-select--up')}
        </div>
        ${embedded ? `<section class="qdk-extra qdk-bottom" id="qwb-extra-0" aria-label="任务记录" hidden>
          <header>任务记录<button type="button" class="qwb-icon" data-close-panel="0" aria-label="关闭底部面板">${icon('x')}</button></header>
          <div class="qdk-log" role="log"><p>本地工作台已就绪</p></div>
        </section><aside class="qdk-extra qdk-right" id="qwb-extra-1" aria-label="工作区详情" hidden>
          <header>工作区<button type="button" class="qwb-icon" data-close-panel="1" aria-label="关闭右侧面板">${icon('x')}</button></header>
          ${projectNames.map(name => `<button type="button" class="qwb-row" data-project="${name}">${icon('folder')}${name}</button>`).join('')}
        </aside>` : ''}
      </section>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="command-palette" class="q-dialog q-command-dialog" aria-label="搜索组件与页面" closedby="any">
      <div class="q-dialog__panel">
        <div class="q-command__search">${icon('search')}<input type="search" data-q-command-input data-q-search-input placeholder="搜索组件、令牌与示例…" aria-label="搜索组件、令牌与示例" autocomplete="off"><button class="q-kbd" type="button" data-q-dialog-close aria-label="关闭搜索">Esc</button></div>
        <div class="q-command__body">
          ${search.map(([glyph, name, group, url]) => `<button type="button" class="q-command__item" data-q-search-item data-command="navigate" data-url="${url}">${icon(glyph)}<span class="q-command__item-label">${name}</span><span class="q-command__item-meta">${group}</span></button>`).join('')}
          <p class="q-command__empty" data-q-search-empty hidden>没有找到匹配的内容。</p>
        </div>
        <div class="q-command__footer"><span>↑ ↓ 浏览</span><span><kbd class="q-kbd">Enter</kbd> 打开</span><span class="q-command__footer-brand">QODER DESIGN KIT</span></div>
      </div>
    </dialog>
    <dialog id="qwb-options" class="q-dialog q-dialog--sm" aria-labelledby="qwb-options-title" closedby="any">
      <div class="q-dialog__panel">
        <button class="q-dialog__close q-icon-btn q-icon-btn--ghost" type="button" data-q-dialog-close aria-label="关闭">${icon('x')}</button>
        <h2 class="q-dialog__title" id="qwb-options-title"></h2><div class="qdk-options"></div>
      </div>
    </dialog>`);
  const $ = selector => root.querySelector(selector);
  const sidebar = window.QWorkbench.bindSidebar(root);
  const sample = window.QWebActivity;
  const days = [...sample.levels].map((level, i) => ({ level: +level, label: `${sample.dates[i]} · ${sample.counts[i]} 个对话` }));
  window.QWorkbench.renderActivity($('[data-q-activity]'), days, sample.months.map(([col, month]) => [col, month + '月']));
  const form = $('[data-q-composer]');
  const input = $('textarea');
  const composer = window.QWorkbench.bindComposer(form);
  const file = $('input[type=file]');
  const files = $('.qwb-files');
  const thread = $('.qwb-thread');
  const home = $('.qwb-home');
  const scroll = $('.qwb-scroll');
  const options = document.querySelector('#qwb-options');
  // Sessions are page-local. Only attachment names are needed for this demo.
  const recent = $('.qdk-recent');
  const choices = [...root.querySelectorAll('.qwb-choice')];
  function newTask(draft = '') {
    return { draft, messages: [], attachments: [], choices: choices.map(btn => btn.querySelector('[data-choice]').textContent) };
  }
  const sessions = [newTask()];
  let cursor = 0;
  function renderHistory() {
    const rows = [];
    sessions.forEach(({ messages, draft, attachments }, index) => {
      const label = messages[0]?.text || draft.trim() || attachments.join('、');
      if (!label) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'qwb-row';
      button.dataset.session = index;
      if (index === cursor) button.setAttribute('aria-current', 'page');
      const caption = document.createElement('span');
      caption.textContent = (messages.length ? '' : '草稿 · ') + label;
      button.title = caption.textContent;
      button.append(caption);
      rows.push(button);
    });
    recent.hidden = !rows.length;
    recent.querySelector('nav').replaceChildren(...rows.reverse());
    root.querySelectorAll('[data-nav]').forEach(button => {
      button.disabled = !sessions[cursor + Number(button.dataset.nav)];
    });
  }
  function bubble({ text, attachments }) {
    const item = document.createElement('p');
    item.className = 'q-demo-bubble';
    item.textContent = text;
    if (attachments.length) item.append(document.createElement('br'), '附件 · ' + attachments.join('、'));
    return item;
  }
  function openTask(index, draft = '') {
    sidebar.dismiss();
    const previous = sessions[cursor];
    previous.draft = input.value;
    previous.choices = choices.map(btn => btn.querySelector('[data-choice]').textContent);
    if (index === undefined) {
      if (!previous.draft.trim() && !previous.attachments.length && !previous.messages.length) {
        previous.draft = draft;
        index = cursor;
      } else {
        index = sessions.push(newTask(draft)) - 1;
      }
    }
    cursor = index;
    const task = sessions[cursor];
    choices.forEach((btn, i) => choose(btn, task.choices[i]));
    thread.replaceChildren(...task.messages.map(bubble));
    thread.hidden = !task.messages.length;
    home.hidden = !thread.hidden;
    scroll.scrollTop = thread.hidden ? 0 : scroll.scrollHeight;
    document.querySelector('.q-feedback')?.remove();
    composer.setValue(task.draft);
    renderAttachments();
    renderHistory();
    input.focus();
  }
  function fill(text) { openTask(undefined, text); }
  function reset() { openTask(); }
  function listProjects(index) {
    $('.qwb-group span').textContent = devices[index] + '工作区';
    $('.qwb-folders').innerHTML = projects[index].map((name, i) => {
      const children = index === 0 ? tasks[i] : [];
      const expanded = i === 1 && !!children.length;
      return `<section><button type="button" class="qwb-row qwb-folder" ${children.length ? `aria-expanded="${expanded}"` : `data-project="${name}"`}>${icon(expanded ? 'folder-open' : 'folder')}<span>${name}</span></button>
        <div ${expanded ? '' : 'hidden'}>${children.map(task => `<button type="button" class="qwb-row qwb-task" data-q-prompt="${task}" data-workspace="${name}">${task}</button>`).join('')}</div></section>`;
    }).join('');
  }
  listProjects(0);
  function choose(trigger, value) {
    const menu = document.getElementById(trigger.getAttribute('aria-controls'));
    const name = menu.getAttribute('aria-label');
    trigger.querySelector('[data-choice]').textContent = value;
    trigger.setAttribute('aria-label', name + '，当前为 ' + value);
    for (const item of menu.children) {
      const selected = item.dataset.value === value;
      item.setAttribute('aria-checked', String(selected));
      item.classList.toggle('q-menu__item--checked', selected);
    }
  }
  root.addEventListener('q:menu-select', event => choose(event.target, event.detail.value));
  document.addEventListener('q:command', event => {
    if (event.detail.command !== 'navigate') return;
    event.preventDefault();
    navigate(event.detail.item.dataset.url);
  });
  function showOptions(title, actions, intro = '') {
    sidebar.dismiss();
    options.querySelector('h2').textContent = title;
    const list = options.querySelector('.qdk-options');
    list.replaceChildren();
    if (intro) {
      const copy = document.createElement('p');
      copy.className = 'q-dialog__description';
      copy.textContent = intro;
      list.append(copy);
    }
    for (const [label, run] of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'qwb-row';
      button.textContent = label;
      button.addEventListener('click', () => { options.close(); run(); });
      list.append(button);
    }
    options.showModal();
  }
  const platform = root.querySelector('[data-platform-switch]');
  function platformLabel() {
    const isLinux = html.dataset.platform === 'linux';
    platform.textContent = isLinux ? 'Linux' : 'Windows';
    platform.title = `切换到${isLinux ? ' Windows' : ' Linux'} 外壳`;
    platform.setAttribute('aria-label', `${platform.textContent} · ${platform.title}`);
  }
  if (platform) {
    platformLabel();
    platform.addEventListener('click', () => {
      html.dataset.platform = html.dataset.platform === 'linux' ? 'win32' : 'linux';
      platformLabel();
      const url = new URL(location.href);
      url.searchParams.set('platform', html.dataset.platform);
      try { history.replaceState(null, '', url); } catch { /* Local file URLs can be immutable. */ }
    });
  }
  function pickWorkspace(name) {
    const slot = $('.qwb-workspace .qwb-choice');
    choose(slot, name);
    if ($('#qwb-extra-1:not([hidden])')) togglePanel('1');
    sidebar.dismiss();
    input.focus();
  }
  const prompts = labels => labels.map(label => [label, () => fill(label)]);
  const go = path => () => navigate(path);
  const actions = [
    reset, reset,
    () => showOptions('选择 Bot', ['Qoder', '设计助手', '代码助手'].map(name => [name, () => choose($('.qwb-prompt .qwb-choice'), name)])),
    () => showOptions('讨论', prompts(['一起审阅最新的界面设计', '帮我整理本周的项目进展'])),
    () => showOptions('项目', projectNames.map(name => [name, () => pickWorkspace(name)])),
    () => showOptions('需要你', prompts(tasks[1]), '选择一个待处理的示例任务。'),
    () => showOptions('扩展', [['项目库模板', go('examples/library.html')], ['组件目录', go('catalog.html#components')], ['图标库', go('catalog.html#icons')], ['接入指南', go('INTEGRATION.md')]]),
    () => showOptions('更多', [['打开独立工作台', go('index.html')], ['官网风格预览', go('web.html')], ['设计令牌', go('catalog.html#foundations')], ['应用示例', go('examples/starter.html')]]),
    () => showOptions('活动概览', [['知道了', () => {}]], `过去 53 周共 ${sample.counts.reduce((a, b) => a + b, 0)} 个对话。数据来自官网公开演示。`),
    () => showOptions('显示偏好', [['切换明暗主题', () => window.QTheme.toggle()], ['所有主题', go('catalog.html#themes')]]),
    () => showOptions('自动化', prompts(['每天整理代码变更摘要', '每周汇总设计反馈']), '选择任务模板以填入输入框。本地演示不会创建定时任务。'),
    () => showOptions('添加任务提示', prompts(['从需求整理出页面结构与交互流程', '检查设计稿的间距、配色与字体', '为当前项目创建可复用的主题'])) ,
    () => showOptions('语音输入', [['使用键盘输入', () => input.focus()]], '离线预览不访问麦克风。可使用系统听写将语音转换成文字。')
  ];
  function togglePanel(id) {
    const panel = $('#qwb-extra-' + id);
    const trigger = $('[data-panel="' + id + '"]');
    panel.hidden = !panel.hidden;
    trigger.setAttribute('aria-expanded', String(!panel.hidden));
    if (panel.hidden) trigger.focus({ preventScroll: true });
    else panel.querySelector('button').focus({ preventScroll: true });
  }
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const panel = event.target.closest('.qdk-extra');
    if (panel) togglePanel(panel.id.slice(-1));
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { dock, device, nav, qPrompt, project } = button.dataset;
    if (dock !== undefined) actions[dock]();
    const panel = button.dataset.panel ?? button.dataset.closePanel;
    if (panel !== undefined) togglePanel(panel);
    if (device !== undefined) {
      for (const other of root.querySelectorAll('[data-device]')) other.setAttribute('aria-pressed', String(other === button));
      listProjects(+device);
      $('.qwb-group').setAttribute('aria-expanded', 'true');
      $('.qwb-folders').hidden = false;
    }
    if (nav !== undefined) openTask(cursor + Number(nav));
    if (button.dataset.session !== undefined) openTask(Number(button.dataset.session));
    if (project) pickWorkspace(project);
    if (qPrompt) {
      fill(qPrompt);
      pickWorkspace(button.dataset.workspace);
    }
    if (button.matches('[data-q-new-task]')) reset();
    if (button.matches('[data-inspire]')) fill('从生活中一个不起眼的细节，构思一个有用的小工具。');
    if (button.matches('[data-attach]')) file.click();
    if (button.matches('[data-q-command-open]')) sidebar.dismiss();
    if (button.matches('.qwb-group, .qwb-folder[aria-expanded]')) {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      button.nextElementSibling.hidden = expanded;
      if (button.matches('.qwb-folder')) button.querySelector('use').setAttribute('href', expanded ? '#q-i-folder' : '#q-i-folder-open');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey) || document.querySelector('dialog[open]')) return;
    if (event.key.toLowerCase() === 'n') { event.preventDefault(); reset(); }
    if (event.key.toLowerCase() === 'k') sidebar.dismiss();
  });
  function renderAttachments() {
    const task = sessions[cursor];
    files.hidden = !task.attachments.length;
    files.replaceChildren();
    if (files.hidden) return;
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.textContent = task.attachments.join('、') + ' ×';
    clear.setAttribute('aria-label', '移除附件 ' + task.attachments.join('、'));
    clear.addEventListener('click', () => {
      task.attachments = [];
      renderAttachments();
      input.focus();
    });
    files.append(clear);
  }
  file.addEventListener('change', () => {
    if (!file.files.length) return;
    sessions[cursor].attachments = Array.from(file.files, file => file.name);
    file.value = '';
    renderAttachments();
  });
  form.addEventListener('q:composer-submit', event => {
    const { value } = event.detail;
    if (embedded) {
      const log = $('.qdk-log');
      const entry = document.createElement('p');
      entry.textContent = '已添加任务 · ' + value;
      log.prepend(entry);
    }
    const task = sessions[cursor];
    const message = { text: value, attachments: task.attachments };
    task.messages.push(message);
    task.attachments = [];
    task.draft = '';
    thread.append(bubble(message));
    home.hidden = true;
    thread.hidden = false;
    scroll.scrollTop = scroll.scrollHeight;
    renderHistory();
    renderAttachments();
    document.querySelector('.q-feedback')?.remove();
    const status = document.createElement('div');
    status.className = 'q-feedback';
    status.role = 'status';
    status.textContent = '本地演示，消息和附件没有发送到网络。';
    document.body.append(status);
    setTimeout(() => status.remove(), 3500);
  });
})();
