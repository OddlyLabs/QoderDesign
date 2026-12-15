/* Example business code. The library owns switch, slider and theme behavior. */
(function () {
  'use strict';
  function init() {
    const form = document.getElementById('workspace-preferences');
    const { workspaceName, contentWidth, interfaceScale } = form.elements;
    const themePicker = document.querySelector('[data-starter-theme]');
    const status = document.querySelector('[data-starter-status]');
    const switches = Array.from(form.querySelectorAll('[data-preference]'));
    const storageKey = 'qdk-starter-preferences';
    const draftKey = storageKey + '-draft';

    const syncTheme = () => { themePicker.value = QTheme.get() === 'dark' ? 'forest-dark' : QTheme.get(); };
    themePicker.addEventListener('change', () => QTheme.set(themePicker.value, { animate: false }));
    document.addEventListener('q:themechange', syncTheme);
    syncTheme();
    const syncNav = () => {
      for (const link of document.querySelectorAll('.starter-sidebar nav a')) {
        if (link.hash === (location.hash || '#preferences')) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    };
    window.addEventListener('hashchange', syncNav);
    syncNav();

    function preferences() {
      const values = { workspaceName: workspaceName.value, contentWidth: contentWidth.value, interfaceScale: interfaceScale.valueAsNumber };
      for (const sw of switches) values[sw.dataset.preference] = QSwitch.get(sw);
      return values;
    }
    function restore(saved) {
      if (typeof saved.workspaceName === 'string') workspaceName.value = saved.workspaceName.slice(0, workspaceName.maxLength);
      if (['standard', 'wide'].includes(saved.contentWidth)) contentWidth.value = saved.contentWidth;
      if (Number.isFinite(saved.interfaceScale)) {
        interfaceScale.valueAsNumber = saved.interfaceScale;
        interfaceScale.dispatchEvent(new Event('input', { bubbles: true }));
      }
      for (const sw of switches) {
        if (typeof saved[sw.dataset.preference] === 'boolean') QSwitch.set(sw, saved[sw.dataset.preference]);
      }
    }
    function apply(values) {
      const name = values.workspaceName.trim() || workspaceName.defaultValue;
      for (const label of document.querySelectorAll('[data-name]')) label.textContent = name;
      document.querySelector('.starter-workspace .q-avatar').textContent = Array.from(name)[0];
      document.title = name + ' · 工作区设置';
      document.body.dataset.width = values.contentWidth;
      document.body.dataset.compact = String(values.compact);
      document.querySelector('.starter-content').style.zoom = values.interfaceScale / 100;
    }

    // Only explicitly saved settings change the layout. Drafts live in the current tab.
    try { restore(JSON.parse(localStorage.getItem(storageKey)) || {}); } catch { /* Storage is optional. */ }
    apply(preferences());
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey));
      if (draft?.autosave === true) {
        restore(draft);
        status.textContent = '已恢复未保存的设置。';
      }
    } catch { /* Storage is optional. */ }

    function edited() {
      workspaceName.setCustomValidity('');
      const values = preferences();
      status.textContent = '设置已修改，保存后生效。';
      try {
        if (values.autosave) sessionStorage.setItem(draftKey, JSON.stringify(values));
        else sessionStorage.removeItem(draftKey);
      } catch {
        status.textContent = '无法保留草稿，请在离开页面前保存。';
      }
    }
    form.addEventListener('input', edited);
    form.addEventListener('q:switch', edited);
    form.addEventListener('submit', event => {
      event.preventDefault();
      workspaceName.value = workspaceName.value.trim();
      if (!workspaceName.value) {
        workspaceName.setCustomValidity('请输入工作区名称。');
        workspaceName.reportValidity();
        return;
      }
      const values = preferences();
      apply(values);
      try {
        localStorage.setItem(storageKey, JSON.stringify(values));
        status.textContent = `${values.workspaceName} 的设置已保存。`;
      } catch {
        status.textContent = '浏览器存储不可用，设置仅在当前页面生效。';
        return;
      }
      try { sessionStorage.removeItem(draftKey); } catch { /* No draft storage. */ }
      if (values.notifications) QToast.show({ title: '设置已保存', description: '重新打开页面时会保留这些偏好。', type: 'success' });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
