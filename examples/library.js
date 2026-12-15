(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const labels = { app: '应用开发', tool: '实用工具', design: '设计资源' };
  const icons = { app: 'book-2', tool: 'terminal-2', design: 'palette' };
  const key = 'songjian-projects-v1';
  const grid = $('.q-grid'),
    table = QPatterns.bindTable(grid);
  const state = $('#filter'),
    query = $('[data-q-filter]'),
    form = $('#details');
  const nav = [...document.querySelectorAll('[data-page]')];
  const names = Object.fromEntries(nav.map((btn) => [btn.dataset.page, btn.textContent.trim()]));
  for (const [key, label] of Object.entries(names)) $('#mobile').add(new Option(label, key));
  function node(tag, css, label) {
    const el = document.createElement(tag);
    if (css) el.className = css;
    if (label !== undefined) el.textContent = label;
    return el;
  }
  function icon(name, css = '') {
    const template = document.createElement('template');
    template.innerHTML = QIcon(name, css);
    return template.content.firstElementChild;
  }
  function glyph(kind) {
    const el = node('span', 'glyph ' + kind);
    el.append(icon(icons[kind]));
    return el;
  }
  function seed() {
    return [
      ['松间笔记', 'app', 0, '记录想法和读书摘录的本地 Markdown 编辑器。'],
      ['拾光 · 批量重命名', 'tool', 0, '整理照片和录音文件，支持自定义命名规则。'],
      ['湖畔配色集', 'design', 2, '整理界面色彩、字体与主题样本。'],
      ['木棉阅读器', 'app', 1],
      ['图标管理器', 'design', 0],
      ['剪贴板历史', 'tool', 2],
      ['本地专注计时器', 'app', 1],
      ['日志检索', 'tool', 2],
      ['数据看板', 'app', 1],
      ['排版与字体', 'design', 0],
      ['归档助手', 'tool', 2],
    ].map(([title, kind, s, memo = ''], i) => ({
      title,
      kind,
      memo,
      state: ['进行中', '计划中', '已完成'][s],
      star: i < 3,
      archive: i === 10,
      changed: Date.now() - [8, 46, 174, 1610, 3080, 6191, 8272, 14999, 24000, 36100, 54000][i] * 60000,
    }));
  }
  let items,
    view = 'all',
    editing = null,
    canWrite = true;
  function unavailable() {
    canWrite = false;
    $('#storage-failure').hidden = false;
    $('#storage').textContent = '仅本次使用，请导出备份';
  }
  try {
    const saved = localStorage.getItem(key);
    items = saved === null ? seed() : JSON.parse(saved);
    if (
      !Array.isArray(items) ||
      !items.every(
        (item) =>
          item &&
          Object.hasOwn(labels, item.kind) &&
          typeof item.title === 'string' &&
          Number.isFinite(item.changed) &&
          Number.isFinite(new Date(item.changed).getTime()) &&
          typeof item.state === 'string' &&
          typeof item.archive === 'boolean' &&
          typeof item.star === 'boolean'
      )
    )
      throw Error('Invalid data');
  } catch {
    items = seed();
    unavailable();
  }
  function save() {
    if (canWrite)
      try {
        localStorage.setItem(key, JSON.stringify(items));
      } catch {
        unavailable();
      }
  }
  function date(n) {
    const t = new Date(n);
    const d = new Date();
    const time = t.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    if (t.toDateString() === d.toDateString()) return '今天 ' + time;
    d.setDate(d.getDate() - 1);
    if (t.toDateString() === d.toDateString()) return '昨天 ' + time;
    return `${t.getMonth() + 1} 月 ${t.getDate()} 日`;
  }
  function matches(item, k) {
    return k === 'archive'
      ? item.archive
      : !item.archive && (k === 'all' || (k === 'star' ? item.star : item.kind === k));
  }
  function openEditor(item = null) {
    editing = item;
    $('#form-title').textContent = item ? '编辑项目' : '新建项目';
    $('#archive').hidden = !item;
    $('#archive').textContent = item?.archive ? '移出归档' : '归档';
    $('#edited').hidden = !item;
    if (item) {
      const stamp = new Date(item.changed);
      $('#edited').dateTime = stamp.toISOString();
      $('#edited').textContent = '最近编辑 · ' + stamp.toLocaleString('zh-CN');
    }
    const fields = form.elements;
    fields.title.value = item?.title || '';
    fields.kind.value = item?.kind || (Object.hasOwn(labels, view) ? view : 'app');
    fields.memo.value = item?.memo || '';
    fields.state.value = item?.state || '进行中';
    fields.star.checked = item?.star ?? view === 'star';
    $('#editor').showModal();
  }
  function itemButton(item, css) {
    const button = node('button', css);
    button.type = 'button';
    button.title = item.title;
    button.onclick = () => openEditor(item);
    return button;
  }
  function pin(item) {
    const b = itemButton(item, 'pin-card');
    const label = node('span', 'pin-label');
    const info = node('span', 'pin-info');
    info.append(node('b', '', item.title), node('small', '', labels[item.kind]));
    label.append(glyph(item.kind), info, icon('star-filled', 'q-icon--filled'));
    b.append(node('span', 'scene ' + item.kind), label);
    return b;
  }
  function row(item) {
    const tr = node('tr');
    tr.dataset.search = [item.title, labels[item.kind], item.memo, item.state].join(' ');
    tr.dataset.state = item.state;
    const title = itemButton(item, 'item-title');
    title.append(glyph(item.kind), node('span', '', item.title));
    const cell = node('td');
    cell.append(title);
    const status = node('td'),
      pill = node('span', 'state', item.state);
    pill.dataset.state = item.state;
    status.append(pill);
    const changed = node('td', 'changed', date(item.changed));
    changed.dataset.value = item.changed;
    const actions = node('td'),
      star = node('button', 'q-icon-btn q-icon-btn--ghost');
    star.setAttribute('aria-label', '收藏 ' + item.title);
    star.setAttribute('aria-pressed', String(item.star));
    star.append(icon('star-filled', item.star ? 'q-icon--filled' : ''));
    star.onclick = () => {
      item.star = !item.star;
      save();
      if (view === 'star') {
        render();
        query.focus();
        return;
      }
      star.setAttribute('aria-pressed', String(item.star));
      star.replaceChildren(icon('star-filled', item.star ? 'q-icon--filled' : ''));
      navigation();
    };
    actions.append(star);
    tr.append(cell, node('td', 'category', labels[item.kind]), status, changed, actions);
    return tr;
  }
  function navigation() {
    for (const button of nav) {
      const k = button.dataset.page;
      if (k === view) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
      button.querySelector('small').textContent = items.filter((item) => matches(item, k)).length;
    }
    $('#mobile').value = view;
    $('#location').textContent = $('#list-title').textContent = names[view];
    const active = items.filter((i) => !i.archive);
    const pins = active.filter((i) => i.star).slice(0, 3);
    $('#pins').hidden = view !== 'all' || !pins.length;
    $('.pin-strip').replaceChildren(...pins.map(pin));
    $('#recent').replaceChildren(
      ...active.slice(0, 3).map((item) => {
        const b = itemButton(item, '');
        b.append(icon('file-text'), node('span', '', item.title));
        return b;
      })
    );
  }
  function render() {
    items.sort((a, b) => b.changed - a.changed);
    navigation();
    $('tbody').replaceChildren(...items.filter((i) => matches(i, view)).map(row));
    table.refresh({ resetPage: true });
  }
  function changePage(key) {
    view = key;
    query.value = '';
    state.value = '';
    render();
    $('.desk').scrollTop = 0;
  }
  nav.forEach((btn) => (btn.onclick = () => changePage(btn.dataset.page)));
  $('#mobile').onchange = (e) => changePage(e.target.value);
  state.onchange = () => table.filter((row) => !state.value || row.dataset.state === state.value);
  $('#clear').onclick = () => {
    changePage('all');
    query.focus();
  };
  $('#add').onclick = () => openEditor();
  function commit(item) {
    item.changed = Date.now();
    save();
    $('#editor').close();
    changePage(matches(item, view) ? view : item.archive ? 'archive' : 'all');
    $('#add').focus({ preventScroll: true });
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const fields = form.elements;
    const item = editing ?? { archive: false };
    Object.assign(item, {
      title: fields.title.value.trim(),
      memo: fields.memo.value.trim(),
      kind: fields.kind.value,
      state: fields.state.value,
      star: fields.star.checked,
    });
    if (!editing) items.push(item);
    commit(item);
  };
  $('#archive').onclick = () => {
    editing.archive = !editing.archive;
    commit(editing);
  };
  $('#save-file').onclick =
    $('#export').onclick =
    $('#backup').onclick =
      () => {
        const a = node('a');
        a.download = 'songjian-projects.json';
        a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      };
  $('#appearance').onclick = $('#mobile-theme').onclick = () => {
    $('#palettes').replaceChildren(
      ...QTheme.list()
        .filter((t) => t.id !== 'dark')
        .map(({ id, label }) => {
          const b = node('button'),
            swatch = node('i');
          swatch.dataset.qTheme = id;
          const selected = id === QTheme.get() || (QTheme.get() === 'dark' && id === 'forest-dark');
          b.setAttribute('aria-pressed', String(selected));
          b.append(swatch, label);
          if (selected) b.append(icon('check'));
          b.onclick = () => {
            QTheme.set(id);
            $('#themes').close();
          };
          return b;
        })
    );
    $('#themes').showModal();
  };
  $('#help').onclick = () => $('#guide').showModal();
  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.isComposing &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !$('dialog[open]') &&
      !e.target.closest('input,textarea,select')
    ) {
      e.preventDefault();
      query.focus();
    }
  });
  render();
})();
