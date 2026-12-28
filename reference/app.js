/* NexusGate Developer Hub — pure vanilla ES2020 application, zero external dependencies. */
(function () {
  'use strict';

  const DATA = window.NEXUS_DATA;
  if (!DATA || !DATA.versions) {
    document.getElementById('article-container').textContent = '数据包未加载，请先运行构建脚本生成 data/bundle.js。';
    return;
  }

  const THEME_KEY = 'nexusgate-theme';
  const VERSION_KEY = 'nexusgate-version';
  const METHOD_LABEL = { bash: 'cURL', shell: 'cURL', curl: 'cURL', python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript' };

  const state = {
    version: '2.4',
    theme: 'light',
    route: { type: 'doc', id: 'quickstart' },
    query: '',
    changelogFilter: '全部',
    simulatorParams: {},
    collapsedGroups: new Set(),
    noticeTimer: null
  };

  // ---------- Storage helpers ----------
  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }

  // ---------- Initial state ----------
  state.theme = safeGet(THEME_KEY) === 'dark' ? 'dark' : 'light';
  const savedVersion = safeGet(VERSION_KEY);
  if (DATA.versions[savedVersion]) state.version = savedVersion;

  function currentDocSet() { return DATA.versions[state.version]; }

  // ---------- Safe DOM builders ----------
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'htmlFor') node.htmlFor = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    if (children !== undefined && children !== null) {
      const arr = Array.isArray(children) ? children : [children];
      for (const c of arr) {
        if (c === null || c === undefined || c === false) continue;
        node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
      }
    }
    return node;
  }

  // Inline markdown (`code`, **bold**) built strictly via DOM textContent -> XSS-safe
  function appendInlineMarkdown(container, text) {
    const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) container.appendChild(document.createTextNode(text.slice(last, m.index)));
      const token = m[0];
      if (token.startsWith('`')) {
        container.appendChild(el('code', { class: 'inline-code', text: token.slice(1, -1) }));
      } else {
        container.appendChild(el('strong', { text: token.slice(2, -2) }));
      }
      last = re.lastIndex;
    }
    if (last < text.length) container.appendChild(document.createTextNode(text.slice(last)));
  }

  // Lightweight syntax highlighter (DOM-safe spans)
  function appendHighlightedCode(codeEl, source, lang) {
    const pattern = /(\/\/[^\n]*|#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(export|import|from|const|let|var|async|await|function|def|return|if|else|for|while|new|try|catch|class|print|True|False|None|true|false|null|curl)\b|\b(\d+(?:\.\d+)?)\b/g;
    let last = 0;
    let m;
    while ((m = pattern.exec(source)) !== null) {
      // avoid treating '#' inside string start, crude but non-breaking because spans never overlap:
      if (m.index > last) codeEl.appendChild(document.createTextNode(source.slice(last, m.index)));
      const span = el('span');
      if (m[1]) { span.className = 'tok-com'; span.textContent = m[1]; }
      else if (m[2]) { span.className = 'tok-str'; span.textContent = m[2]; }
      else if (m[3]) { span.className = 'tok-kw'; span.textContent = m[3]; }
      else if (m[4]) { span.className = 'tok-num'; span.textContent = m[4]; }
      codeEl.appendChild(span);
      last = pattern.lastIndex;
    }
    if (last < source.length) codeEl.appendChild(document.createTextNode(source.slice(last)));
  }

  function copyText(text, button) {
    const done = () => {
      if (!button) return;
      const prev = button.textContent;
      button.textContent = '已复制';
      button.classList.add('copied');
      clearTimeout(button._copyTimer);
      button._copyTimer = setTimeout(() => {
        button.textContent = prev === '已复制' ? '复制' : prev;
        button.classList.remove('copied');
      }, 1800);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = el('textarea', { style: 'position:fixed;left:-9999px;top:0;opacity:0' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
    done();
  }

  function buildCodeBlock(item) {
    const pre = el('pre');
    const codeEl = el('code', { class: 'language-' + (item.lang || 'text') });
    appendHighlightedCode(codeEl, item.code, item.lang || 'text');
    pre.appendChild(codeEl);
    const btn = el('button', { class: 'copy-btn', type: 'button', 'data-testid': 'copy-code' }, ['复制']);
    btn.addEventListener('click', () => copyText(item.code, btn));
    const header = el('div', { class: 'code-header' }, [
      el('span', { class: 'code-lang', text: item.filename ? `${item.filename} · ${item.lang}` : item.lang }),
      btn
    ]);
    return el('div', { class: 'code-block', 'data-lang': item.lang }, [header, pre]);
  }

  function buildCodeTabs(items) {
    const wrap = el('div', { class: 'code-tabs', 'data-testid': 'code-tabs' });
    const tabList = el('div', { class: 'code-tab-list', role: 'tablist' });
    const bar = el('div', { class: 'code-tab-bar' });
    const rightSlot = el('div');
    bar.appendChild(tabList);
    bar.appendChild(rightSlot);

    let activeIndex = 0;
    let currentPanel = null;
    const buttons = [];

    function selectTab(idx) {
      activeIndex = idx;
      buttons.forEach((b, i) => b.setAttribute('aria-selected', i === idx ? 'true' : 'false'));
      if (currentPanel) { wrap.removeChild(currentPanel); }
      currentPanel = buildCodeBlock(items[idx]);
      wrap.appendChild(currentPanel);
    }

    items.forEach((it, idx) => {
      const label = METHOD_LABEL[(it.lang || '').toLowerCase()] || (it.lang || 'Code');
      const b = el('button', {
        class: 'code-tab-btn', type: 'button', role: 'tab',
        'aria-selected': idx === 0 ? 'true' : 'false'
      }, [label]);
      b.addEventListener('click', () => selectTab(idx));
      buttons.push(b);
      tabList.appendChild(b);
    });

    // Global copy button copies the active tab's code
    const activeCopyBtn = el('button', { class: 'copy-btn', type: 'button' }, ['复制当前代码']);
    activeCopyBtn.addEventListener('click', () => copyText(items[activeIndex].code, activeCopyBtn));
    const outerCopyBar = bar.querySelector('.code-tab-bar-right');
    // place button inside first code header AND also as floating bar action via styles:
    bar.style.paddingRight = '12px';
    rightSlot.appendChild(activeCopyBtn);
    activeCopyBtn.style.position = 'absolute';
    activeCopyBtn.style.right = '18px';
    activeCopyBtn.style.marginTop = '6px';
    wrap.style.position = 'relative';
    // Also place a copy button in the tab bar right slot cleanly (non-overlapping):
    activeCopyBtn.style.position = '';
    activeCopyBtn.style.right = '';
    activeCopyBtn.style.marginTop = '';
    activeCopyBtn.style.marginBottom = '6px';

    selectTab(0);
    wrap.insertBefore(bar, wrap.firstChild);
    return wrap;
  }

  function buildTable(headers, rows, extraClass) {
    const thead = el('thead');
    const hr = el('tr');
    headers.forEach(h => hr.appendChild(el('th', { scope: 'col' }, (function () { const f = document.createDocumentFragment(); appendInlineMarkdown(f, String(h)); return [f]; })())));
    thead.appendChild(hr);
    const tbody = el('tbody');
    rows.forEach(row => {
      const tr = el('tr');
      row.forEach(cell => {
        const td = el('td');
        appendInlineMarkdown(td, String(cell));
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    const table = el('table', extraClass ? { class: extraClass } : null, [thead, tbody]);
    return el('div', { class: 'table-wrap' + (extraClass ? ' ' + extraClass : '') }, [table]);
  }

  // ---------- Theme & Version ----------
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    safeSet(THEME_KEY, state.theme);
    const btn = document.getElementById('theme-toggle');
    btn.setAttribute('aria-pressed', state.theme === 'dark' ? 'true' : 'false');
    btn.setAttribute('aria-label', state.theme === 'dark' ? '切换到浅色模式' : '切换深色模式');
    document.getElementById('theme-icon').textContent = state.theme === 'dark' ? '☀' : '◐';
  }

  function applyVersionUI() {
    document.getElementById('version-select').value = state.version;
  }

  function showNotice(text) {
    const box = document.getElementById('version-notice');
    box.textContent = text;
    box.hidden = false;
    clearTimeout(state.noticeTimer);
    state.noticeTimer = setTimeout(() => { box.hidden = true; }, 6000);
  }

  // ---------- Navigation tree ----------
  function getPageMethod(doc) {
    return doc.endpoint ? doc.endpoint.method : null;
  }

  function renderSidebarTree() {
    const ds = currentDocSet();
    const nav = document.getElementById('nav-tree');
    nav.textContent = '';
    const isSearch = state.query.trim().length > 0;
    nav.hidden = isSearch;

    ds.groups.forEach(g => {
      const items = g.pages.map(pid => ds.pages[pid]).filter(Boolean);
      if (!items.length) return;
      const collapsed = state.collapsedGroups.has(g.id);
      const toggle = el('button', { class: 'nav-group-toggle', type: 'button', 'aria-expanded': collapsed ? 'false' : 'true' }, [
        el('span', { text: g.title }),
        el('span', { class: 'nav-group-chevron', 'aria-hidden': 'true', text: '⌃' })
      ]);
      const ul = el('ul', { class: 'nav-group-items' });
      items.forEach(doc => {
        const method = getPageMethod(doc);
        const href = '#/doc/' + encodeURIComponent(doc.id);
        const link = el('a', {
          class: 'nav-item' + (!isSearch && state.route.type === 'doc' && state.route.id === doc.id ? ' active' : ''),
          href,
          'data-page-id': doc.id
        });
        if (method) link.appendChild(el('span', { class: 'method-badge method-' + method, text: method }));
        link.appendChild(el('span', { class: 'nav-item-label', text: doc.title }));
        link.addEventListener('click', () => closeMobileSidebar());
        const li = el('li');
        li.appendChild(link);
        ul.appendChild(li);
      });

      const groupEl = el('div', { class: 'nav-group' + (collapsed ? ' collapsed' : ''), 'data-group-id': g.id }, [toggle, ul]);
      toggle.addEventListener('click', () => {
        if (state.collapsedGroups.has(g.id)) state.collapsedGroups.delete(g.id);
        else state.collapsedGroups.add(g.id);
        groupEl.classList.toggle('collapsed');
        toggle.setAttribute('aria-expanded', groupEl.classList.contains('collapsed') ? 'false' : 'true');
      });
      nav.appendChild(groupEl);
    });
  }

  // ---------- Search ----------
  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function extractSearchableText(doc) {
    const parts = [doc.title, doc.summary || ''];
    (doc.blocks || []).forEach(b => {
      if (b.text) parts.push(b.text);
      if (b.code) parts.push(b.code);
      if (b.title) parts.push(b.title);
      if (b.items) parts.push(b.items.join(' '));
      if (b.rows) b.rows.forEach(r => parts.push(r.join(' ')));
      if (b.headers) parts.push(b.headers.join(' '));
      if (b.caption) parts.push(b.caption);
    });
    if (doc.endpoint) {
      parts.push(doc.endpoint.method, doc.endpoint.path);
      (doc.endpoint.params || []).forEach(p => parts.push(p.name, p.description || '', p.type));
    }
    return parts.filter(Boolean).join(' \n ');
  }

  function runSearch(queryRaw) {
    const query = queryRaw.trim();
    state.query = query;
    const panel = document.getElementById('search-panel');
    const list = document.getElementById('search-result-list');
    const summary = document.getElementById('search-summary');
    document.getElementById('search-clear-top').hidden = !query;
    const nav = document.getElementById('nav-tree');

    if (!query) {
      panel.hidden = true;
      nav.hidden = false;
      list.textContent = '';
      removeBodyHighlights();
      return;
    }

    panel.hidden = false;
    nav.hidden = true;
    list.textContent = '';

    const terms = query.split(/\s+/).filter(Boolean).map(t => t.toLowerCase());
    const regexes = terms.map(t => new RegExp(escapeRegExp(t), 'ig'));
    const results = [];
    const ds = currentDocSet();

    Object.values(ds.pages).forEach(doc => {
      const hay = extractSearchableText(doc);
      const hayLower = hay.toLowerCase();
      if (!terms.every(t => hayLower.includes(t))) return;
      // Find best snippet around the first non-title term
      const primaryTerm = terms[0];
      const lowerHay = hay.toLowerCase();
      let pos = lowerHay.indexOf(primaryTerm);
      if (pos < 0) pos = 0;
      const start = Math.max(0, pos - 28);
      const end = Math.min(hay.length, pos + primaryTerm.length + 56);
      const snippet = (start > 0 ? '…' : '') + hay.slice(start, end).replace(/\s+/g, ' ') + (end < hay.length ? '…' : '');
      results.push({ doc, snippet, regexes });
    });

    summary.textContent = `找到 ${results.length} 篇相关文档`;
    if (results.length === 0) {
      list.appendChild(el('li', { class: 'search-empty', text: `未找到同时包含“${query}”的内容，请尝试缩短关键词。` }));
      removeBodyHighlights();
      return;
    }

    results.forEach(({ doc, snippet, regexes }) => {
      const snippetFrag = buildHighlightedFragment(snippet, regexes);
      const link = el('a', {
        class: 'search-result', href: '#/doc/' + encodeURIComponent(doc.id),
        'data-result-id': doc.id
      }, [
        el('span', { class: 'sr-group', text: groupTitle(doc.group) }),
        el('span', { class: 'sr-title', text: doc.title }),
        el('span', { class: 'sr-snippet' }, [snippetFrag])
      ]);
      link.addEventListener('click', () => {
        // Keep query so target page highlights and scrolls to match
        closeMobileSidebar();
      });
      const li = el('li');
      li.appendChild(link);
      list.appendChild(li);
    });

    // Live highlight on currently rendered page too
    highlightBodyMatches();
  }

  function buildHighlightedFragment(text, regexes) {
    const frag = document.createDocumentFragment();
    // Collect intervals
    const marks = [];
    regexes.forEach(re => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) { re.lastIndex++; continue; }
        marks.push([m.index, m.index + m[0].length]);
      }
    });
    if (!marks.length) { frag.appendChild(document.createTextNode(text)); return frag; }
    marks.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [];
    marks.forEach(([s, e]) => {
      if (!merged.length || s > merged[merged.length - 1][1]) merged.push([s, e]);
      else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    });
    let cursor = 0;
    merged.forEach(([s, e]) => {
      if (s > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, s)));
      frag.appendChild(el('mark', { text: text.slice(s, e) }));
      cursor = e;
    });
    if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
    return frag;
  }

  function removeBodyHighlights() {
    const container = document.getElementById('article-container');
    container.querySelectorAll('mark.search-mark').forEach(m => {
      m.replaceWith(document.createTextNode(m.textContent));
    });
    container.normalize();
  }

  function highlightBodyMatches() {
    removeBodyHighlights();
    const q = state.query.trim();
    if (!q) return;
    const terms = q.split(/\s+/).filter(Boolean).map(t => new RegExp(escapeRegExp(t), 'ig'));
    const container = document.getElementById('article-container');
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || p.closest('mark') || p.closest('script') || p.closest('style')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    let firstMark = null;
    let count = 0;
    textNodes.forEach(node => {
      const txt = node.nodeValue;
      const lower = txt.toLowerCase();
      const qLower = q.toLowerCase();
      // Avoid highlighting on every occurrence excessively inside buttons
      const intervals = [];
      terms.forEach(re => {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(txt)) !== null) {
          if (m[0].length === 0) { re.lastIndex++; continue; }
          intervals.push([m.index, m.index + m[0].length]);
        }
      });
      if (!intervals.length) return;
      intervals.sort((a, b) => a[0] - b[0]);
      const merged = [];
      intervals.forEach(([s, e]) => {
        if (!merged.length || s > merged[merged.length - 1][1]) merged.push([s, e]);
        else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
      });
      const frag = document.createDocumentFragment();
      let cur = 0;
      merged.forEach(([s, e]) => {
        if (s > cur) frag.appendChild(document.createTextNode(txt.slice(cur, s)));
        const mark = el('mark', { class: 'search-mark', text: txt.slice(s, e) });
        if (!firstMark) firstMark = mark;
        frag.appendChild(mark);
        cur = e;
        count++;
      });
      if (cur < txt.length) frag.appendChild(document.createTextNode(txt.slice(cur)));
      node.replaceWith(frag);
    });
    if (firstMark) {
      setTimeout(() => {
        try { firstMark.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        catch (e) { firstMark.scrollIntoView(); }
      }, 30);
    }
  }

  function groupTitle(groupId) {
    const ds = currentDocSet();
    const g = ds.groups.find(x => x.id === groupId);
    return g ? g.title : groupId;
  }

  // ---------- Version switching ----------
  function switchVersion(v) {
    if (!DATA.versions[v] || v === state.version) {
      document.getElementById('version-select').value = state.version;
      return;
    }
    state.version = v;
    safeSet(VERSION_KEY, v);
    applyVersionUI();

    if (state.route.type === 'doc') {
      const ds = currentDocSet();
      if (!ds.pages[state.route.id]) {
        const fallback = ds.defaultPage;
        history.replaceState(null, '', '#/doc/' + encodeURIComponent(fallback));
        state.route = { type: 'doc', id: fallback };
        showNotice(`当前页面在 v${v} 中不存在，已自动回退到该版本默认页「${ds.pages[fallback].title}」。`);
      } else {
        showNotice(`已切换到文档版本 v${v}（${ds.statusLabel}）。`);
      }
    }
    // Also update hash page or render
    handleRoute();
    if (state.query.trim()) runSearch(state.query);
  }

  // ---------- Blocks renderer ----------
  function renderBlock(b) {
    switch (b.type) {
      case 'p': {
        const p = el('p');
        appendInlineMarkdown(p, b.text || '');
        return p;
      }
      case 'h2':
        return el('h2', { id: b.id }, [b.text]);
      case 'h3':
        return el('h3', { id: b.id }, [b.text]);
      case 'list': {
        const ul = el('ul');
        (b.items || []).forEach(t => { const li = el('li'); appendInlineMarkdown(li, t); ul.appendChild(li); });
        return ul;
      }
      case 'table':
        return buildTable(b.headers || [], b.rows || []);
      case 'code':
        return buildCodeBlock(b);
      case 'image': {
        return el('figure', { class: 'figure-box' }, [
          el('img', { src: b.src, alt: b.alt || '' }),
          el('figcaption', { text: b.caption || '' })
        ]);
      }
      case 'callout':
        return el('div', { class: 'callout callout-' + (b.kind || 'info') }, [
          el('div', {}, [
            el('div', { class: 'callout-title', text: b.title || '提示' }),
            el('div', { class: 'callout-body' }, [(function () { const f = document.createDocumentFragment(); appendInlineMarkdown(f, b.text || ''); return f; })()])
          ])
        ]);
      default:
        return null;
    }
  }

  function buildParamsTable(endpoint) {
    const headers = ['参数名', '位置 / 类型', '必填', '说明与取值约束'];
    const rows = endpoint.params.map(p => [
      p.name,
      `${p.in} · ${p.type}`,
      p.required ? '必填' : '可选',
      (p.description || '') + (p.enum ? `（可选值：${p.enum.join(' / ')}）` : '') + (p.min !== undefined ? `（范围 ${p.min}~${p.max}）` : '') + (p.default !== undefined && p.default !== '' ? `（默认：${typeof p.default === 'object' ? JSON.stringify(p.default) : p.default}）` : '')
    ]);
    const wrap = buildTable(headers, rows, 'params-table');
    // Replace required text cell with styled pill
    wrap.querySelectorAll('tbody tr').forEach((tr, i) => {
      const td = tr.children[2];
      const req = endpoint.params[i].required;
      td.textContent = '';
      td.appendChild(el('span', { class: 'req-pill ' + (req ? 'yes' : 'no'), text: req ? '必填' : '可选' }));
    });
    wrap.setAttribute('data-testid', 'params-table');
    return wrap;
  }

  // ---------- Simulator ----------
  function defaultParamValue(p) {
    if (p.default !== undefined) return typeof p.default === 'object' ? JSON.parse(JSON.stringify(p.default)) : p.default;
    if (p.type === 'boolean') return false;
    if (p.type === 'integer' || p.type === 'number') return p.min !== undefined ? p.min : 0;
    if (p.type === 'json') return [];
    return '';
  }

  function buildSimulator(endpoint) {
    const paramsState = {};
    endpoint.params.forEach(p => { paramsState[p.name] = defaultParamValue(p); });
    state.simulatorParams = paramsState;

    const controls = {};
    const errorsBox = el('div', { class: 'sim-errors', role: 'alert', 'data-testid': 'sim-errors', hidden: true });
    const previewPre = el('pre');
    const previewPane = el('div', { class: 'sim-preview-pane' }, [previewPre]);
    const responseBox = el('div', { class: 'sim-response', 'data-testid': 'sim-response', hidden: true });
    let previewTab = 'curl';

    function readValuesAndValidate() {
      const values = {};
      const errors = [];
      endpoint.params.forEach(p => {
        const ctrl = controls[p.name];
        let v = paramsState[p.name];
        if (p.type === 'boolean') v = ctrl.checked;
        else if (p.type === 'integer' || p.type === 'number') {
          const raw = ctrl.value.trim();
          if (raw === '') {
            v = undefined;
            if (p.required) errors.push(`参数 ${p.name} 为必填数字，不能为空。`);
          } else {
            v = Number(raw);
            if (Number.isNaN(v)) errors.push(`参数 ${p.name} 必须是有效数字。`);
            else {
              if (p.min !== undefined && v < p.min) errors.push(`参数 ${p.name} 不能小于最小值 ${p.min}（当前 ${v}）。`);
              if (p.max !== undefined && v > p.max) errors.push(`参数 ${p.name} 不能大于最大值 ${p.max}（当前 ${v}）。`);
              if (p.type === 'integer' && !Number.isInteger(v)) errors.push(`参数 ${p.name} 必须为整数。`);
            }
          }
        } else if (p.type === 'json') {
          const raw = ctrl.value.trim();
          if (!raw) {
            if (p.required) errors.push(`JSON 参数 ${p.name} 不能为空。`);
            v = undefined;
          } else {
            try { v = JSON.parse(raw); } catch (e) { errors.push(`参数 ${p.name} 不是合法的 JSON：${e.message}`); }
          }
        } else {
          v = ctrl.value;
          if (p.required && (!v || !String(v).trim())) errors.push(`必填参数 ${p.name} 不能为空。`);
        }
        ctrl.setAttribute('aria-invalid', errors.some(e => e.includes(' ' + p.name + ' ') || e.startsWith(`参数 ${p.name} `) || e.startsWith(`JSON 参数 ${p.name} `)) ? 'true' : 'false');
        values[p.name] = v;
      });

      errorsBox.hidden = errors.length === 0;
      errorsBox.textContent = '';
      if (errors.length) {
        const ul = el('ul');
        errors.forEach(e => ul.appendChild(el('li', { text: e })));
        errorsBox.appendChild(ul);
      }
      return { values, valid: errors.length === 0 };
    }

    function buildUrlAndBody(values, includeBody = true) {
      let path = endpoint.path;
      const queryPairs = [];
      endpoint.params.filter(p => p.in === 'path').forEach(p => {
        const val = values[p.name];
        path = path.replace('{' + p.name + '}', encodeURIComponent(val === undefined || val === '' ? '' : String(val)));
      });
      endpoint.params.filter(p => p.in === 'query').forEach(p => {
        const val = values[p.name];
        if (val === undefined || val === null || val === '') return;
        queryPairs.push([p.name, typeof val === 'object' ? JSON.stringify(val) : String(val)]);
      });
      const base = (endpoint.baseUrl || DATA.versions[state.version].baseUrl).replace(/\/$/, '');
      let url = base + path;
      if (queryPairs.length) {
        url += '?' + queryPairs.map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');
      }
      const body = {};
      let hasBody = false;
      if (includeBody && endpoint.method !== 'GET' && endpoint.method !== 'DELETE') {
        endpoint.params.filter(p => p.in === 'body').forEach(p => {
          const val = values[p.name];
          if (val === undefined) return;
          if (typeof val === 'string' && val.trim() === '' && !p.required) return;
          body[p.name] = val;
          hasBody = true;
        });
      }
      return { url, body, hasBody, queryPairs };
    }

    function buildCurl(values) {
      const { url, body, hasBody } = buildUrlAndBody(values);
      const lines = [`curl -X ${endpoint.method} '${url}'`];
      lines.push("  -H 'Authorization: Bearer ng_test_4f8c9a2b7e1d3c6f5a0b'");
      if (hasBody) {
        const json = JSON.stringify(body, null, 2).replace(/'/g, "'\\''");
        lines.push("  -H 'Content-Type: application/json' \\");
        lines.push("  -d '" + json + "'");
      }
      // Properly append backslashes on all continuation lines except last
      const out = lines.map((line, i) => {
        if (i < lines.length - 1 && !line.endsWith('\\')) return line + ' \\';
        if (i < lines.length - 1) return line;
        return line;
      });
      // Simpler deterministic rendering:
      const parts = [
        `curl -X ${endpoint.method} \\\n  '${url}'`,
        `  -H 'Authorization: Bearer ng_test_4f8c9a2b7e1d3c6f5a0b'`
      ];
      if (hasBody) parts.push(`  -H 'Content-Type: application/json'`, `  -d '${JSON.stringify(body, null, 2).replace(/'/g, "'\\''")}'`);
      return parts.join(' \\\n');
    }

    function buildJsonPreview(values) {
      const { url, body, hasBody, queryPairs } = buildUrlAndBody(values);
      if (hasBody) return JSON.stringify(body, null, 2);
      const obj = { url, query: Object.fromEntries(queryPairs) };
      return '// 该接口无 body 参数（' + endpoint.method + '），以下为 URL 与 Query 参数\n' + JSON.stringify(obj, null, 2);
    }

    function buildPythonPreview(values) {
      const bodyJson = buildJsonPreview(values);
      const { url } = buildUrlAndBody(values);
      return `# Python 标准库本地示例（请勿粘贴到生产环境直接运行演示密钥）\nimport requests\n\nurl = "${url}"\nheaders = {"Authorization": "Bearer ng_test_4f8c9a2b7e1d3c6f5a0b"}\npayload = ${endpoint.method === 'GET' || endpoint.method === 'DELETE' ? 'None' : '... # 见 JSON Tab'}\n# payload 结构参考:\n# ${bodyJson.split('\n').join('\n# ')}\n`;
    }

    function renderPreview() {
      const { values, valid } = readValuesAndValidate();
      document.querySelectorAll('.sim-tab').forEach(b => b.classList.toggle('active', b.dataset.ptab === previewTab));
      if (previewTab === 'curl') previewPre.textContent = buildCurl(values);
      else if (previewTab === 'json') previewPre.textContent = buildJsonPreview(values);
      else if (previewTab === 'python') previewPre.textContent = buildPythonPreview(values);
      else renderResponse(values, false);
      previewPane.dataset.valid = valid ? 'true' : 'false';
    }

    function renderResponse(values, animate) {
      // Deterministic local simulation — NEVER performs fetch/XHR
      const simModel = values.model || (endpoint.sampleResponse && endpoint.sampleResponse.model) || 'nexusgate';
      const latency = endpoint.method === 'GET' ? 18 + Math.floor(JSON.stringify(values).length % 20) : 140 + (Number(values.max_output_tokens || values.max_tokens || 512) % 90);
      let payload = Object.assign({}, endpoint.sampleResponse || {});
      if (endpoint.path === '/v1/chat/completions') {
        payload.model = simModel;
        payload.usage = Object.assign({}, payload.usage || {}, {
          completion_tokens: Math.min(Number(values.max_output_tokens || values.max_tokens || 1024) || 64, 128)
        });
        if (values.stream === true) payload.object = 'chat.completion.chunk (SSE 模拟)';
      } else if (endpoint.method === 'POST') {
        Object.keys(values).forEach(k => {
          if (typeof values[k] !== 'object' || values[k] === null) payload[k] = values[k];
        });
      }
      responseBox.hidden = false;
      responseBox.textContent = '';
      responseBox.appendChild(el('div', { class: 'sim-response-head' }, [
        el('span', { class: 'status-200', text: 'HTTP 200 OK' }),
        el('span', { class: 'latency-text', text: `本地模拟延迟 ${latency}ms · 未发起外部网络请求` })
      ]));
      responseBox.appendChild(el('pre', { text: JSON.stringify(payload, null, 2) }));
      previewPane.dataset.valid = 'true';
      previewPre.textContent = JSON.stringify(payload, null, 2);
    }

    // Build form fields
    const form = el('form', { class: 'sim-form', novalidate: true });
    endpoint.params.forEach(p => {
      const field = el('div', { class: 'sim-field' });
      const labelId = 'lbl-' + p.name;
      const ctrlId = 'sim-input-' + p.name;
      const labelChildren = [p.name + ' '];
      labelChildren.push(el('span', { style: 'color:var(--danger)', text: p.required ? '*' : '' }));
      labelChildren.push(el('span', { class: 'field-meta', text: `${p.in} · ${p.type}` }));
      const label = el('label', { id: labelId, htmlFor: ctrlId }, labelChildren);
      let ctrl;
      const initVal = paramsState[p.name];
      if (p.enum) {
        ctrl = el('select', { id: ctrlId, 'data-param': p.name, 'aria-labelledby': labelId });
        p.enum.forEach(v => {
          const opt = el('option', { value: String(v), text: String(v) });
          if (String(v) === String(initVal)) opt.selected = true;
          ctrl.appendChild(opt);
        });
      } else if (p.type === 'boolean') {
        ctrl = el('input', { type: 'checkbox', id: ctrlId, 'data-param': p.name, 'aria-labelledby': labelId });
        ctrl.checked = Boolean(initVal);
      } else if (p.type === 'json') {
        ctrl = el('textarea', { id: ctrlId, 'data-param': p.name, rows: 3, spellcheck: 'false' });
        ctrl.value = JSON.stringify(initVal);
      } else if (p.type === 'integer' || p.type === 'number') {
        ctrl = el('input', {
          type: 'number', id: ctrlId, 'data-param': p.name,
          min: p.min !== undefined ? p.min : null, max: p.max !== undefined ? p.max : null,
          step: p.step || (p.type === 'integer' ? 1 : 'any')
        });
        ctrl.value = initVal;
      } else {
        ctrl = el('input', { type: 'text', id: ctrlId, 'data-param': p.name });
        ctrl.value = initVal === undefined || initVal === null ? '' : String(initVal);
      }
      ctrl.addEventListener('input', renderPreview);
      ctrl.addEventListener('change', renderPreview);
      controls[p.name] = ctrl;
      field.appendChild(label);
      field.appendChild(ctrl);
      if (p.description) field.appendChild(el('div', { class: 'field-desc', text: p.description }));
      form.appendChild(field);
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const { values, valid } = readValuesAndValidate();
      previewTab = 'response';
      if (valid) renderResponse(values, true);
      else { renderPreview(); }
    });

    const tabsBar = el('div', { class: 'sim-preview-tabs', role: 'tablist', 'aria-label': '预览格式切换' });
    [['curl', 'cURL'], ['json', 'JSON Body'], ['python', 'Python'], ['response', '响应']].forEach(([key, text]) => {
      const btn = el('button', { type: 'button', class: 'sim-tab' + (key === previewTab ? ' active' : ''), 'data-ptab': key }, [text]);
      btn.addEventListener('click', () => {
        previewTab = key;
        renderPreview();
      });
      tabsBar.appendChild(btn);
    });

    const copyPreviewBtn = el('button', { class: 'copy-btn', type: 'button' }, ['复制预览']);
    copyPreviewBtn.addEventListener('click', () => copyText(previewPre.textContent, copyPreviewBtn));

    const leftCol = el('div', { class: 'sim-form-col' }, [
      form,
      el('div', { class: 'sim-actions' }, [
        el('button', { class: 'btn btn-primary', type: 'button', 'data-testid': 'sim-send', onClick: () => form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })) }, ['▶ 模拟发送请求']),
        el('button', {
          class: 'btn btn-secondary', type: 'button', 'data-testid': 'sim-reset',
          onClick: () => {
            endpoint.params.forEach(p => {
              const ctrl = controls[p.name];
              const dv = defaultParamValue(p);
              if (p.type === 'boolean') ctrl.checked = Boolean(dv);
              else if (p.type === 'json') ctrl.value = JSON.stringify(dv);
              else ctrl.value = dv;
              ctrl.setAttribute('aria-invalid', 'false');
            });
            responseBox.hidden = true;
            previewTab = 'curl';
            renderPreview();
          }
        }, ['重置默认参数'])
      ])
    ]);

    const rightCol = el('div', { class: 'sim-preview-col' }, [
      el('div', { class: 'sim-preview-head' }, [
        el('span', { class: 'sim-preview-label', text: '实时预览 · ' + endpoint.method }),
        copyPreviewBtn
      ]),
      tabsBar,
      previewPane
    ]);

    const body = el('div', { class: 'sim-body' }, [leftCol, rightCol]);
    const root = el('section', { class: 'simulator', id: 'api-simulator', 'data-testid': 'api-simulator', 'data-endpoint': endpoint.path }, [
      el('div', { class: 'sim-header' }, [
        el('h2', { text: '交互式请求模拟器' }),
        el('span', { class: 'sim-local-tag', text: '本地沙箱 · 不发送外部请求' })
      ]),
      errorsBox,
      body,
      responseBox
    ]);

    renderPreview();
    return root;
  }

  // ---------- Changelog ----------
  function renderChangelog() {
    const container = document.getElementById('article-container');
    container.textContent = '';
    document.getElementById('toc-container').textContent = '';

    container.appendChild(el('nav', { class: 'breadcrumbs' }, [el('a', { href: '#/changelog', text: '发布与变更' }), el('span', { text: ' / ' })]));
    container.appendChild(el('h1', { class: 'article-title', text: '更新日志' }));
    container.appendChild(el('p', { class: 'article-summary', text: 'NexusGate API 网关与开发者平台版本演进记录，包含新功能、破坏性变更、修复与废弃说明。' }));

    const releases = DATA.changelog.releases;
    const types = ['全部', '新增', '变更', '修复', '废弃'];
    function countFor(t) {
      if (t === '全部') return releases.reduce((acc, r) => acc + r.items.length, 0);
      return releases.reduce((acc, r) => acc + r.items.filter(i => i.type === t).length, 0);
    }

    const filterBar = el('div', { class: 'changelog-filters', 'data-testid': 'changelog-filters', role: 'toolbar', 'aria-label': '按变更类型筛选' });
    const timeline = el('div', { class: 'changelog-timeline', 'data-testid': 'changelog-timeline' });

    function renderFiltered() {
      timeline.textContent = '';
      filterBar.querySelectorAll('.filter-chip').forEach(b => b.classList.toggle('active', b.dataset.filter === state.changelogFilter));
      const visible = releases
        .map(r => Object.assign({}, r, { items: state.changelogFilter === '全部' ? r.items : r.items.filter(i => i.type === state.changelogFilter) }))
        .filter(r => r.items.length > 0);

      visible.forEach(r => {
        const head = el('div', { class: 'release-head' }, [
          el('span', { class: 'version-tag', text: 'v' + r.version }),
          el('span', { class: 'release-date', text: r.date })
        ]);
        if (r.breaking) head.appendChild(el('span', { class: 'breaking-badge', text: '含破坏性变更' }));
        const ul = el('ul', { class: 'changelog-items' });
        r.items.forEach(it => {
          const span = el('span');
          appendInlineMarkdown(span, it.text);
          ul.appendChild(el('li', { class: 'changelog-item', 'data-item-type': it.type }, [
            el('span', { class: 'type-tag type-' + it.type, text: it.type }), span
          ]));
        });
        timeline.appendChild(el('article', { class: 'changelog-release', 'data-version': r.version }, [
          head, el('h2', { class: 'release-title', text: r.title }), ul
        ]));
      });
    }

    types.forEach(t => {
      const b = el('button', { type: 'button', class: 'filter-chip' + (state.changelogFilter === t ? ' active' : ''), 'data-filter': t }, [`${t} (${countFor(t)})`]);
      b.addEventListener('click', () => { state.changelogFilter = t; renderFiltered(); });
      filterBar.appendChild(b);
    });

    container.appendChild(filterBar);
    container.appendChild(timeline);
    renderFiltered();
    document.getElementById('changelog-link').classList.add('active');
  }

  // ---------- Article render ----------
  function renderDoc(pageId) {
    const ds = currentDocSet();
    const doc = ds.pages[pageId] || ds.pages[ds.defaultPage];
    const container = document.getElementById('article-container');
    container.textContent = '';
    document.getElementById('changelog-link').classList.remove('active');

    // Breadcrumbs
    container.appendChild(el('nav', { class: 'breadcrumbs', 'aria-label': '面包屑导航' }, [
      el('a', { href: '#/doc/' + ds.defaultPage, text: '文档' }),
      el('span', { text: ' / ' }),
      el('a', { href: '#/doc/' + ds.defaultPage, text: groupTitle(doc.group) }),
      el('span', { text: ' / ' }),
      el('span', { style: 'color:var(--primary);font-weight:600', text: doc.title })
    ]));

    container.appendChild(el('h1', { class: 'article-title', text: doc.title }));
    container.appendChild(el('p', { class: 'article-summary', text: doc.summary }));
    container.appendChild(el('div', { class: 'article-meta' }, [
      el('span', { class: 'meta-pill', text: '更新于 ' + (doc.updatedAt || ds.releaseDate) }),
      el('span', { class: 'meta-pill ver', text: 'v' + ds.version + ' ' + ds.statusLabel })
    ]));

    const body = el('div', { class: 'article-body' });
    container.appendChild(body);

    if (doc.versionDiffNote) {
      body.appendChild(el('div', { class: 'callout callout-warning version-diff-note', 'data-testid': 'version-diff' }, [
        el('div', {}, [el('div', { class: 'callout-title', text: '版本差异说明' }), el('div', { class: 'callout-body', text: doc.versionDiffNote })])
      ]));
    }

    if (doc.endpoint) {
      const ep = doc.endpoint;
      const copyUrlBtn = el('button', { class: 'btn btn-secondary', type: 'button', style: 'height:30px;padding:0 10px;font-size:12px' }, ['复制 URL']);
      copyUrlBtn.addEventListener('click', () => copyText(ep.baseUrl + ep.path, copyUrlBtn));
      body.appendChild(el('div', { class: 'endpoint-banner' }, [
        el('span', { class: 'method-badge method-' + ep.method, text: ep.method }),
        el('code', { class: 'endpoint-path', text: ep.path }),
        copyUrlBtn
      ]));
    }

    // Render blocks; group consecutive code blocks into multi-language tabs
    const blocks = doc.blocks || [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.type === 'code') {
        const group = [b];
        while (i + 1 < blocks.length && blocks[i + 1].type === 'code' && group.length < 3) {
          // Only merge bash/python/javascript groups on quickstart or consecutive distinct langs
          group.push(blocks[++i]);
        }
        const langs = group.map(x => (x.lang || '').toLowerCase());
        const isMultiLangDemo = group.length > 1 && (langs.includes('python') || langs.includes('javascript')) && !langs.every(l => l === 'bash');
        if (isMultiLangDemo) body.appendChild(buildCodeTabs(group));
        else group.forEach(gb => body.appendChild(buildCodeBlock(gb)));
      } else {
        const node = renderBlock(b);
        if (node) body.appendChild(node);
      }
    }

    // Endpoint params table + simulator
    if (doc.endpoint) {
      body.appendChild(el('h2', { id: 'request-params' }, ['请求参数']));
      body.appendChild(buildParamsTable(doc.endpoint));
      body.appendChild(buildSimulator(doc.endpoint));

      body.appendChild(el('h2', { id: 'error-codes' }, ['通用错误码参考']));
      body.appendChild(buildTable(['HTTP 状态码', '错误码 code', '说明'], [
        ['400', 'invalid_request_error', '参数类型错误、缺失或超出范围'],
        ['401', 'invalid_api_key', '密钥无效或已吊销'],
        ['429', 'rate_limit_exceeded', '超出限流配额，请遵循 Retry-After 退避']
      ]));
    }

    // TOC + version diff card
    renderToc(body, ds);

    // Highlight matches if search query active
    if (state.query.trim()) highlightBodyMatches();
  }

  function renderToc(body, ds) {
    const toc = document.getElementById('toc-container');
    toc.textContent = '';
    toc.appendChild(el('p', { class: 'toc-title', text: '本页目录' }));
    const ul = el('ul', { class: 'toc-list' });
    body.querySelectorAll('h2[id]').forEach((h, idx) => {
      const a = el('a', { class: 'toc-link' + (idx === 0 ? ' active' : ''), href: '#' + h.id, text: h.textContent });
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        ul.querySelectorAll('.toc-link').forEach(x => x.classList.remove('active'));
        a.classList.add('active');
      });
      ul.appendChild(el('li', {}, [a]));
    });
    toc.appendChild(ul);

    const card = el('div', { class: 'toc-diff-card' }, [
      el('strong', { text: `当前文档版本 v${ds.version}` }),
      el('div', { text: ds.versionNotes }),
      el('a', { href: '#/changelog', text: '查看完整更新日志 →', style: 'display:inline-block;margin-top:8px' })
    ]);
    toc.appendChild(card);
  }

  // ---------- Router ----------
  function parseHash() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (raw.startsWith('/changelog')) return { type: 'changelog' };
    const m = raw.match(/^\/doc\/([^?]+)/);
    if (m) return { type: 'doc', id: decodeURIComponent(m[1]) };
    return null;
  }

  function handleRoute() {
    const parsed = parseHash();
    const ds = currentDocSet();
    if (!parsed) {
      state.route = { type: 'doc', id: ds.defaultPage };
      if ((window.location.hash || '') !== '#/doc/' + ds.defaultPage) {
        history.replaceState(null, '', '#/doc/' + encodeURIComponent(ds.defaultPage));
      }
    } else if (parsed.type === 'changelog') {
      state.route = { type: 'changelog' };
    } else {
      if (!ds.pages[parsed.id]) {
        const fallback = ds.defaultPage;
        state.route = { type: 'doc', id: fallback };
        history.replaceState(null, '', '#/doc/' + encodeURIComponent(fallback));
        showNotice(`文档「${parsed.id}」在 v${ds.version} 中不存在，已回退至默认页。`);
      } else {
        state.route = { type: 'doc', id: parsed.id };
      }
    }
    renderSidebarTree();
    if (state.query.trim()) {
      document.getElementById('nav-tree').hidden = true;
      document.getElementById('search-panel').hidden = false;
    }
    if (state.route.type === 'changelog') renderChangelog();
    else renderDoc(state.route.id);
    closeMobileSidebar();
  }

  // ---------- Mobile sidebar drawer ----------
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');

  function openMobileSidebar() {
    sidebar.classList.add('open');
    backdrop.hidden = false;
    mobileMenuBtn.setAttribute('aria-expanded', 'true');
  }
  function closeMobileSidebar() {
    if (!sidebar.classList.contains('open')) return;
    sidebar.classList.remove('open');
    backdrop.hidden = true;
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  // ---------- Wire global events ----------
  document.getElementById('theme-toggle').addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    applyTheme();
  });

  document.getElementById('version-select').addEventListener('change', (e) => switchVersion(e.target.value));

  const searchInput = document.getElementById('search-input');
  let searchTimer = null;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const val = e.target.value;
    searchTimer = setTimeout(() => runSearch(val), 100);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      searchInput.value = '';
      runSearch('');
      searchInput.blur();
    } else if (e.key === 'Enter') {
      const first = document.querySelector('.search-result');
      if (first) { e.preventDefault(); first.click(); }
    }
  });

  function clearSearch() {
    searchInput.value = '';
    runSearch('');
    searchInput.focus();
  }
  document.getElementById('search-clear').addEventListener('click', clearSearch);
  document.getElementById('search-clear-top').addEventListener('click', clearSearch);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    if (e.key === 'Escape') closeMobileSidebar();
  });

  mobileMenuBtn.addEventListener('click', () => {
    if (sidebar.classList.contains('open')) closeMobileSidebar();
    else openMobileSidebar();
  });
  document.getElementById('mobile-close-btn').addEventListener('click', closeMobileSidebar);
  backdrop.addEventListener('click', closeMobileSidebar);

  document.getElementById('open-simulator-btn').addEventListener('click', () => {
    const ds = currentDocSet();
    const targetId = (state.route.type === 'doc' && ds.pages[state.route.id] && ds.pages[state.route.id].endpoint)
      ? state.route.id
      : (ds.pages['api-chat-completions'] ? 'api-chat-completions' : Object.keys(ds.pages).find(k => ds.pages[k].endpoint));
    if (state.route.type === 'doc' && state.route.id === targetId) {
      const sim = document.getElementById('api-simulator');
      if (sim) sim.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.location.hash = '#/doc/' + encodeURIComponent(targetId);
      setTimeout(() => {
        const sim = document.getElementById('api-simulator');
        if (sim) sim.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  });

  window.addEventListener('hashchange', handleRoute);

  // Expose small inspection hook for tests (read-only state summary)
  window.__NEXUS_APP__ = {
    getState: () => ({ version: state.version, theme: state.theme, route: state.route, query: state.query })
  };

  // Boot
  applyTheme();
  applyVersionUI();
  handleRoute();
})();
