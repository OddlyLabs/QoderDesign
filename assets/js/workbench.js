/* Portable workbench interactions. No application data, brand assets or network calls. */
(() => {
  'use strict';
  function renderActivity(container, days, months = []) {
    if (!container || days.length !== 53 * 7) throw new RangeError('Expected a container and 53 weeks of activity.');
    const chart = document.createElement('div');
    chart.className = 'qwb-grid';
    chart.setAttribute('role', 'group');
    chart.setAttribute('aria-label', '每日活动，使用方向键浏览');
    const cells = days.map(({ level, label }, index) => {
      if (!Number.isInteger(level) || level < 0 || level > 5) throw new RangeError('Activity level must be 0–5.');
      const cell = document.createElement('span');
      cell.className = 'qwb-cell q-activity__cell qw-activity-cell';
      cell.dataset.level = String(level);
      cell.tabIndex = index ? -1 : 0;
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', label);
      chart.append(cell);
      return cell;
    });
    const labels = document.createElement('div');
    labels.className = 'qwb-months';
    labels.setAttribute('aria-hidden', 'true');
    for (const [column, text] of months) {
      const label = document.createElement('span');
      label.style.gridColumnStart = String(column);
      label.textContent = text;
      labels.append(label);
    }
    const status = document.createElement('span');
    status.className = 'qwb-day-caption';
    status.hidden = true;
    container.replaceChildren(chart, labels, status);
    let current = 0;
    const show = event => {
      if (!event.target.matches('.qwb-cell')) return;
      status.textContent = event.target.getAttribute('aria-label');
      status.hidden = false;
    };
    chart.addEventListener('pointerover', show);
    chart.addEventListener('focusin', event => {
      const index = cells.indexOf(event.target);
      if (index < 0) return;
      cells[current].tabIndex = -1;
      current = index;
      cells[current].tabIndex = 0;
      show(event);
    });
    chart.addEventListener('pointerleave', () => {
      if (!chart.contains(document.activeElement)) status.hidden = true;
    });
    chart.addEventListener('focusout', () => { status.hidden = true; });
    chart.addEventListener('keydown', event => {
      const offsets = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1, Home: -current, End: cells.length - 1 - current };
      if (event.key === 'Escape') status.hidden = true;
      if (!Object.hasOwn(offsets, event.key)) return;
      event.preventDefault();
      cells[current + offsets[event.key]]?.focus({ preventScroll: true });
    });
  }

  function bindSidebar(root, { compactBelow = 1024 } = {}) {
    const toggle = root.querySelector('[data-q-sidebar-toggle]');
    const side = root.querySelector('.qwb-sidebar');
    const panel = root.querySelector('.qwb-panel');
    const dock = root.querySelector('.qwb-dock');
    const scrim = root.querySelector('.qwb-scrim');
    const close = root.querySelector('[data-qwb-close]');
    const events = new AbortController();
    const options = { signal: events.signal };
    let compact, expanded = true, drawer = false;
    function sync() {
      const visible = compact ? drawer : expanded;
      root.classList.toggle('is-compact', compact);
      root.classList.toggle('is-collapsed', !visible);
      root.classList.toggle('is-drawer', drawer);
      side.inert = !visible;
      panel.inert = drawer;
      if (dock) dock.inert = drawer;
      if (scrim) scrim.hidden = !drawer;
      toggle.setAttribute('aria-expanded', String(visible));
      toggle.setAttribute('aria-label', visible ? '收起侧边栏' : '展开侧边栏');
      toggle.querySelector('use')?.setAttribute('href', visible ? '#q-i-layout-sidebar-left-collapse' : '#q-i-layout-sidebar-left-expand');
    }
    const resize = () => {
      // Leave room for the rail, sidebar, panel gutters and a 640px activity grid.
      const narrow = root.clientWidth < compactBelow;
      if (compact === narrow) return;
      compact = narrow;
      drawer = false;
      sync();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    resize();
    function dismiss() {
      if (!drawer) return;
      drawer = false;
      sync();
      toggle.focus({ preventScroll: true });
    }
    toggle.addEventListener('click', () => {
      if (compact) drawer = !drawer;
      else expanded = !expanded;
      sync();
      if (drawer) close?.focus({ preventScroll: true });
    }, options);
    close?.addEventListener('click', dismiss, options);
    scrim?.addEventListener('click', dismiss, options);
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drawer && !event.defaultPrevented) {
        event.preventDefault();
        dismiss();
      }
    }, options);
    root.addEventListener('focusout', event => {
      if (drawer && event.relatedTarget && !root.contains(event.relatedTarget)) {
        drawer = false;
        sync();
      }
    }, options);
    return { dismiss, destroy() {
      observer.disconnect();
      events.abort();
      compact = drawer = false;
      expanded = true;
      sync();
    } };
  }

  // Keep native form semantics, including IME confirmation and Shift+Enter.
  function bindComposer(form) {
    const input = form.querySelector('[data-q-composer-input]');
    const send = form.querySelector('[data-q-composer-send]');
    const controller = new AbortController();
    const options = { signal: controller.signal };
    function sync() { send.disabled = form.getAttribute('aria-busy') === 'true' || !input.value.trim(); }
    function setValue(value) { input.value = value; sync(); }
    input.addEventListener('input', sync, options);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
      event.preventDefault();
      if (!send.disabled) form.requestSubmit(send);
    }, options);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value || send.disabled) return;
      const accepted = form.dispatchEvent(new CustomEvent('q:composer-submit', {
        bubbles: true, cancelable: true, detail: { value, composer: form, input }
      }));
      if (accepted) setValue('');
      input.focus({ preventScroll: true });
    }, options);
    form.addEventListener('reset', () => queueMicrotask(sync), options);
    sync();
    return { setValue, sync, destroy() { controller.abort(); } };
  }
  // Classic scripts and ESM can evaluate this file separately on the same page.
  const instanceKey = Symbol.for('qoder-design-kit.workbench');
  let nextId = 0;

  /** Mount a standalone desktop surface. All caller-supplied strings are text. */
  function createWorkbench(host, {
    title = '工作台', heading = '今天从哪里开始？', description = '', placeholder = '输入内容…',
    writeLabel = '开始输入', submitLabel = '发送', activityLabel = '最近活动',
    sections = [], sectionLabel = '分组', allLabel = '全部', compactBelow, onSelect, onSubmit
  } = {}) {
    if (!(host instanceof HTMLElement)) throw new TypeError('Expected a workbench container.');
    if (!Array.isArray(sections)) throw new TypeError('Expected an array of section labels.');
    const icon = globalThis.QIcon;
    if (!icon) throw new Error('Load qoder-design-kit/icons before createWorkbench().');
    host[instanceKey]?.destroy();
    const root = document.createElement('section');
    root.className = 'qwb q-ui qwb-app';
    root.setAttribute('aria-label', title);
    const $ = selector => root.querySelector(selector);
    let id;
    do { id = 'qwb-shelf-' + (++nextId); } while (document.getElementById(id));
    root.innerHTML = `
      <nav class="qwb-dock" aria-label="工具">
        <button type="button" class="qwb-dock-button" data-write>${icon('plus')}</button>
        <button type="button" class="qwb-dock-button" data-all>${icon('book-2')}</button>
      </nav>
      <div class="qwb-window">
        <header class="q-titlebar qwb-header">
          <button type="button" class="qwb-icon" data-q-sidebar-toggle aria-controls="${id}">${icon('layout-sidebar-left-collapse')}</button>
          <span class="qwb-app-title"></span>
          <div class="qwb-links"><button type="button" class="qwb-icon" data-wb-theme aria-label="切换主题">${icon('moon')}</button></div>
        </header>
        <div class="qwb-scrim" hidden></div>
        <aside class="qwb-sidebar" id="${id}">
          <button type="button" class="qwb-icon qwb-close" data-qwb-close aria-label="关闭侧栏">${icon('x')}</button>
          <div class="qwb-primary">
            <button type="button" class="qwb-row" data-write>${icon('pencil')}<span></span></button>
            <button type="button" class="qwb-row" data-wb-all>${icon('book-2')}<span></span></button>
          </div>
          <div class="qwb-shelf"><h2></h2><nav></nav></div>
        </aside>
        <section class="qwb-panel" aria-label="工作区内容">
          <div class="qwb-scroll">
            <div class="qwb-home">
              <div class="qwb-greeting"><span class="qwb-emblem">${icon('book-2')}</span><h1></h1><p></p></div>
              <section class="qwb-activity" hidden><h3></h3><div class="qwb-activity-body"><div class="qwb-surface"></div></div></section>
            </div>
            <div class="qwb-thread" role="log" hidden></div>
          </div>
          <div class="qwb-bottom">
            <form class="qwb-composer">
              <textarea data-q-composer-input rows="2"></textarea>
              <div class="qwb-toolbar"><span class="qwb-status" role="status"></span><span class="qwb-space"></span>
                <button type="submit" class="qwb-icon qwb-send" data-q-composer-send disabled>${icon('arrow-up')}</button>
              </div>
            </form>
          </div>
        </section>
      </div>`;
    $('.qwb-app-title').textContent = title;
    $('.qwb-greeting h1').textContent = heading;
    $('.qwb-greeting p').textContent = description;
    $('.qwb-sidebar').setAttribute('aria-label', sectionLabel);
    $('.qwb-shelf h2').textContent = sectionLabel;
    $('.qwb-shelf nav').setAttribute('aria-label', sectionLabel);
    $('.qwb-shelf').hidden = !sections.length;
    $('.qwb-activity h3').textContent = activityLabel;
    $('.qwb-activity').setAttribute('aria-label', activityLabel);
    $('.qwb-dock [data-write]').setAttribute('aria-label', writeLabel);
    $('.qwb-primary [data-write] span').textContent = writeLabel;
    $('[data-all]').setAttribute('aria-label', allLabel);
    $('[data-wb-all] span').textContent = allLabel;
    $('[data-q-composer-send]').setAttribute('aria-label', submitLabel);
    const form = $('form');
    const input = $('textarea');
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);
    const thread = $('.qwb-thread');
    const status = $('.qwb-status');
    const activity = $('.qwb-activity');
    const events = new AbortController();
    const options = { signal: events.signal };
    host.append(root);
    const sidebar = bindSidebar(root, { compactBelow });
    const composer = bindComposer(form);
    const rows = sections.map((name, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'qwb-row';
      button.innerHTML = icon('folder') + '<span></span>';
      button.lastElementChild.textContent = name;
      button.addEventListener('click', () => select(index), options);
      $('.qwb-shelf nav').append(button);
      return button;
    });
    let selected = rows.length ? 0 : -1;
    const entries = [];
    const showLocalEntries = () => setEntries(entries.filter(item => selected < 0 || item.section === selected).map(item => item.text));
    function select(index, notify = true) {
      if (!Number.isInteger(index) || index < -1 || index >= rows.length) throw new RangeError('Unknown section.');
      selected = index;
      for (const [i, button] of rows.entries()) {
        if (i === index) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
      for (const button of root.querySelectorAll('[data-all], [data-wb-all]')) {
        if (index === -1) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
      sidebar.dismiss();
      if (notify && !onSubmit) showLocalEntries();
      if (notify) onSelect?.(index, api);
    }
    function setEntries(entries, { showActivity = false } = {}) {
      thread.replaceChildren(...entries.map(text => {
        const item = document.createElement('p');
        item.textContent = text;
        return item;
      }));
      thread.hidden = !entries.length;
      $('.qwb-greeting').hidden = !thread.hidden;
      $('.qwb-home').hidden = !thread.hidden && !(showActivity && !activity.hidden);
      $('.qwb-scroll').scrollTop = thread.hidden || showActivity ? 0 : thread.scrollHeight;
    }
    function setActivity(days, months) {
      if (days) renderActivity($('.qwb-surface'), days, months);
      activity.hidden = !days;
    }
    function focus() { sidebar.dismiss(); input.focus({ preventScroll: true }); }
    const api = {
      root, form, input, status, sidebar, composer, setActivity, setEntries, focus, select,
      get selected() { return selected; },
      destroy() {
        if (events.signal.aborted) return;
        events.abort();
        sidebar.destroy();
        composer.destroy();
        root.remove();
        delete host[instanceKey];
      }
    };
    for (const button of root.querySelectorAll('[data-write]')) button.addEventListener('click', focus, options);
    for (const button of root.querySelectorAll('[data-all], [data-wb-all]')) {
      button.hidden = !rows.length;
      button.addEventListener('click', () => select(-1), options);
    }
    const theme = $('[data-wb-theme]');
    function syncTheme() {
      const dark = (root.dataset.theme || document.documentElement.dataset.theme || '').endsWith('dark');
      theme.querySelector('use').setAttribute('href', dark ? '#q-i-sun' : '#q-i-moon');
      theme.setAttribute('aria-label', dark ? '切换到亮色主题' : '切换到暗色主题');
    }
    theme.addEventListener('click', () => {
      if (globalThis.QTheme) { delete root.dataset.theme; globalThis.QTheme.toggle(); }
      else {
        const dark = (root.dataset.theme || document.documentElement.dataset.theme || '').endsWith('dark');
        root.dataset.theme = dark ? 'forest-light' : 'forest-dark';
        syncTheme();
      }
    }, options);
    document.addEventListener('q:themechange', syncTheme, options);
    syncTheme();
    select(selected, false);
    const failed = '提交失败，草稿已保留';
    form.addEventListener('q:composer-submit', async event => {
      if (event.defaultPrevented) return;
      if (!onSubmit) {
        entries.push({ section: Math.max(0, selected), text: event.detail.value });
        showLocalEntries();
        return;
      }
      event.preventDefault();
      if (form.getAttribute('aria-busy') === 'true') return;
      const draft = input.value;
      form.setAttribute('aria-busy', 'true');
      composer.sync();
      try {
        const accepted = await onSubmit(event.detail.value, api);
        if (events.signal.aborted || accepted === false) return;
        if (input.value === draft) composer.setValue('');
        if (status.textContent === failed) status.textContent = '';
      } catch (error) {
        if (events.signal.aborted) return;
        status.textContent = failed;
        root.dispatchEvent(new CustomEvent('q:submit-error', { bubbles: true, detail: { error } }));
      } finally {
        form.removeAttribute('aria-busy');
        composer.sync();
      }
    }, options);
    host[instanceKey] = api;
    return api;
  }
  globalThis.QWorkbench = Object.freeze({ createWorkbench, renderActivity, bindSidebar, bindComposer });
})();
