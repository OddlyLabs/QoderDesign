/* Local UI patterns. Enhance existing markup and preserve the host's nodes/listeners. */
(() => {
  'use strict';
  if (globalThis.QPatterns) return;
  const active = new WeakMap();
  const normalize = (text) => String(text).normalize('NFKC').trim().toLowerCase();
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  function emit(root, name, detail) {
    root.dispatchEvent(new CustomEvent(`q:${name}`, { bubbles: true, detail }));
  }
  function bindTable(root) {
    if (active.has(root)) return active.get(root);
    const table = root.querySelector('table');
    const body = table?.tBodies[0];
    if (!body) throw new TypeError('Expected a table with a tbody');
    const query = root.querySelector('[data-q-filter]');
    const counter = root.querySelector('[data-q-count]');
    const empty = root.querySelector('[data-q-empty]');
    const previous = root.querySelector('[data-q-prev]');
    const next = root.querySelector('[data-q-next]');
    const headers = [...table.querySelectorAll('thead th button[data-q-sort]')];
    const all = root.querySelector('[data-q-all]');
    const collator = new Intl.Collator(root.lang || document.documentElement.lang || undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    const controller = new AbortController();
    const listen = (el, event, fn) => el?.addEventListener(event, fn, { signal: controller.signal });
    let page = 1,
      sort = null,
      order = 1,
      rows = [],
      shown = [],
      predicate = () => true;
    function selection() {
      const selected = rows.filter((row) => row.querySelector('[data-q-row]:checked'));
      for (const row of rows)
        row.toggleAttribute('data-selected', row.querySelector('[data-q-row]:checked') !== null);
      if (all) {
        const boxes = shown.map((r) => r.querySelector('[data-q-row]:enabled')).filter(Boolean);
        all.disabled = !boxes.length;
        all.checked = !!boxes.length && boxes.every((b) => b.checked);
        all.indeterminate = !all.checked && boxes.some((b) => b.checked);
      }
      return selected;
    }
    function render() {
      const text = normalize(query?.value || '');
      const matches = rows.filter(
        (row) => predicate(row) && (!text || normalize(row.dataset.search ?? row.textContent).includes(text))
      );
      if (sort) {
        const col = sort.closest('th').cellIndex;
        const key = (row) => row.cells[col]?.dataset.value ?? row.cells[col]?.textContent.trim() ?? '';
        matches.sort(
          (a, b) =>
            order *
            (sort.dataset.qSort === 'number' ? Number(key(a)) - Number(key(b)) : collator.compare(key(a), key(b)))
        );
      }
      const size = Math.max(1, parseInt(root.dataset.pageSize, 10) || rows.length);
      const pages = Math.max(1, Math.ceil(matches.length / size));
      page = clamp(page, 1, pages);
      const start = (page - 1) * size;
      shown = matches.slice(start, start + size);
      const visible = new Set(shown);
      for (const row of rows) row.hidden = !visible.has(row);
      // Move the original rows, never clone their form controls.
      for (const row of shown) body.append(row);
      for (const btn of headers) {
        const th = btn.closest('th');
        if (btn === sort) th.setAttribute('aria-sort', order === 1 ? 'ascending' : 'descending');
        else th.removeAttribute('aria-sort');
      }
      if (counter)
        counter.textContent = matches.length
          ? `${start + 1}–${start + shown.length} / ${matches.length}`
          : '0 / 0';
      if (empty) empty.hidden = !!matches.length;
      if (previous) previous.disabled = page <= 1;
      if (next) next.disabled = page >= pages;
      selection();
      emit(root, 'table', { page, pages, total: matches.length, visible: shown.slice() });
    }
    function reset() {
      page = 1;
      render();
    }
    listen(query, 'input', reset);
    listen(previous, 'click', () => {
      page--;
      render();
    });
    listen(next, 'click', () => {
      page++;
      render();
    });
    listen(all, 'change', () => {
      for (const row of shown) {
        const box = row.querySelector('[data-q-row]:enabled');
        if (box) box.checked = all.checked;
      }
      emit(root, 'selection', { rows: selection() });
    });
    listen(body, 'change', (e) => {
      if (e.target.matches('[data-q-row]')) emit(root, 'selection', { rows: selection() });
    });
    for (const btn of headers)
      listen(btn, 'click', () => {
        order = sort === btn ? -order : 1;
        sort = btn;
        reset();
      });
    const api = {
      refresh({ resetPage = false } = {}) {
        const current = new Set(body.rows);
        rows = rows.filter((row) => current.delete(row)).concat([...current]);
        if (resetPage) page = 1;
        render();
      },
      filter(fn) {
        predicate = fn ?? (() => true);
        reset();
      },
      get selected() {
        return selection();
      },
      get visible() {
        return shown.slice();
      },
      destroy() {
        controller.abort();
        active.delete(root);
        rows.forEach((r) => {
          if (r.parentNode === body) {
            r.hidden = false;
            r.removeAttribute('data-selected');
            body.append(r);
          }
        });
        headers.forEach((btn) => btn.closest('th').removeAttribute('aria-sort'));
        if (empty) empty.hidden = true;
      },
    };
    active.set(root, api);
    api.refresh();
    return api;
  }
  function bindSplit(root) {
    if (active.has(root)) return active.get(root);
    const handle = root.querySelector(':scope > [role="separator"]');
    if (!handle) throw new TypeError('Expected a separator');
    const controller = new AbortController();
    const on = (type, fn) => handle.addEventListener(type, fn, { signal: controller.signal });
    function pixels(key, fallback) {
      const n = Number(root.dataset[key]);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
    }
    const min = pixels('min', 140);
    const max = Math.max(min, pixels('max', 480));
    const keep = pixels('keep', 160);
    const initial = pixels('width', 240);
    let wanted = initial,
      value = initial,
      drag;
    function paint() {
      const css = getComputedStyle(root);
      const width = root.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const gaps = 2 * (parseFloat(css.columnGap) || 0);
      const upper = Math.min(max, Math.max(0, Math.floor(width - gaps - keep - handle.offsetWidth)));
      const lower = Math.min(min, upper);
      value = clamp(wanted, lower, upper);
      root.style.setProperty('--q-split-size', `${value}px`);
      for (const [attr, v] of Object.entries({ min: lower, max: upper, now: value }))
        handle.setAttribute(`aria-value${attr}`, v);
      handle.setAttribute('aria-valuetext', `${value} px`);
    }
    function set(n) {
      if (!Number.isFinite(n)) throw new RangeError('Invalid split width');
      wanted = clamp(Math.round(n), min, max);
      paint();
      emit(root, 'split', { width: value });
    }
    on('keydown', (e) => {
      const step = e.shiftKey ? 40 : 8;
      const delta = getComputedStyle(root).direction === 'rtl' ? -step : step;
      const keys = { ArrowLeft: value - delta, ArrowRight: value + delta, Home: min, End: max, Enter: initial };
      if (!Object.hasOwn(keys, e.key)) return;
      e.preventDefault();
      set(keys[e.key]);
    });
    on('dblclick', () => set(initial));
    on('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      handle.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        start: e.clientX,
        width: value,
        dir: getComputedStyle(root).direction === 'rtl' ? -1 : 1,
      };
      handle.classList.add('is-dragging');
    });
    on('pointermove', (e) => {
      if (drag?.id === e.pointerId) set(drag.width + (e.clientX - drag.start) * drag.dir);
    });
    const end = () => {
      drag = null;
      handle.classList.remove('is-dragging');
    };
    on('lostpointercapture', end);
    const observer = new ResizeObserver(paint);
    observer.observe(root);
    const api = {
      set,
      get width() {
        return value;
      },
      destroy() {
        end();
        controller.abort();
        observer.disconnect();
        active.delete(root);
      },
    };
    active.set(root, api);
    paint();
    return api;
  }
  function bindCopy(root) {
    if (active.has(root)) return active.get(root);
    const button = root.querySelector('[data-q-copy]'),
      code = root.querySelector('code'),
      live = root.querySelector('[role="status"]');
    if (!button || !code) throw new TypeError('Expected code and a copy button');
    let reset,
      request = 0;
    async function copy() {
      const current = ++request;
      const text = code.textContent;
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        if (current !== request) return;
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        try {
          ok = document.execCommand('copy');
        } catch {
          /* leave the text selected */
        }
        if (ok) selection.removeAllRanges();
      }
      if (current !== request) return;
      const message = ok ? '已复制' : '请手动复制选中的文字';
      if (live) live.textContent = message;
      root.dataset.copyState = ok ? 'done' : 'failed';
      emit(root, 'copy', { ok, text });
      clearTimeout(reset);
      reset = setTimeout(() => {
        delete root.dataset.copyState;
        if (live) live.textContent = '';
      }, 2400);
    }
    button.addEventListener('click', copy);
    const api = {
      destroy() {
        request++;
        button.removeEventListener('click', copy);
        clearTimeout(reset);
        if (live) live.textContent = '';
        delete root.dataset.copyState;
        active.delete(root);
      },
    };
    active.set(root, api);
    return api;
  }
  function enhance(container = document) {
    for (const [selector, bind] of [
      ['[data-q-table]', bindTable],
      ['[data-q-split]', bindSplit],
      ['[data-q-snippet]', bindCopy],
    ]) {
      if (container.matches?.(selector)) bind(container);
      container.querySelectorAll(selector).forEach(bind);
    }
  }
  globalThis.QPatterns = Object.freeze({ bindTable, bindSplit, bindCopy, enhance });
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', () => enhance(), { once: true });
  else enhance();
})();
