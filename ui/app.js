/* Яйцерез — интерфейс */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};

const ICON = {
  video: '<svg viewBox="0 0 16 16" width="16" height="16"><rect x="1.5" y="3.5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10.5 7l4-2.2v6.4l-4-2.2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  mic: '<svg viewBox="0 0 16 16" width="16" height="16"><rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 7.5a5 5 0 0010 0M8 12.5v2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  x: '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M4.5 2.8v10.4L13 8z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" width="16" height="16"><rect x="3.5" y="2.8" width="3" height="10.4" rx="0.8" fill="currentColor"/><rect x="9.5" y="2.8" width="3" height="10.4" rx="0.8" fill="currentColor"/></svg>',
  chev: '<svg viewBox="0 0 12 12" width="10" height="10"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 12 12" width="11" height="11"><path d="M2.5 6.2l2.3 2.3L9.6 3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sun: '<svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M13.5 9.5A5.5 5.5 0 016.5 2.5a5.5 5.5 0 107 7z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  auto: '<svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="5.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 2.2a5.8 5.8 0 010 11.6z" fill="currentColor"/></svg>',
  screen: '<svg viewBox="0 0 16 16" width="16" height="16"><rect x="1.5" y="2.5" width="13" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 14h5M8 11.5V14" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  eye: '<svg viewBox="0 0 16 16" width="15" height="15"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>',
  eyeOff: '<svg viewBox="0 0 16 16" width="15" height="15"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".5"/><path d="M3 13L13 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  vol: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z" fill="currentColor"/><path d="M10.3 5.6a3.4 3.4 0 010 4.8M12 3.9a5.8 5.8 0 010 8.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z" fill="currentColor"/><path d="M10.5 6l3.5 4M14 6l-3.5 4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
};

/* ---------- мост к Python ---------- */
const MOCKED = /[?&]mock/.test(location.search);
const ready = new Promise((res) => {
  if (window.pywebview && window.pywebview.api) return res();
  window.addEventListener('pywebviewready', () => res());
  if (MOCKED) setTimeout(() => { window.pywebview = { api: Mock.api }; res(); }, 30);
});
async function api(name, ...args) {
  await ready;
  return window.pywebview.api[name](...args);
}

/* ---------- состояние ---------- */
const S = {
  settings: {}, files: [], model: null, version: '', modelState: 'loading', busy: false, busyFrac: 0, cachePath: null,
  analysis: null, plan: null, overrides: {}, wordOverrides: {}, trims: {}, filter: 'all', view: 'files', follow: true,
  ready: [], proxyDone: 0,
};

/* ---------- форматирование ---------- */
const pad2 = (n) => String(n).padStart(2, '0');
function clock(t) {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${pad2(m % 60)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}
function human(sec) {
  sec = Math.round(sec || 0);
  if (sec < 60) return `${sec} ${t('u_s')}`;
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return s ? `${m} ${t('u_min')} ${s} ${t('u_s')}` : `${m} ${t('u_min')}`;
  return `${Math.floor(m / 60)} ${t('u_h')} ${m % 60} ${t('u_min')}`;
}
const secFmt = (v) => (LANG === 'ru' ? v.toFixed(2).replace('.', ',') : v.toFixed(2)) + ' ' + t('sec');

/* ---------- тема и язык ---------- */
const THEMES = ['system', 'light', 'dark'];
function applyTheme(th) {
  const dark = th === 'dark' || (th === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  try { localStorage.setItem('theme', th); } catch (e) { /* нет хранилища */ }
  if (window.TL) TL.theme();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(S.settings.theme || 'system'));

function segControl(box, options, value, onPick) {
  box.innerHTML = '';
  for (const [val, label] of options) {
    const b = h('button', { class: val === value ? 'on' : '' }, label);
    b.addEventListener('click', () => { box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onPick(val); });
    box.append(b);
  }
}
function renderAppSettings() {
  segControl($('#langSeg'), [['ru', 'Русский'], ['en', 'English']], LANG, (l) => setLang(l, true));
  segControl($('#themeSeg'), THEMES.map((th) => [th, t('theme_' + th)]), S.settings.theme || 'system', (th) => {
    S.settings.theme = th; applyTheme(th); api('save_settings', { theme: th });
  });
  renderModelCallout();
  loadRecent();
  segControl($('#asrSeg'), [['gigaam', 'GigaAM-v3'], ['auto', LANG === 'ru' ? 'Авто' : 'Auto'], ['whisper', 'Whisper']], S.settings.asr_engine || 'auto', (v) => {
    S.settings.asr_engine = v; api('save_settings', { asr_engine: v });
  });
  $('#asrDesc').textContent = LANG === 'ru' ? 'Для русской речи: GigaAM-v3 без подмены. В режиме «Авто» при сбое GigaAM используется Whisper.' : 'For Russian speech: GigaAM-v3 without fallback. Auto falls back to Whisper if GigaAM fails.';
  loadLlm();
  loadLearn();
  renderStyle();
  renderUpdate();
  renderHotkeys();
  $('#aboutLine').textContent = t('about', 'v' + (S.version || ''));
}
function fmtBytes(n) {
  const u = LANG === 'ru' ? ['Б', 'КБ', 'МБ', 'ГБ'] : ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0).replace('.', LANG === 'ru' ? ',' : '.')} ${u[i]}`;
}
async function loadCacheInfo() {
  const c = await api('cache_info');
  if (!c) return;
  S.cachePath = c.path;
  $('#cacheDesc').textContent = t('cache_desc', c.path, fmtBytes(c.size));
}
$('#cacheOpen').addEventListener('click', () => S.cachePath && api('open_folder', S.cachePath));
$('#cacheClear').addEventListener('click', async () => {
  const c = await api('clear_cache');
  if (!c) { toast(t('busy_clear'), { error: true }); return; }
  $('#cacheDesc').textContent = t('cache_desc', c.path, fmtBytes(c.size));
  toast(t('cleared'));
});

function setLang(l, save) {
  LANG = l === 'en' ? 'en' : 'ru';
  try { localStorage.setItem('lang', LANG); } catch (e) { /* нет хранилища */ }
  applyStaticText();
  renderTools();
  if (save) api('set_lang', LANG);
  // перерисовать всё, что зависит от языка
  renderSettings($('#settings'), SETTINGS_MAIN, onMainSetting);
  renderFiles();
  renderAppSettings();
  renderModelState();
  if (S.cachePath) loadCacheInfo();
  if (S.analysis) {
    renderSettings($('#liveSettings'), SETTINGS_LIVE, onLiveSetting);
    renderResult(true);
  }
  if (S.view === 'progress') renderSteps(true);
}

/* ---------- статус в боковой панели ---------- */
function renderModelState() {
  const el = $('#wstat');
  let st = S.modelState || 'loading', text;
  if (S.busy) { st = 'busy'; text = t('m_busy', Math.round((S.busyFrac || 0) * 100)); }
  else text = t({ loading: 'm_loading', ready: 'm_ready', error: 'm_error' }[st]);
  el.dataset.s = st;
  $('#wstatText').textContent = text;
  el.title = st === 'error' ? (S.modelError || '') : '';
}

/* ---------- окно без рамки: перетаскивание, ресайз, кнопки ---------- */
document.querySelectorAll('.resize').forEach((el) => el.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return; e.preventDefault(); api('win_resize', el.dataset.e);
}));
const NO_DRAG = 'button, input, .item, .menu, a, .seg, .switch';
function dragZone(el) {
  el.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest(NO_DRAG)) return;
    e.preventDefault(); api('win_drag');
  });
  el.addEventListener('dblclick', (e) => { if (!e.target.closest(NO_DRAG)) toggleMax(); });
}
dragZone($('#topbar')); dragZone($('#ws'));
async function toggleMax() {
  const maxed = await api('win_toggle_max');
  document.body.classList.toggle('maxed', !!maxed);
  $('#maxIcon').innerHTML = maxed
    ? '<rect x="2.5" y=".5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor"/><path d="M.5 3v5a1.5 1.5 0 0 0 1.5 1.5h5" fill="none" stroke="currentColor"/>'
    : '<rect x=".5" y=".5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor"/>';
}
document.querySelectorAll('.winctl button').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.w === 'min') api('win_min');
  if (b.dataset.w === 'max') toggleMax();
  if (b.dataset.w === 'close') askClose();
}));

/* ---------- навигация ---------- */
document.querySelectorAll('.nav .item').forEach((it) => it.addEventListener('click', () => {
  const go = it.dataset.go;
  if (go === 'files') show(S.busy ? 'progress' : 'files');
  else if (go === 'result') { if (S.analysis) show('result'); }
  else if (go === 'settings') show('settings');
}));

/* ---------- меню ---------- */
const menu = $('#menu');
function openMenu(anchor, title, items) {
  menu.innerHTML = '';
  if (title) menu.append(h('div', { class: 'menu-title' }, title));
  for (const it of items) {
    if (it.dot) it.pre = h('i', { class: 'lab-dot', style: `background:var(--lab-${it.dot})` });
    const row = h('div', { class: 'menu-item' + (it.on ? ' hl' : '') });
    if (it.pre) row.append(it.pre);
    if (it.icon) row.append(h('span', { html: it.icon, style: 'display:inline-flex;color:var(--text-2)' }));
    row.append(it.tag ? h('span', { class: 'tag ' + it.tag }, it.label) : h('span', {}, it.label));
    if (it.on) row.append(h('span', { class: 'tick', html: ICON.check }));
    else if (it.sub) row.append(h('span', { class: 'sub' }, it.sub));
    row.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); it.fn(); });
    menu.append(row);
  }
  menu.hidden = false;
  const r = anchor.getBoundingClientRect();
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let x = r.left, y = r.bottom + 4;
  if (x + mw > innerWidth - 8) x = Math.max(8, r.right - mw);
  if (y + mh > innerHeight - 8) y = Math.max(8, r.top - mh - 4);
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
  menu.style.animation = 'none'; void menu.offsetWidth; menu.style.animation = '';
}
function closeMenu() { menu.hidden = true; }
document.addEventListener('mousedown', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

/* ---------- уведомления ---------- */
function toast(text, opts = {}) {
  const el = h('div', { class: 'toast' + (opts.error ? ' error' : '') }, h('span', {}, text));
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 220); };
  if (opts.action) el.append(h('button', { onclick: () => { opts.action.fn(); kill(); } }, opts.action.label));
  $('#toasts').append(el);
  setTimeout(kill, opts.ms || 4200);
  return kill;
}

/* ---------- экраны ---------- */
const VIEWS = ['files', 'progress', 'result', 'settings'];
function show(view) {
  if (S.view === view) return;
  S.view = view;
  for (const v of VIEWS) {
    const el = $('#view-' + v);
    if (v === view) { el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
    else el.hidden = true;
  }
  const nav = view === 'progress' ? 'files' : view;
  document.querySelectorAll('.nav .item').forEach((it) => it.classList.toggle('on', it.dataset.go === nav));
  $('#navResult').classList.toggle('disabled', !S.analysis);
  $('#views').scrollTop = 0;
  if (view !== 'result') Player.pause();
  if (view === 'settings') loadCacheInfo();
  if (view === 'result' && window.TL) requestAnimationFrame(() => TL.theme());
}
$('#views').addEventListener('scroll', (e) => $('#topbar').classList.toggle('scrolled', e.target.scrollTop > 4));

/* ---------- настройки ---------- */
// Только то, что реально меняют. Остальное (раскладка пауз, выравнивание, выбор дубля, звук камеры,
// запись экрана в XML) стоит в лучшем значении по умолчанию и в интерфейсе не показывается.
const SETTINGS_MAIN = [
  { key: 'remove_silence', type: 'toggle', label: 's_silence', desc: 's_silence_d', children: [
    { key: 'pause', type: 'slider', label: 's_pause', desc: 's_pause_d', min: -0.3, max: 1, step: 0.01, fmt: 'pause', marks: [0] },
    { key: 'cut_breaths', type: 'toggle', label: 's_breaths', desc: 's_breaths_d', children: [
      { key: 'breath_sens', type: 'slider', label: 's_bsens', min: 0, max: 1, step: 0.05, fmt: 'pct' },
      { key: 'breath_mode', type: 'seg', label: 's_bmode', desc: 's_bmode_d', options: [['all', 's_bmode_all'], ['edges', 's_bmode_edges']] },
    ] },
  ] },
  { key: 'drop_bad_takes', type: 'toggle', label: 's_takes', desc: 's_takes_d', children: [
    { key: 'takes_strictness', type: 'seg', label: 's_strict', desc: 's_strict_d', options: [['soft', 's_strict_soft'], ['medium', 's_strict_medium'], ['strict', 's_strict_strict']] },
    { key: 'keep_alternates', type: 'toggle', label: 's_alts', desc: 's_alts_d' },
  ] },
  { key: 'cut_profanity', type: 'toggle', label: 's_prof', desc: 's_prof_d' },
  { key: 'cut_fillers', type: 'toggle', label: 's_fill', desc: 's_fill_d' },
  { key: 'cut_words', type: 'words', label: 's_words', desc: 's_words_d' },
  { key: 'language', type: 'select', label: 's_lang', options: [['ru', 's_lang_ru'], ['en', 's_lang_en'], ['auto', 's_lang_auto']] },
];
const byKey = (k) => SETTINGS_MAIN.find((d) => d.key === k);
// в окне монтажа — всё, что пересчитывается мгновенно
const SETTINGS_LIVE = [byKey('remove_silence'), byKey('drop_bad_takes'), byKey('cut_profanity'), byKey('cut_fillers'), byKey('cut_words')];

function wordsEditor(d, onChange) {
  const box = h('div', { class: 'chips' });
  const input = h('input', { class: 'chip-input', placeholder: t('words_add'), spellcheck: 'false' });
  const render = () => {
    box.innerHTML = '';
    for (const w of S.settings[d.key] || []) {
      const x = h('button', { class: 'chip-x', html: ICON.x, title: t('remove') });
      x.addEventListener('click', () => {
        S.settings[d.key] = (S.settings[d.key] || []).filter((z) => z !== w);
        render(); onChange(d.key);
      });
      box.append(h('span', { class: 'chip-word' }, w, x));
    }
    box.append(input);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    const v = input.value.trim().toLowerCase();
    if (!v) return;
    const list = S.settings[d.key] || [];
    if (!list.includes(v)) S.settings[d.key] = [...list, v];
    input.value = '';
    render(); input.focus(); onChange(d.key);
  });
  render();
  return box;
}

function renderSettings(box, defs, onChange) {
  box.innerHTML = '';
  const subs = [];
  const build = (parent, list) => {
    for (const d of list) {
      let row;
      const v = S.settings[d.key];
      const text = h('div', { class: 'set-text' }, h('div', { class: 'set-label' }, t(d.label)), d.desc ? h('div', { class: 'set-desc' }, t(d.desc)) : null);
      if (d.type === 'toggle') {
        const sw = h('div', { class: 'switch' + (v ? ' on' : '') });
        row = h('div', { class: 'set-row click' }, text, sw);
        row.addEventListener('click', () => {
          S.settings[d.key] = !S.settings[d.key];
          sw.classList.toggle('on', S.settings[d.key]);
          syncSubs();
          onChange(d.key);
        });
      } else if (d.type === 'slider') {
        row = h('div', { class: 'slider-row' }, text);
        row.append(slider(d, (val, final) => { S.settings[d.key] = val; onChange(d.key, !final); }));
      } else if (d.type === 'seg') {
        const seg = h('div', { class: 'seg' });
        for (const [val, lab] of d.options) {
          const b = h('button', { class: v === val ? 'on' : '' }, t(lab));
          b.addEventListener('click', () => {
            S.settings[d.key] = val;
            seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
            onChange(d.key);
          });
          seg.append(b);
        }
        row = h('div', { class: 'set-row' + (d.desc ? ' col' : '') }, text, seg);
      } else if (d.type === 'select') {
        const cur = () => t((d.options.find((o) => o[0] === S.settings[d.key]) || d.options[0])[1]);
        const btn = h('button', { class: 'select' }, h('span', {}, cur()), h('span', { html: ICON.chev }));
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openMenu(btn, t(d.label), d.options.map(([val, lab]) => ({
            label: t(lab), on: S.settings[d.key] === val,
            fn: () => { S.settings[d.key] = val; btn.firstChild.textContent = t(lab); onChange(d.key); },
          })));
        });
        row = h('div', { class: 'set-row click', onclick: () => btn.click() }, text, btn);
      } else if (d.type === 'words') {
        row = h('div', { class: 'set-row col' }, text, wordsEditor(d, onChange));
      }
      parent.append(row);
      if (d.children) {
        const sub = h('div', { class: 'set-sub' });
        build(sub, d.children);
        parent.append(sub);
        subs.push([d.key, sub, !!d.childrenWhenOff]);
      }
    }
  };
  // раскрытие вложенных блоков: анимируем высоту, а в покое высота не ограничена — так вложенный блок
  // внутри блока не обрезается, когда раскрывается
  const syncSubs = (animate = true) => {
    for (const [key, sub, inverted] of subs) {
      const open = inverted ? !S.settings[key] : !!S.settings[key];
      const isClosed = sub.classList.contains('closed');
      if (open && isClosed) {
        sub.style.maxHeight = animate ? sub.scrollHeight + 'px' : 'none';
        sub.classList.remove('closed');
        if (animate) setTimeout(() => { if (!sub.classList.contains('closed')) sub.style.maxHeight = 'none'; }, 300);
      } else if (!open && !isClosed) {
        sub.style.maxHeight = sub.scrollHeight + 'px';
        void sub.offsetHeight;
        sub.classList.add('closed');
      } else if (open) {
        sub.style.maxHeight = 'none';
      }
    }
  };
  build(box, defs);
  for (const [key, sub, inverted] of subs) {
    const open = inverted ? !S.settings[key] : !!S.settings[key];
    sub.classList.toggle('closed', !open);
    sub.style.maxHeight = open ? 'none' : '0px';
  }
}

function slider(d, onInput) {
  const el = h('div', { class: 'slider' }, h('div', { class: 'track' }), h('div', { class: 'fill' }), h('div', { class: 'knob' }));
  for (const m of d.marks || []) el.append(h('div', { class: 'mark', style: `left:${(m - d.min) / (d.max - d.min) * 100}%` }));
  const val = h('div', { class: 'slider-val' });
  const wrap = h('div', { class: 'slider-wrap' }, el, val);
  const set = (v) => {
    v = Math.min(d.max, Math.max(d.min, Math.round(v / d.step) * d.step));
    v = +v.toFixed(3);
    const p = (v - d.min) / (d.max - d.min) * 100;
    el.querySelector('.fill').style.width = p + '%';
    el.querySelector('.knob').style.left = p + '%';
    val.textContent = d.fmt === 'pct' ? Math.round(v * 100) + '%'
      : d.fmt === 'pause' ? (Math.abs(v) < 0.005 ? t('p_butt') : v < 0 ? t('p_overlap', secFmt(-v)) : secFmt(v))
      : secFmt(v);
    return v;
  };
  let cur = set(S.settings[d.key] ?? d.min);
  const fromEvent = (e) => {
    const r = el.getBoundingClientRect();
    return d.min + (Math.min(Math.max(e.clientX - r.left, 0), r.width) / r.width) * (d.max - d.min);
  };
  const move = (e) => { const v = set(fromEvent(e)); if (v !== cur) { cur = v; onInput(v, false); } };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); el.classList.add('drag'); move(e); });
  el.addEventListener('pointermove', (e) => { if (el.classList.contains('drag')) move(e); });
  el.addEventListener('pointerup', () => { el.classList.remove('drag'); onInput(cur, true); });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const v = set(cur + (e.deltaY < 0 ? d.step : -d.step));
    if (v !== cur) { cur = v; onInput(v, true); }
  }, { passive: false });
  return wrap;
}

/* ---------- экран 1: файлы ---------- */
function renderFiles() {
  const rows = $('#fileRows');
  const has = S.files.length > 0;
  $('#dropEmpty').hidden = has;
  $('#fileTable').hidden = !has;
  rows.innerHTML = '';
  const ORD = { video: 0, screen: 1, audio: 2 };
  const sorted = [...S.files].sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, undefined, { numeric: true }) : ORD[a.kind] - ORD[b.kind]));
  const frag = document.createDocumentFragment();
  sorted.forEach((f, i) => {
    const KT = { video: ['blue', 'kind_video'], screen: ['purple', 'kind_screen'], audio: ['orange', 'kind_audio'] }[f.kind] || ['gray', 'kind_video'];
    const kindTag = h('span', { class: 'tag click ' + KT[0] }, t(KT[1]));
    kindTag.addEventListener('click', (e) => {
      e.stopPropagation();
      openMenu(kindTag, t('file_type'), [
        { label: t('kind_video'), tag: 'blue', on: f.kind === 'video', fn: () => setKind(f, 'video') },
        { label: t('kind_screen'), tag: 'purple', sub: t('kind_screen_d'), on: f.kind === 'screen', fn: () => setKind(f, 'screen') },
        { label: t('kind_audio'), tag: 'orange', on: f.kind === 'audio', fn: () => setKind(f, 'audio') },
      ]);
    });
    const x = h('button', { class: 'icon-btn x', title: t('remove'), html: ICON.x });
    // несколько звуковых дорожек в файле (OBS: микрофон и звук компьютера) — какая из них речь
    let voiceTag = null;
    if (f.streams > 1) {
      voiceTag = h('span', { class: 'tag click gray voice-tag', title: t('voice_stream', (f.voice || 0) + 1, f.streams) + '. ' + t('voice_pick_d') }, t('voice_short', (f.voice || 0) + 1, f.streams));
      voiceTag.addEventListener('click', (e) => {
        e.stopPropagation();
        openMenu(voiceTag, t('voice_pick'), Array.from({ length: f.streams }, (_, k) => {
          const lv = (f.levels || [])[k];
          return { label: t('stream_n', k + 1), sub: !lv ? '' : lv[1] <= -60 ? t('stream_silent') : t('stream_level', Math.round(lv[0])),
            on: (f.voice || 0) === k, fn: async () => { f.voice = k; await api('set_voice', f.id, k); renderFiles(); } };
        }));
      });
    }
    const row = h('div', { class: 'db-row', style: `animation-delay:${Math.min(i, 12) * 18}ms` },
      h('div', { class: 'name', title: f.path }, h('span', { html: f.kind === 'audio' ? ICON.mic : f.kind === 'screen' ? ICON.screen : ICON.video, style: 'display:inline-flex' }), h('span', { class: 'ell' }, f.name)),
      h('div', {}, kindTag, voiceTag),
      h('div', { class: 'info' }, fileInfo(f) + (f.noaudio && f.kind === 'video' ? ' · ' + t('no_audio') : '')),
      h('div', { class: 'dur' }, clock(f.duration)),
      h('div', {}, x));
    x.addEventListener('click', () => {
      row.classList.add('leaving');
      setTimeout(() => { S.files = S.files.filter((z) => z.id !== f.id); api('remove_file', f.id); renderFiles(); }, 170);
    });
    frag.append(row);
  });
  rows.append(frag);
  const videos = S.files.filter((f) => f.kind === 'video').length;
  const mics = S.files.filter((f) => f.kind === 'audio').length;
  const scrN = S.files.filter((f) => f.kind === 'screen').length;
  const audioOnly = videos === 0 && mics > 0;
  const total = S.files.filter((f) => f.kind === (audioOnly ? 'audio' : 'video')).reduce((a, f) => a + f.duration, 0);
  $('#startBtn').disabled = videos === 0 && mics === 0;
  $('#startHint').textContent = videos === 0 && mics === 0 ? t('hint_none')
    : audioOnly ? t('hint_audio_only', mics) + ' · ' + human(total)
    : t('files_hint', videos, mics) + (scrN ? t('hint_screens', scrN) : '') + ' · ' + human(total) + (mics ? '' : t('hint_nomic'));
}
function fileInfo(f) {
  if (f.w == null) return f.info || '';
  if ((f.kind === 'video' || f.kind === 'screen') && !f.noVideo) return `${f.w}×${f.h} · ${+f.fps.toFixed(3)} ${t('u_fps')}`;
  const ch = f.ch === 1 ? t('mono') : f.ch === 2 ? t('stereo') : `${f.ch} ch`;
  return `${(f.sr / 1000).toLocaleString(LANG)} ${t('u_khz')} · ${ch}`;
}
async function setKind(f, kind) {
  if ((kind === 'video' || kind === 'screen') && f.noVideo) { toast(t('no_video_in_file'), { error: true }); return; }
  f.kind = kind;
  await api('set_kind', f.id, kind);
  renderFiles();
}
async function pick() { addResult(await api('pick_files')); }
function addResult(res) {
  $('#dragOverlay').classList.remove('on');
  if (!res) return;
  S.files.push(...res.added);
  renderFiles();
  if (res.added.length) toast(t('added', res.added.length));
  else if (!res.errors.length) toast(t('nothing_added'));
  for (const e of res.errors.slice(0, 3)) toast(e, { error: true });
}
document.querySelectorAll('[data-action="pick"]').forEach((b) => b.addEventListener('click', pick));

// перетаскивание: пути файлов получает Python, здесь только подсветка
let dragDepth = 0;
const isProjectFile = (file) => /\.yaitserez$/i.test(file.name);
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  if (S.view === 'progress') return;
  dragDepth++;
  const project = Array.from(e.dataTransfer?.files || []).some(isProjectFile);
  $('#dragOverlay [data-i]').textContent = t(project ? 'open_proj' : (S.view === 'result' ? 'drop_track' : 'drop_release'));
  $('#dragOverlay').classList.add('on');
}, true);
window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#dragOverlay').classList.remove('on'); }, true);
window.addEventListener('dragover', (e) => e.preventDefault(), true);
window.addEventListener('drop', async (e) => {
  e.preventDefault(); dragDepth = 0; $('#dragOverlay').classList.remove('on');
  const files = e.dataTransfer && e.dataTransfer.files;
  if (!files || !files.length) return;
  const project = Array.from(files).some(isProjectFile);
  if (project && files.length !== 1) { toast(t('drop_one_project'), { error: true }); return; }
  // WebView2 отдаёт настоящие пути файлов только через это сообщение (как в VoiceType)
  try { window.chrome.webview.postMessageWithAdditionalObjects('FilesDropped', files); } catch (err) { /* обычный браузер */ }
  if (project) {
    const path = await api('dropped_project');
    if (path) await openProject(path);
    else toast(t('drop_project_failed'), { error: true });
    return;
  }
  if (S.view === 'result' && S.analysis) {
    const fake = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) };
    openMenu(fake, t('drop_ask'), [
      { label: t('drop_append'), sub: t('drop_append_d'), fn: () => appendSources(true) },
      { label: t('drop_track'), sub: t('drop_track_d'), fn: async () => tracksAdded(await api('add_tracks_dropped')) },
    ]);
    return;
  }
  if (S.view !== 'files') show('files');
  addResult(await api('take_dropped'));
}, true);

/* ---------- экран 2: обработка ---------- */
const STEPS = ['sync', 'speech', 'takes'];
const stepState = {};
function renderSteps(keep) {
  const box = $('#steps');
  box.innerHTML = '';
  for (const id of STEPS) {
    const st = keep && stepState[id] || { cls: 'wait', frac: 0, msg: t('st_' + id + '_d') };
    if (!keep) stepState[id] = st;
    box.append(h('div', { class: 'step ' + st.cls, id: 'step-' + id },
      h('div', { class: 'check', html: ICON.check }),
      h('div', { class: 'step-body' }, h('div', { class: 'step-title' }, t('st_' + id)), h('div', { class: 'step-msg' }, st.msg),
        h('div', { class: 'bar' }, h('i', { style: `width:${st.frac * 100}%` })))));
  }
}
async function start() {
  renderSteps(false);
  $('#progressMsg').textContent = t('preparing');
  S.busy = true; S.busyFrac = 0; renderModelState();
  show('progress');
  const ok = await api('start', S.settings);
  if (!ok) toast(t('busy'));
}
$('#startBtn').addEventListener('click', start);
$('#cancelBtn').addEventListener('click', () => { $('#progressMsg').textContent = t('stopping'); api('cancel'); });

/* ---------- экран 3: результат ---------- */
const STATUS_TAG = { main: 'green', alt: 'yellow', bad: 'red' };
let COVER = null;   // ручной монтаж: какие фразы реально стоят в монтаже
const phraseStatus = (p) => {
  if (S.manual && COVER) {
    if (COVER.has(p.id)) return 'main';
    const a = S.overrides[p.id] || p.auto;
    return a === 'main' ? 'bad' : a;
  }
  return (S.plan && S.plan.statuses[p.id]) || p.auto;
};
function reasonText(p) {
  if (S.overrides[p.id] != null) return t('r_manual');
  if (S.manual && COVER && !COVER.has(p.id) && (S.overrides[p.id] || p.auto) === 'main') return t('r_manual');
  const r = p.reason;
  if (!r) return '';
  return t('r_' + r[0], ...r.slice(1));
}

let clipIndex = []; // по клипам: фразы, отсортированные по началу — для быстрого поиска текущей фразы
function indexPhrases() {
  clipIndex = S.analysis.clips.map(() => []);
  for (const p of S.analysis.phrases) clipIndex[p.clip].push(p);
  for (const arr of clipIndex) arr.sort((a, b) => a.start - b.start);
}
function phraseAt(clip, tt) {
  const arr = clipIndex[clip];
  if (!arr) return null;
  let lo = 0, hi = arr.length - 1, best = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].start - 0.15 <= tt) { best = m; lo = m + 1; } else hi = m - 1; }
  const p = arr[best];
  return p && tt <= p.end + 0.2 ? p : null;
}

function renderResult(full) {
  if (!S.manual) { S.edl = edlFromPlan(S.plan); S.autoEdl = S.edl; }
  const bad = S.analysis.clips.filter((c) => !c.sync.ok);
  const w = $('#syncWarn');
  if (S.analysis.mics.length && bad.length) {
    w.hidden = false;
    w.innerHTML = '';
    w.append(h('span', { class: 'emoji' }, '⚠️'), h('div', {}, h('b', {}, t('unsynced')), bad.map((c) => c.name).join(', '), h('div', {}, t('unsynced_d'))));
  } else w.hidden = true;
  renderEDL(full);
}

/* ---------- ручной монтаж: куски по порядку ---------- */
function edlFromPlan(plan) {
  return plan.timeline.filter((x) => x.kind === 'main').map((x) => ({ clip: x.clip, in: x.in, out: x.out }));
}
function phrasesIn(clip, a, b) {
  const arr = clipIndex[clip] || [];
  let lo = 0, hi = arr.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].end < a) lo = m + 1; else hi = m; }
  const out = [];
  for (let i = lo; i < arr.length && arr[i].start < b; i++) {
    const p = arr[i], ov = Math.min(b, p.end) - Math.max(a, p.start);
    if (ov > 0.02) out.push(p.id);
  }
  return out;
}
function scrFor(it) {
  const sc = S.analysis.screens || [], c = S.analysis.clips[it.clip];
  if (!sc.length || !c.sync.ok) return undefined;
  const mic = it.in + syncOffset(c, it.in), dur = it.out - it.in, best = {};
  sc.forEach((s, si) => {
    if (!s.sync.ok || s.sync.mic !== c.sync.mic) return;
    const sIn = mic - s.sync.offset, cover = Math.min(sIn + dur, s.duration) - Math.max(sIn, 0);
    const tr = s.track || 0;
    if (cover > 0.04 && (!best[tr] || cover > best[tr][2])) best[tr] = [si, sIn, cover];
  });
  const list = Object.keys(best).sort((a, b) => a - b).map((k) => [best[k][0], +best[k][1].toFixed(3)]);
  return list.length ? list : undefined;
}
function itemsFrom(edl) {
  let tt = 0;
  return edl.map((p, k) => {
    const it = { clip: p.clip, in: p.in, out: p.out, t: +tt.toFixed(4), kind: 'main', k, phrases: phrasesIn(p.clip, p.in, p.out), lab: p.lab, z: p.z, audio: p.audio, vol: p.vol, lvl: p.lvl };
    it.scr = scrFor(it);
    tt += p.out - p.in;
    return it;
  });
}
function renderEDL(full) {
  S.items = itemsFrom(S.edl);
  S.audioItems = Edit.audioLayout(S.items, audioHandles);
  const last = S.items[S.items.length - 1];
  S.dur = last ? last.t + (last.out - last.in) : 0;
  if (S.manual) {
    COVER = new Set();
    for (const it of S.items) for (const id of it.phrases) {
      const p = S.analysis.phrases[id], mid = (p.start + p.end) / 2;
      if (mid >= it.in - 0.05 && mid <= it.out + 0.05) COVER.add(id);
    }
  } else COVER = null;
  renderStats();
  computeCuts();
  TL.setData(S.items, S.dur, S.dur, null, !full);
  Player.setPlan({ timeline: S.items, duration: S.dur, main_duration: S.dur });
  renderProxyNote();
  renderTracks();
  if (full) buildPhrases(); else updatePhrases();
  refreshCutCard();
  renderEditState();
  if (window.ZoomPanel) ZoomPanel.refresh();
}
function renderStats() {
  const c = { main: 0, alt: 0, bad: 0 };
  for (const p of S.analysis.phrases) c[phraseStatus(p)]++;
  const st = S.plan.stats, el = $('#stats');
  el.innerHTML = '';
  el.append(
    h('span', {}, t('footage', human(st.original))), h('span', { class: 'arrow' }, '→'), h('b', {}, t('edited', human(S.dur))),
    h('span', { class: 'arrow' }, '·'), h('span', { class: 'tag green' }, t('n_main', c.main)),
    c.alt ? h('span', { class: 'tag yellow' }, t('n_alt', c.alt)) : '',
    c.bad ? h('span', { class: 'tag red' }, t('n_bad', c.bad)) : '',
    S.manual ? h('span', { class: 'tag blue', title: t('manual_hint') }, t('manual_mode')) : '',
  );
}
function renderEditState() {
  $('#undoBtn').disabled = !Edit.canUndo();
  $('#redoBtn').disabled = !Edit.canRedo();
}
const LIVE_KEYS = ['remove_silence', 'pause', 'cut_breaths', 'breath_sens', 'breath_mode', 'drop_bad_takes', 'takes_strictness', 'keep_alternates', 'cut_profanity', 'cut_fillers', 'cut_words'];
const liveSettings = () => Object.fromEntries(LIVE_KEYS.map((k) => [k, S.settings[k]]));
const curState = () => ({ live: liveSettings(), edl: S.edl, autoEdl: S.autoEdl, manual: S.manual, overrides: { ...S.overrides }, wordOverrides: { ...S.wordOverrides } });
function opResult(edl, op) {
  switch (op.type) {
    case 'split': return Edit.split(edl, op.k, op.src);
    case 'trimIn': return Edit.trimIn(edl, op.k, op.value);
    case 'trimOut': return Edit.trimOut(edl, op.k, op.value);
    case 'roll': return Edit.roll(edl, op.k, op.d);
    case 'audioRoll':
    case 'videoRoll':
    case 'audioFade':
    case 'audioFadeLength': return editSoundCut(edl, op);
    case 'slip': return Edit.slip(edl, op.k, op.d);
    case 'slide': return Edit.slide(edl, op.k, op.d);
    case 'delete': return Edit.rippleDelete(edl, op.ks);
    case 'extract': return Edit.extract(edl, op.a, op.b);
    default: return edl;
  }
}
function commit(newEdl, keepSel) {
  if (newEdl === S.edl) return;
  markDirty();
  Edit.push(curState());
  S.edl = newEdl;
  S.manual = true;
  if (!keepSel) { S.sel = new Set(); S.selCut = null; }
  renderEDL(false);
}
const runOp = (op) => commit(opResult(S.edl, op), ['audioRoll', 'videoRoll', 'audioFade', 'audioFadeLength'].includes(op.type));

const editFrame = () => 1 / (S.analysis?.clips.find((c) => !c.audioOnly)?.fps || 25);
function audioHandles(index, at) {
  const c = S.analysis.clips[index];
  if (!c.sync.ok) return c.hasCameraAudio !== false ? { before: Math.max(0, at), after: Math.max(0, c.duration - at) } : { before: 0, after: 0 };
  const points = c.syncPoints || [];
  const offset = syncOffset(c, at);
  const micAt = at + offset;
  const previous = points.findLast((p) => p.start <= at);
  const next = points.find((p) => p.start > at);
  const duration = S.analysis.micDurations?.[c.sync.mic] ?? Infinity;
  if (micAt < 0 || micAt > duration) return { before: 0, after: 0 };
  return { before: Math.max(0, Math.min(at - (previous?.start ?? 0), micAt)),
           after: Math.max(0, Math.min((next?.start ?? c.duration) - at, duration - micAt)) };
}
function editSoundCut(edl, op) {
  const i = op.k + 1, right = edl[i];
  if (!right) return edl;
  const edge = { ...(right.audio || {}) };
  const frame = editFrame(), round = (n) => +n.toFixed(5);
  let result = edl;
  if (op.type === 'audioRoll') {
    edge.shift = round((S.audioItems[i].t - S.items[i].t) + op.d);
  } else if (op.type === 'videoRoll') {
    result = Edit.roll(edl, op.k, op.d);
    edge.shift = round((edge.shift || 0) - (result[op.k].out - edl[op.k].out));
  } else if (op.type === 'audioFade') {
    edge.before = edge.after = frame;
  } else {
    edge[op.side] = round(Math.max(0, (op.initial ?? edge[op.side] ?? 0) + op.d));
  }
  const updated = result.map((p, k) => k === i ? { ...p, audio: edge } : p);
  const video = itemsFrom(updated), audio = Edit.audioLayout(video, audioHandles);
  const left = audio[i - 1], next = audio[i];
  const leftHandle = audioHandles(left.clip, left.out), rightHandle = audioHandles(next.clip, next.in);
  const before = Math.min(leftHandle.before, rightHandle.before, (next.t - left.t) / 2);
  const after = Math.min(leftHandle.after, rightHandle.after, (next.out - next.in) / 2);
  if (op.type === 'audioFade' && (before < frame - 0.0005 || after < frame - 0.0005)) {
    const framesBefore = Math.max(0, Math.floor((before + 1e-5) / frame));
    const framesAfter = Math.max(0, Math.floor((after + 1e-5) / frame));
    if (framesBefore >= 2) { edge.before = 2 * frame; edge.after = 0; }
    else if (framesAfter >= 2) { edge.before = 0; edge.after = 2 * frame; }
    else return edl;
  }
  if (op.type === 'audioFadeLength') {
    const max = op.side === 'before' ? before : after;
    edge[op.side] = round(Math.min(edge[op.side], Math.floor((max + 1e-5) / frame) * frame));
  }
  if (op.type === 'audioRoll') edge.shift = round(next.t - video[i].t);
  if (!(edge.shift || edge.before || edge.after)) delete updated[i].audio;
  return updated;
}

function applyAudioFade() {
  const k = S.selCut;
  if (k == null || !S.edl[k + 1]) { toast(t('audio_pick_cut')); return; }
  if (S.audioItems[k + 1]?.fade) return;
  const updated = editSoundCut(S.edl, { type: 'audioFade', k });
  if (updated === S.edl) { toast(t('audio_no_handles')); return; }
  S.cutLane = 'audio';
  commit(updated, true);
}
function restoreState(st) {
  S.overrides = st.overrides; S.wordOverrides = st.wordOverrides; S.sel = new Set(); S.selCut = null;
  let settingsChanged = false;
  if (st.live && JSON.stringify(st.live) !== JSON.stringify(liveSettings())) {
    Object.assign(S.settings, st.live);
    api('save_settings', st.live);
    renderSettings($('#liveSettings'), SETTINGS_LIVE, onLiveSetting);
    settingsChanged = true;
  }
  if (st.manual && settingsChanged) { S.manual = true; S.edl = st.edl; S.autoEdl = st.autoEdl; S.plan = S.plan; replan(); }
  else if (!st.manual) { S.manual = false; replan(); } else { S.manual = true; S.edl = st.edl; if (st.autoEdl) S.autoEdl = st.autoEdl; renderEDL(false); }
  renderEditState();
}
function undo() { const st = Edit.back(curState()); if (st) { restoreState(st); toast(t('undone'), { ms: 900 }); } }
function redo() { const st = Edit.forward(curState()); if (st) { restoreState(st); toast(t('redone'), { ms: 900 }); } }
/** Статус фраз: в автоматике — через пересчёт, в ручном монтаже — вставкой/удалением их кусков. */
function setStatus(ps, st, noPush) {
  markDirty();
  if (!S.manual) {
    if (!noPush) Edit.push(curState());
    for (const p of ps) { if (st === p.auto) delete S.overrides[p.id]; else S.overrides[p.id] = st; }
    replan();
    renderEditState();
    return;
  }
  if (!noPush) Edit.push(curState());
  let e = S.edl;
  const ov = { ...S.overrides };
  for (const p of ps) {
    const rs = (S.plan.pr || {})[p.id] || [[p.clip, Math.max(0, p.start - 0.1), p.end + 0.15]];
    if (st === 'main') e = Edit.insertSource(e, rs);
    else for (const [c, a, b] of rs) e = Edit.removeSource(e, c, a, b);
    if (st === p.auto) delete ov[p.id]; else ov[p.id] = st;
  }
  S.overrides = ov;
  S.edl = e;
  S.sel = new Set();
  renderEDL(false);
}
/** Вырезать или вернуть одно слово. */
function wordSpan(wi) {
  for (const p of S.analysis.phrases) {
    const k = wi - p.w0;
    if (k >= 0 && k < p.words.length) {
      const a = p.words[k][2], b = k + 1 < p.words.length ? p.words[k + 1][2] : p.end;
      return [p.clip, a - 0.01, b - 0.01];
    }
  }
  return null;
}
function setWord(wi, mode) {
  if (!S.manual) {
    Edit.push(curState());
    if (mode == null) delete S.wordOverrides[wi]; else S.wordOverrides[wi] = mode;
    replan();
    renderEditState();
    return;
  }
  const sp = wordSpan(wi);
  if (!sp) return;
  commit(mode === 'keep' ? Edit.insertSource(S.edl, [sp]) : Edit.removeSource(S.edl, ...sp));
}

/* ---------- инструменты и выделение ---------- */
const TOOLS = [
  // выделение — стрелка
  ['select', 'tool_select', '<path d="M4.2 2.2l8.6 6.3-3.9.6 2.2 4.4-1.7.9-2.2-4.5-3 2.6z" fill="currentColor"/>'],
  // подрезка со сдвигом — скобка и стрелка, тянущая хвост
  ['ripple', 'tool_ripple', '<path d="M6.5 2.8h3v10.4h-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12.2 8H15M13.6 6.5L15 8l-1.4 1.5M1.2 8h3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 6.4L4.8 8 3 9.6z" fill="currentColor"/>'],
  // сдвиг склейки — две скобки на общей черте
  ['roll', 'tool_roll', '<path d="M5.2 2.8H8v10.4H5.2M10.8 2.8H8M10.8 13.2H8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.3 6.2L1.2 8l2.1 1.8zM12.7 6.2L14.8 8l-2.1 1.8z" fill="currentColor"/>'],
  // лезвие — бритва под углом
  ['razor', 'tool_razor', '<g transform="rotate(-40 8 8)"><path d="M1.6 5.4h12.8v5.2H1.6z" fill="currentColor" opacity=".28"/><path d="M1.6 5.4h12.8v5.2H1.6z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M1.6 10.6h12.8" stroke="currentColor" stroke-width="2"/><path d="M5.4 8h5.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"/></g>'],
  // сдвиг содержимого — кадр между двумя чертами со стрелками внутрь
  ['slip', 'tool_slip', '<path d="M1.8 3v10M14.2 3v10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.4 8h7.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 6.2L4.2 8 6 9.8zM10 6.2L11.8 8 10 9.8z" fill="currentColor"/>'],
  ['hand', 'tool_hand', '<path d="M5 8.6V4.1a1 1 0 012 0v3.7M7 7.6V3a1 1 0 012 0v4.6M9 7.6V3.8a1 1 0 012 0V9c0 2.6-1.7 4.6-4.1 4.6-1.5 0-2.5-.7-3.3-2L2.2 9.3a1 1 0 011.6-1.1L5 9.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.25"/>'],
];
const MAGNET = '<path d="M3.6 2.6v5.2a4.4 4.4 0 008.8 0V2.6" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M2.3 2.4h2.6v2.2H2.3zM11.1 2.4h2.6v2.2h-2.6z" fill="var(--bg)" stroke="currentColor" stroke-width="1"/>';
const ZOOM_ICON = '<svg viewBox="0 0 16 16" width="16" height="16"><rect x="1.8" y="3" width="12.4" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.2 6.2h5.6v3.6H5.2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="1.6 1.2"/><path d="M10.8 6.2l2.6-2M5.2 9.8L2.6 12" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';
const snapping = () => S.settings.snapping !== false;
function toggleSnap() {
  S.settings.snapping = !snapping();
  api('save_settings', { snapping: S.settings.snapping });
  const b = $('#snapBtn');
  if (b) b.classList.toggle('on', snapping());
  toast(snapping() ? t('snap_on') : t('snap_off'), { ms: 900 });
}
function toggleLinkedSelection() {
  S.linkedSelection = S.linkedSelection === false;
  S.sel = new Set();
  S.selCut = null;
  S.clipLane = null;
  renderTools();
  TL.redraw();
}
function setTool(tool) {
  S.tool = tool;
  document.querySelectorAll('.tool[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
  TL.redraw();
}
function renderTools() {
  const box = $('#tools');
  box.innerHTML = '';
  for (const [id, act, svg] of TOOLS) {
    const key = Keys.label(act);
    const b = h('button', { class: 'tool' + (S.tool === id ? ' on' : ''), 'data-tool': id, title: t('t_' + id) + (key ? `  (${key})` : ''),
      html: `<svg viewBox="0 0 16 16" width="16" height="16">${svg}</svg>` });
    b.addEventListener('click', () => setTool(id));
    box.append(b);
  }
  box.append(h('div', { class: 'tool-sep' }));
  box.append(zoomBtn());
  const mg = h('button', { class: 'tool magnet' + (snapping() ? ' on' : ''), id: 'snapBtn', title: t('t_snap') + ` (${Keys.label('snap')})`,
    html: `<svg viewBox="0 0 16 16" width="16" height="16">${MAGNET}</svg>` });
  mg.addEventListener('click', toggleSnap);
  const linkLabel = t('k_linked_selection'), linkKey = Keys.label('linked_selection');
  const link = h('button', { class: 'tool' + (S.linkedSelection === false ? '' : ' on'),
    title: linkLabel + (linkKey ? ` (${linkKey})` : ''),
    'aria-label': linkLabel, 'aria-pressed': String(S.linkedSelection !== false),
    html: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M6 5 7.8 3.2a3 3 0 0 1 4.2 4.2l-2 2M10 11l-1.8 1.8A3 3 0 0 1 4 8.6l2-2M6.6 9.4l2.8-2.8"/></svg>' });
  link.addEventListener('click', toggleLinkedSelection);
  box.append(link);
  box.append(mg, h('div', { class: 'tool-sep' }));
  const u = h('button', { class: 'tool', id: 'undoBtn', title: t('k_undo') + ` (${Keys.label('undo')})`, html: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M5.5 4L2.5 7l3 3M3 7h6.5a4 4 0 010 8H7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' });
  const r = h('button', { class: 'tool', id: 'redoBtn', title: t('k_redo') + ` (${Keys.label('redo')})`, html: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M10.5 4l3 3-3 3M13 7H6.5a4 4 0 000 8H9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' });
  u.addEventListener('click', undo);
  r.addEventListener('click', redo);
  box.append(u, r, h('div', { class: 'tool-sep' }));
  const ra = h('button', { class: 'tool tool-text', id: 'reBtn', title: t('re_hint') + (Keys.label('reanalyze') ? ` (${Keys.label('reanalyze')})` : ''),
    html: '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M13 5.2A5.6 5.6 0 003 6.3M3 10.8a5.6 5.6 0 0010-1.1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M13.6 2.4v3.3h-3.3M2.4 13.6v-3.3h3.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' });
  ra.append(h('span', {}, t('re_btn')));
  ra.addEventListener('click', () => reanalyzeRegion());
  box.append(ra);
  renderEditState();
}
/* ---------- склейка: выбрать, убрать (вернуть паузу) ---------- */
function canJoin(k) {
  const a = S.edl[k], b = S.edl[k + 1];
  if (!a || !b || a.clip !== b.clip || b.in < a.out - 0.005) return false;
  const c = CUTS[k];
  return !(c && c.removed.length);   // между кусками записаны другие дубли — так не склеить
}
function removeCut(k) {
  if (!canJoin(k)) { toast(t('cut_cant_join'), { ms: 2400 }); return; }
  closeCutCard();
  S.selCut = null;
  commit(Edit.joinCut(S.edl, k));
  toast(t('cut_joined'), { action: { label: t('k_undo'), fn: undo }, ms: 2500 });
}
function cutAt(tt) {
  let k = -1, best = 0.02;
  for (let i = 0; i + 1 < S.items.length; i++) {
    const d = Math.abs(S.items[i + 1].t - tt);
    if (d < best) { best = d; k = i; }
  }
  return k;
}
/* ---------- метки цветом (как Label в Premiere, проще) ---------- */
const LABELS = 6;
function setLabel(n) {
  let ks = [...S.sel];
  if (!ks.length) { const a = Edit.at(S.edl, Player.time()); if (a.k >= 0) ks = [a.k]; }
  if (!ks.length) return;
  commit(Edit.setAttr(S.edl, ks, 'lab', n), true);
}
function labelMenuItems(ks) {
  const items = [];
  for (let n = 1; n <= LABELS; n++) {
    items.push({ label: t('lab_' + n), sub: Keys.label('label_' + n), dot: n, fn: () => { S.sel = new Set(ks); setLabel(n); } });
  }
  items.push({ label: t('lab_none'), sub: Keys.label('label_clear'), fn: () => { S.sel = new Set(ks); setLabel(null); } });
  return items;
}
function selectClip(i, additive, lane = null) {
  S.selCut = null;
  S.clipLane = lane;
  setTimeout(() => window.ZoomPanel && ZoomPanel.refresh(), 0);
  if (i < 0) { S.sel = new Set(); TL.redraw(); return; }
  if (additive) { if (S.sel.has(i)) S.sel.delete(i); else S.sel.add(i); } else S.sel = new Set([i]);
  TL.redraw();
}
function selectSet(ks, additive) {
  S.selCut = null;
  S.clipLane = null;
  const set = additive ? new Set(S.sel) : new Set();
  for (const k of ks) set.add(k);
  S.sel = set;
  TL.redraw();
}
function selectRange(i, dir, additive) {
  if (cutOpen) closeCutCard();
  const ks = [];
  const from = dir > 0 ? i : 0, end = dir > 0 ? S.items.length : i + 1;
  for (let k = from; k < end; k++) ks.push(k);
  selectSet(ks, additive);
}
let levelToken = null, levelRaf = 0;
function deleteKey(key) {   // удалить ключевой кадр громкости; последний — линия остаётся на его уровне
  const p = S.edl[key.k], keys = p?.lvl?.[key.lane];
  if (!Array.isArray(keys) || !keys[key.j]) return;
  const rest = keys.filter((_, j) => j !== key.j);
  S.selKey = null;
  commit(Edit.setLevel(S.edl, key.k, key.lane, rest.length ? rest : keys[key.j][1]), true);
}
function deleteSelected() {
  if (S.selKey) { deleteKey(S.selKey); return; }
  if (!S.sel.size && S.selCut != null && S.cutLane === 'audio') {
    const i = S.selCut + 1, edge = S.edl[i]?.audio;
    if (edge?.before || edge?.after) {
      commit(Edit.setAttr(S.edl, [i], 'audio', edge.shift ? { shift: edge.shift } : null), true);
    }
    return;
  }
  if (!S.sel.size && S.selCut != null) { if (!S.cutLane) removeCut(S.selCut); return; }
  if (S.clipLane) return;
  if (!S.sel.size) { toast(t('nothing_selected'), { ms: 1200 }); return; }
  runOp({ type: 'delete', ks: [...S.sel] });
}
function splitAtHead() {
  const g = Player.time(), a = Edit.at(S.edl, g);
  if (a.k >= 0) runOp({ type: 'split', k: a.k, src: Edit.snapF(a.src) });
}
function trimToHead(which) {
  const g = Player.time(), a = Edit.at(S.edl, g);
  if (a.k < 0) return;
  if (which === 'start') { commit(Edit.trimIn(S.edl, a.k, Edit.snapF(a.src))); Player.seek(a.t0, false); }
  else commit(Edit.trimOut(S.edl, a.k, Edit.snapF(a.src)));
}
function goEdit(dir) {
  const starts = Edit.starts(S.edl), g = Player.time();
  const target = dir > 0 ? starts.find((x) => x > g + 0.01) : [...starts].reverse().find((x) => x < g - 0.01);
  if (target != null) { Player.seek(Math.min(target, S.dur - 0.02), false); TL.reveal(target); }
}
function setMark(which) { S.marks[which] = Player.time(); TL.redraw(); }
function extractMarks() {
  const a = S.marks.in != null ? S.marks.in : 0, b = S.marks.out != null ? S.marks.out : S.dur;
  if (b - a < 0.04) return;
  commit(Edit.extract(S.edl, a, b));
  S.marks = {};
  Player.seek(a, false);
}

/* ---------- «Проанализировать заново»: пересчитать дубли и склейки только выделенного участка ---------- */
/** Куски участка: между метками In/Out, иначе выделенные. Сплошной диапазон индексов [k0, k1]. */
function regionPieces(ks) {
  if (!ks) {
    if (S.marks.in != null || S.marks.out != null) {
      const g0 = S.marks.in != null ? S.marks.in : 0, g1 = S.marks.out != null ? S.marks.out : S.dur;
      ks = S.items.filter((it) => it.t < g1 - 0.01 && it.t + (it.out - it.in) > g0 + 0.01).map((it) => it.k);
    } else ks = [...S.sel];
  }
  if (!ks.length) return null;
  return [Math.min(...ks), Math.max(...ks)];
}
/** Участок исходника, который покрывают куски k0..k1, — от самого раннего начала до самого позднего конца
    (вместе с тем, что между ними вырезано). [[клип, от, до], …] по клипам. */
function regionSpans(k0, k1) {
  const ps = S.edl.slice(k0, k1 + 1);
  const lo = ps.reduce((m, p) => (!m || p.clip < m.clip || (p.clip === m.clip && p.in < m.t) ? { clip: p.clip, t: p.in } : m), null);
  const hi = ps.reduce((m, p) => (!m || p.clip > m.clip || (p.clip === m.clip && p.out > m.t) ? { clip: p.clip, t: p.out } : m), null);
  const out = [];
  for (let c = lo.clip; c <= hi.clip; c++) out.push([c, c === lo.clip ? lo.t : 0, c === hi.clip ? hi.t : Infinity]);
  return out;
}
const inSpans = (spans, c, a, b) => spans.some(([sc, s0, s1]) => sc === c && b > s0 + 0.01 && a < s1 - 0.01);
let reBusy = false;
async function reanalyzeRegion(ks) {
  if (reBusy || S.busy) return;
  const r = regionPieces(ks);
  if (!r) { toast(t('re_none'), { ms: 3500 }); return; }
  let [k0, k1] = r;
  const spans = regionSpans(k0, k1), edlBefore = S.edl;
  const ids = S.analysis.phrases.filter((p) => inSpans(spans, p.clip, p.start, p.end)).map((p) => p.id);
  if (!ids.length) { toast(t('re_empty'), { ms: 3000 }); return; }
  // ручные правки участка — забываем: участок режется с нуля
  const ov = { ...S.overrides }, wo = { ...S.wordOverrides };
  for (const id of ids) {
    const p = S.analysis.phrases[id];
    delete ov[id];
    for (let w = p.w0; w < p.w0 + p.words.length; w++) delete wo[w];
  }
  reBusy = true;
  S.busy = true; S.busyFrac = 0; renderModelState();
  const btn = $('#reBtn'); if (btn) btn.disabled = true;
  const hide = toast(t('re_running', ids.length), { ms: 600000, action: { label: t('cancel'), fn: () => api('cancel') } });
  let res;
  try { res = await api('reanalyze', S.settings, ov, wo, ids); } finally {
    reBusy = false; S.busy = false; renderModelState(); hide();
    if ($('#reBtn')) $('#reBtn').disabled = false;
  }
  if (!res || res.cancelled) { toast(t(res ? 'cancelled' : 're_busy'), { ms: 2500 }); return; }
  if (res.error) { toast(res.error, { error: true, ms: 8000 }); return; }
  if (S.edl !== edlBefore) {   // пока считали, монтаж правили — ищем куски участка заново
    const ks2 = S.edl.map((p, k) => (inSpans(spans, p.clip, p.in, p.out) ? k : -1)).filter((k) => k >= 0);
    if (!ks2.length) { toast(t('re_lost'), { error: true, ms: 5000 }); return; }
    k0 = Math.min(...ks2); k1 = Math.max(...ks2);
  }
  const anchor = viewAnchor();
  // в историю — точный монтаж: подсказки нейросети уже новые, пересчёт автоматики старое не вернёт
  const st = curState();
  if (!S.manual) { st.manual = true; st.edl = S.edl; st.autoEdl = S.edl; }
  Edit.push(st);
  markDirty();
  const fresh = edlFromPlan(res.plan);
  // новые куски участка — свежая автоматика, обрезанная по краям участка; метки и зумы — со старых кусков
  const old = S.edl.slice(k0, k1 + 1), mid = [];
  for (const p of fresh) for (const [c, a, b] of spans) {
    if (p.clip !== c || p.out <= a || p.in >= b) continue;
    const q = { clip: c, in: Math.max(p.in, a), out: Math.min(p.out, b) };
    if (q.out - q.in < Edit.FRAME) continue;
    const m = (q.in + q.out) / 2, was = old.find((o) => o.clip === c && o.in <= m && o.out >= m);
    if (was) for (const [key, v] of Object.entries(was)) if (!['clip', 'in', 'out'].includes(key)) q[key] = v;
    mid.push(q);
  }
  S.plan = res.plan;
  S.overrides = ov; S.wordOverrides = wo;
  S.edl = [...S.edl.slice(0, k0), ...mid, ...S.edl.slice(k1 + 1)];
  S.autoEdl = fresh;
  S.manual = true;
  S.sel = new Set(mid.map((_, i) => k0 + i));
  S.selCut = null;
  renderEDL(false);
  restoreAnchor(anchor);
  toast(t('re_done', ids.length, res.dropped), { action: { label: t('k_undo'), fn: undo }, ms: 6000 });
}

/* ---------- склейки: где что вырезано ---------- */
let CUTS = [];
function computeCuts() {
  CUTS = [];
  const its = S.items || [];
  for (let k = 0; k + 1 < its.length; k++) {
    const a = its[k], b = its[k + 1];
    const removed = [];
    if (a.phrases.length && b.phrases.length) {
      const lo = Math.max(...a.phrases), hi = Math.min(...b.phrases);
      for (let id = lo + 1; id < hi; id++) {
        const p = S.analysis.phrases[id];
        if (p && phraseStatus(p) !== 'main') removed.push(id);
      }
    }
    CUTS.push({ t: b.t, a, b, removed, key: (a.ko || '') + '|' + (b.ki || '') });
  }
}

/* ---------- карточка склейки: подрезка краёв и вырезанные дубли ---------- */
let cutOpen = null;
const FRAME = 0.04;
function closeCutCard() { cutOpen = null; $('#cutCard').hidden = true; if (window.TL) TL.setActiveCut(null); }
function refreshCutCard() {
  if (!cutOpen) return;
  // остаёмся на той склейке, где лежат ещё не возвращённые варианты из открытой карточки
  const prev = new Set(cutOpen.removed);
  let c = null, best = 0;
  for (const x of CUTS) { const n = x.removed.filter((id) => prev.has(id)).length; if (n > best) { best = n; c = x; } }
  c = c || CUTS.find((x) => x.key === cutOpen.key) || CUTS.find((x) => x.a.ko === cutOpen.a.ko);
  if (!c) { closeCutCard(); return; }
  openCutCard(c);
}
function trimFmt(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + secFmt(Math.abs(v || 0)); }
function tc(sec) { const f = Math.round((sec % 1) * 25); return `${clock(sec)}:${String(f).padStart(2, '0')}`; }
function openCutCard(c, ev) {
  cutOpen = c;
  TL.setActiveCut(c);
  const card = $('#cutCard');
  card.innerHTML = '';
  const close = h('button', { class: 'icon-btn', html: ICON.x, title: t('close') });
  close.addEventListener('click', closeCutCard);
  card.append(h('div', { class: 'cc-head' }, h('b', {}, t('cut_title', clock(c.t))), close));
  const trimRow = (label, side) => {
    const k = side === 'out' ? c.a.k : c.b.k;
    const piece = S.edl[k];
    const val = h('span', { class: 'cc-val', title: t('src_tc') }, tc(side === 'out' ? piece.out : piece.in));
    const minus = h('button', { class: 'btn btn-secondary btn-sm', title: t('frame_hint') }, '−');
    const plus = h('button', { class: 'btn btn-secondary btn-sm', title: t('frame_hint') }, '+');
    const go = (e, sgn) => {
      const d = sgn * (e.shiftKey ? 5 : 1) * FRAME;
      runOp(side === 'out' ? { type: 'trimOut', k, value: piece.out + d } : { type: 'trimIn', k, value: piece.in + d });
    };
    minus.addEventListener('click', (e) => go(e, -1));
    plus.addEventListener('click', (e) => go(e, 1));
    return h('div', { class: 'cc-row' }, h('span', { class: 'cc-label' }, label), minus, val, plus);
  };
  card.append(trimRow(t('cut_left'), 'out'), trimRow(t('cut_right'), 'in'));
  const listen = h('button', { class: 'btn btn-secondary btn-sm' }, h('span', { html: ICON.play, style: 'display:inline-flex' }), t('cut_listen'));
  listen.addEventListener('click', () => { Player.seek(Math.max(0, c.t - 2), true); Player.forcePlay(); });
  const reset = h('button', { class: 'btn btn-ghost btn-sm', disabled: !Edit.canUndo() }, t('k_undo'));
  reset.addEventListener('click', undo);
  const join = h('button', { class: 'btn btn-ghost btn-sm', title: t('cut_join_d') }, t('cut_join'));
  join.addEventListener('click', () => removeCut(c.a.k));
  card.append(h('div', { class: 'cc-actions' }, listen, canJoin(c.a.k) ? join : null, reset));
  if (c.removed.length) {
    const playAll = h('button', { class: 'chip' }, t('cut_play_all'));
    playAll.addEventListener('click', () => SourceMon.open(c.removed.map((id) => S.analysis.phrases[id])));
    card.append(h('div', { class: 'cc-sub' }, h('span', {}, t('cut_removed', c.removed.length)), playAll));
    const list = h('div', { class: 'cc-list' });
    for (const id of c.removed) {
      const p = S.analysis.phrases[id];
      const st = phraseStatus(p);
      const play = h('button', { class: 'icon-btn', html: ICON.play, title: t('wm_play') });
      play.addEventListener('click', () => SourceMon.open([p]));
      const tag = h('span', { class: 'tag click ' + STATUS_TAG[st] }, t('status_' + st));
      tag.addEventListener('click', (e) => { e.stopPropagation(); statusMenu(tag, p); });
      const back = h('button', { class: 'btn btn-secondary btn-sm' }, t('restore'));
      back.addEventListener('click', () => setStatus([p], 'main'));
      list.append(h('div', { class: 'cc-item' }, play,
        h('div', { class: 'cc-text' }, h('div', {}, p.words.map((w) => w[0]).join(' ')), h('div', { class: 'why' }, tag, ' ', reasonText(p))),
        back));
    }
    card.append(list);
  } else card.append(h('div', { class: 'hint cc-empty' }, t('cut_nothing')));
  card.hidden = false;
  const x = TL.cutX(c.t), r = $('#timeline').getBoundingClientRect();
  const cw = card.offsetWidth, ch = card.offsetHeight;
  card.style.left = Math.min(Math.max(8, x - cw / 2), innerWidth - cw - 8) + 'px';
  card.style.top = Math.max(8, r.top - ch - 10) + 'px';
}
document.addEventListener('mousedown', (e) => {
  if (cutOpen && !$('#cutCard').contains(e.target) && !$('#tlCanvas').contains(e.target) && !$('#menu').contains(e.target)) closeCutCard();
});

/* ---------- дорожки ---------- */
function renderTracks() {
  const box = $('#tracks');
  box.innerHTML = '';
  const an = S.analysis;
  const byTrack = {};
  for (const [i, sc] of (an.screens || []).entries()) (byTrack[sc.track || 0] = byTrack[sc.track || 0] || []).push([i, sc]);
  const row = (label, names, eye, extra) => h('div', { class: 'track-row' }, h('span', { class: 'track-v' }, label), h('span', { class: 'track-names' }, names), extra || null, eye || null);
  box.append(row('V1', an.clips.map((c) => c.name).join(', ')));
  for (const tr of Object.keys(byTrack).map(Number).sort((a, b) => a - b)) {
    const list = byTrack[tr];
    const view = S.settings.screen_view || 'cam';
    const shown = view !== 'cam' && (S.settings.show_track >= 0 ? S.settings.show_track : 0) === tr;
    const eye = h('button', { class: 'icon-btn eye' + (shown ? ' on' : ''), html: shown ? ICON.eye : ICON.eyeOff, title: t('track_show') });
    eye.addEventListener('click', () => {
      if (shown) { setScreenView('cam'); return; }
      S.settings.show_track = tr;
      setScreenView(view === 'cam' ? 'both' : view);
    });
    const bad = list.filter(([, sc]) => !sc.sync.ok).map(([, sc]) => sc.name);
    const note = bad.length ? h('span', { class: 'track-warn', title: t('track_unsynced') }, '⚠ ' + bad.join(', ')) : null;
    box.append(row('V' + (tr + 2), list.map(([, sc]) => sc.name).join(', '), eye, note));
  }
  // небольшая отдельная кнопка справа — чтобы не нажать случайно, проводя мышью под таймлайном
  const add = h('button', { class: 'btn btn-secondary btn-sm track-add', title: t('add_track') }, h('span', { class: 'plus' }, '＋'), t('add_track_short'));
  add.addEventListener('click', async () => { add.disabled = true; tracksAdded(await api('add_tracks')); add.disabled = false; });
  const more = h('button', { class: 'btn btn-secondary btn-sm track-add', title: t('append_hint') }, h('span', { class: 'plus' }, '＋'), t('append_short'));
  more.addEventListener('click', () => appendSources(false));
  box.append(h('div', { class: 'track-foot' }, more, add));
}
function tracksAdded(res) {
  $('#dragOverlay').classList.remove('on');
  if (!res || !res.added || !res.added.length) return;
  S.analysis.screens = res.screens;
  loadStreamWaves(false);
  if (res.plan) { S.plan = res.plan; renderResult(false); }
  const ok = res.added.filter((a) => a.ok), bad = res.added.filter((a) => !a.ok);
  if (ok.length) {
    const tr = ok[ok.length - 1].track;
    S.settings.show_track = tr;
    api('save_settings', { show_track: tr });
    renderTracks();
    toast(t('track_added', ok.map((a) => a.name).join(', '), tr + 2));
  }
  if (bad.length) toast(t('track_unsynced') + ': ' + bad.map((a) => a.name).join(', '), { error: true, ms: 8000 });
}

/* ---------- правая колонка: вкладки ---------- */
document.querySelectorAll('.side-tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.side-tab').forEach((x) => x.classList.toggle('on', x === b));
  $('#paneText').classList.toggle('on', b.dataset.tab === 'text');
  $('#paneSettings').classList.toggle('on', b.dataset.tab === 'settings');
}));
/* текст как в Spotify: список сам едет за воспроизведением; если листаете сами — ждёт 4 секунды */
let userScrollUntil = 0;
['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach((ev) => $('#phraseScroll').addEventListener(ev, () => { userScrollUntil = performance.now() + 4000; }, { passive: true }));
$('#followBtn').addEventListener('click', () => { S.follow = !S.follow; $('#followBtn').classList.toggle('on', S.follow); if (S.follow) followNow(true); });
/* Прокрутка к строке как в Telegram: далёкая цель — сначала мгновенный прыжок почти до неё,
   потом короткая плавная докрутка. Положение считаем по экрану (строки вне видимости могут
   ещё не иметь точной высоты), после прыжка — пересчитываем. */
function rowTarget(box, row) {
  const br = box.getBoundingClientRect(), rr = row.getBoundingClientRect();
  return Math.max(0, box.scrollTop + (rr.top - br.top) - box.clientHeight / 2 + rr.height / 2);
}
function scrollRowIntoView(row, smooth = true) {
  const box = $('#phraseScroll');
  let top = rowTarget(box, row);
  if (!smooth) { box.scrollTop = top; return; }
  const far = Math.abs(top - box.scrollTop) > box.clientHeight * 1.5;
  if (far) {
    const dir = top > box.scrollTop ? -1 : 1;
    box.scrollTop = top + dir * box.clientHeight * 0.6;
    requestAnimationFrame(() => {
      box.scrollTop = rowTarget(box, row) + dir * box.clientHeight * 0.6;
      requestAnimationFrame(() => box.scrollTo({ top: rowTarget(box, row), behavior: 'smooth' }));
    });
    return;
  }
  box.scrollTo({ top, behavior: 'smooth' });
}
function followNow(force) {
  const id = Player.currentPhrase();
  if (id == null || (!force && (!S.follow || performance.now() < userScrollUntil))) return;
  const r = rowById.get(id);
  if (r && !r.row.hidden) scrollRowIntoView(r.row);
}

/* список фраз: строится один раз, при пересчёте обновляются только изменившиеся строки и слова */
const rowById = new Map();
let wordEls = [];       // глобальный индекс слова → <span>
let cutShown = {};      // какие слова сейчас показаны вырезанными
const normW = (w) => w.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}*-]+/gu, '');
function wordReason(r) { return t('wc_' + r); }

function buildPhrases() {
  const box = $('#phrases');
  box.innerHTML = '';
  rowById.clear();
  wordEls = [];
  cutShown = {};
  const frag = document.createDocumentFragment();
  const many = S.analysis.phrases.length > 150;
  S.analysis.phrases.forEach((p, n) => {
    const tag = h('span', { class: 'tag click' });
    tag.addEventListener('click', (e) => { e.stopPropagation(); statusMenu(tag, p); });
    const words = h('span', { class: 'words' });
    p.words.forEach(([wd], k) => {
      const el = h('span', { class: 'w', 'data-wi': p.w0 + k }, wd);
      wordEls[p.w0 + k] = el;
      words.append(el, ' ');
    });
    const why = h('span', { class: 'why' });
    const row = h('div', { class: 'phrase', 'data-id': p.id, style: many ? null : `animation-delay:${Math.min(n, 20) * 12}ms` },
      h('div', { class: 'ts', title: S.analysis.clips[p.clip].name }, clock(p.start)),
      h('div', {}, tag, p.takes > 1 ? h('span', { class: 'tag gray take click', title: t('take_cmp') }, `${p.take}/${p.takes}`) : null),
      h('div', { class: 'txt' }, words, why));
    if (many) row.classList.add('noanim');
    rowById.set(p.id, { row, tag, why, st: null, why_s: null, p });
    frag.append(row);
  });
  box.append(frag);
  box.append(h('div', { class: 'hint empty-hint', id: 'phrasesEmpty' }));
  applySearch();
  updatePhrases();
}

// клик по слову — играть с этого места, по строке — играть фразу; правая кнопка по слову — меню
$('#phrases').addEventListener('click', (e) => {
  const row = e.target.closest('.phrase');
  if (!row) return;
  if (e.target.closest('.tag.take')) { SourceMon.open([rowById.get(+row.dataset.id).p]); return; }
  if (e.target.closest('.tag')) return;
  const r = rowById.get(+row.dataset.id);
  const w = e.target.closest('.w');
  if (phraseStatus(r.p) !== 'main') { SourceMon.open([r.p], w ? +w.dataset.wi : null); return; }
  if (w) Player.playPhrase(r.p, +w.dataset.wi);
  else Player.playPhrase(r.p);
});
$('#phrases').addEventListener('contextmenu', (e) => {
  const w = e.target.closest('.w');
  if (!w) return;
  e.preventDefault();
  const wi = +w.dataset.wi;
  const row = rowById.get(+w.closest('.phrase').dataset.id);
  const text = normW(w.textContent);
  const isCut = !!(S.plan.cut_words || {})[wi];
  const items = [];
  if (isCut) items.push({ label: t('wm_keep'), fn: () => setWord(wi, 'keep') });
  else items.push({ label: t('wm_cut'), fn: () => setWord(wi, 'cut') });
  if (S.wordOverrides[wi] != null && !S.manual) items.push({ label: t('wm_reset'), fn: () => setWord(wi, null) });
  if (text) items.push({ label: t('wm_cut_all', text), fn: () => addCutWord(text) });
  items.push({ label: t('wm_play'), fn: () => Player.playPhrase(row.p, wi) });
  openMenu(w, `«${w.textContent.replace(/[.,!?…«»]/g, '')}»`, items);
});
function addCutWord(word) {
  const list = S.settings.cut_words || [];
  if (!list.includes(word)) S.settings.cut_words = [...list, word];
  renderSettings($('#liveSettings'), SETTINGS_LIVE, onLiveSetting);
  replan();
  toast(t('word_added', word));
}

/* поиск по фразам */
let searchHits = [];   // id фраз с совпадениями
let hitWords = [];     // подсвеченные слова
let searchPos = -1;
function applySearch() {
  for (const el of hitWords) el.classList.remove('hit');
  hitWords = [];
  searchHits = [];
  searchPos = -1;
  const q = ($('#searchInput').value || '').trim();
  const qt = q.split(/\s+/).map(normW).filter(Boolean);
  if (qt.length) {
    for (const p of S.analysis.phrases) {
      const toks = p.words.map(([wd]) => normW(wd));
      let found = false;
      for (let i = 0; i + qt.length <= toks.length; i++) {
        let ok = true;
        for (let j = 0; j < qt.length && ok; j++) {
          const last = j === qt.length - 1;
          ok = last ? toks[i + j].startsWith(qt[j]) : toks[i + j] === qt[j];
        }
        if (ok) {
          found = true;
          for (let j = 0; j < qt.length; j++) { const el = wordEls[p.w0 + i + j]; if (el) { el.classList.add('hit'); hitWords.push(el); } }
        }
      }
      if (found) searchHits.push(p.id);
    }
  }
  renderSearchBar(q);
}
function renderSearchBar(q) {
  const bar = $('#searchActions');
  bar.innerHTML = '';
  $('#searchClear').hidden = !q;
  if (!q) { $('#searchCount').textContent = ''; return; }
  $('#searchCount').textContent = searchHits.length ? t('found', searchHits.length) : t('not_found');
  if (!searchHits.length) return;
  const allRemoved = searchHits.every((id) => S.overrides[id] === 'bad');
  const word = q.trim().toLowerCase();
  const hitPs = searchHits.map((id) => S.analysis.phrases[id]);
  if (allRemoved) bar.append(h('button', { class: 'btn btn-secondary btn-sm', onclick: () => setStatus(hitPs, 'main') }, t('restore_phrases')));
  else bar.append(h('button', { class: 'btn btn-secondary btn-sm', onclick: () => setStatus(hitPs, 'bad') }, t('remove_phrases', searchHits.length)));
  bar.append(h('button', { class: 'btn btn-secondary btn-sm', onclick: () => addCutWord(word) }, t('cut_word_all', word)));
}
function jumpToHit(dir) {
  if (!searchHits.length) return;
  const visible = searchHits.filter((id) => !rowById.get(id).row.hidden);
  if (!visible.length) return;
  searchPos = (searchPos + dir + visible.length) % visible.length;
  const r = rowById.get(visible[searchPos]);
  userScrollUntil = performance.now() + 4000;
  scrollRowIntoView(r.row);
  flash(r.row);
  $('#searchCount').textContent = t('found_pos', searchPos + 1, visible.length);
}
function flash(row) { row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); }
let searchTimer = null;
$('#searchInput').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { applySearch(); updatePhrases(); }, 120); });
$('#searchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); jumpToHit(e.shiftKey ? -1 : 1); }
  else if (e.key === 'Escape') { $('#searchInput').value = ''; applySearch(); updatePhrases(); }
});
$('#searchClear').addEventListener('click', () => { $('#searchInput').value = ''; applySearch(); updatePhrases(); $('#searchInput').focus(); });

function updatePhrases() {
  const an = S.analysis;
  const counts = { all: an.phrases.length, main: 0, alt: 0, bad: 0 };
  let visible = 0;
  const hitSet = new Set(searchHits);
  const searching = !!($('#searchInput').value || '').trim();
  for (const p of an.phrases) {
    const st = phraseStatus(p);
    counts[st]++;
    const r = rowById.get(p.id);
    if (!r) continue;
    if (r.st !== st) {
      r.row.classList.remove('main', 'alt', 'bad');
      r.row.classList.add(st);
      r.tag.className = 'tag click ' + STATUS_TAG[st];
      r.tag.textContent = t('status_' + st);
      r.st = st;
    }
    const why = reasonText(p);
    if (r.why_s !== why) {
      r.why.textContent = why;
      r.why.classList.toggle('manual', S.overrides[p.id] != null);
      r.why.hidden = !why;
      r.why_s = why;
    }
    const show = (S.filter === 'all' || S.filter === st) && (!searching || hitSet.has(p.id));
    r.row.hidden = !show;
    if (show) visible++;
  }
  // вырезанные слова — только изменения
  const cw = (S.plan && S.plan.cut_words) || {};
  for (const k of Object.keys(cutShown)) {
    if (!cw[k]) { const el = wordEls[k]; if (el) { el.classList.remove('cut', 'manual'); el.title = ''; } delete cutShown[k]; }
  }
  for (const [k, why] of Object.entries(cw)) {
    if (cutShown[k] === why) continue;
    const el = wordEls[k];
    if (!el) continue;
    el.classList.add('cut');
    el.classList.toggle('manual', why === 'manual');
    el.title = wordReason(why);
    cutShown[k] = why;
  }
  const f = $('#phraseFilter');
  f.innerHTML = '';
  for (const k of ['all', 'main', 'alt', 'bad']) {
    const c = h('button', { class: 'chip' + (S.filter === k ? ' on' : '') }, t('f_' + k), h('span', { class: 'n' }, counts[k]));
    c.addEventListener('click', () => { S.filter = k; updatePhrases(); });
    f.append(c);
  }
  const empty = $('#phrasesEmpty');
  if (empty) { empty.hidden = visible > 0; empty.textContent = an.phrases.length ? t('empty') : t('no_speech'); }
  if (searching) renderSearchBar(($('#searchInput').value || '').trim());
}

function statusMenu(anchor, p) {
  const cur = phraseStatus(p);
  const items = ['main', 'alt', 'bad'].map((k) => ({
    label: t('status_' + k), tag: STATUS_TAG[k], on: cur === k,
    fn: () => setStatus([p], k),
  }));
  if (S.overrides[p.id] != null) items.push({ label: t('status_reset', t('status_' + p.auto)), fn: () => setStatus([p], p.auto) });
  openMenu(anchor, t('status_title'), items);
}

let replanTimer = null, replanSeq = 0, replanBusy = false, replanAgain = false;
function replan(delay = 0) {
  clearTimeout(replanTimer);
  replanTimer = setTimeout(run, delay);
  async function run() {
    if (replanBusy) { replanAgain = true; return; }
    replanBusy = true;
    const seq = ++replanSeq;
    try {
      const plan = await api('replan', S.settings, S.overrides, S.wordOverrides);
      if (seq === replanSeq && plan) {
        const anchor = viewAnchor();
        S.plan = plan;
        if (S.manual && S.autoEdl) {   // ручную работу переносим на новый автомонтаж
          const fresh = edlFromPlan(plan);
          S.edl = Edit.rebase(S.autoEdl, S.edl, fresh);
          S.autoEdl = fresh;
        }
        renderResult(false);
        restoreAnchor(anchor);
      }
    } finally {
      replanBusy = false;
      if (replanAgain) { replanAgain = false; run(); }
    }
  }
}

$('#backBtn').addEventListener('click', () => { show('files'); renderSettings($('#settings'), SETTINGS_MAIN, onMainSetting); });
$('#exportBtn').addEventListener('click', exportXml);
$('#exportMore').addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = S.settings.xml_names || 'source';
  const set = (v) => { S.settings.xml_names = v; api('save_settings', { xml_names: v }); };
  openMenu($('#exportMore'), t('xml_names'), [
    { label: t('xml_names_source'), on: cur === 'source', fn: () => set('source') },
    { label: t('xml_names_phrase'), on: cur === 'phrase', fn: () => set('phrase') },
  ]);
});
async function exportXml() {
  // всегда ровно то, что на таймлайне — с ручной нарезкой, метками и зумами
  const edl = S.items.map((it) => ({ clip: it.clip, in: it.in, out: it.out, phrases: it.phrases, lab: it.lab || null, z: it.z || null, audio: it.audio || null, vol: it.vol || null, lvl: it.lvl || null }));
  const path = await api('export', edl);
  if (path) toast(t('saved'), { action: { label: t('show_folder'), fn: () => api('reveal', path) }, ms: 7000 });
}

function renderProxyNote() {
  if (!S.analysis) return;
  const clips = S.analysis.clips;
  const light = S.settings.preview_quality === 'light', halfQ = S.settings.preview_quality === 'half';
  const n = halfQ ? clips.filter((c) => c.halfReady || c.audioOnly).length : light ? clips.filter((c) => c.lightReady).length : S.ready.filter(Boolean).length;
  $('#proxyNote').textContent = n < clips.length ? t(light ? 'light_progress' : 'proxies', n, clips.length) : '';
  // что показывать: камеру, скринкаст или оба сразу
  const hasScreens = (S.analysis.screens || []).length > 0;
  $('#screenBtn').hidden = !hasScreens;
  if (hasScreens) {
    const v = S.settings.screen_view || 'cam';
    $('#screenBtn').innerHTML = '';
    $('#screenBtn').classList.toggle('on', v !== 'cam');
    $('#screenBtn').append(h('span', { html: ICON.screen, style: 'display:inline-flex' }), h('span', {}, t('sv_' + v)), h('span', { html: ICON.chev }));
  }
  applyScreenView();
  $('#qualityBtn').innerHTML = '';
  const q = S.settings.preview_quality || 'original';
  $('#qualityBtn').append(h('span', {}, t(q === 'light' ? 'q_light' : q === 'half' ? 'q_half' : 'q_orig')), h('span', { html: ICON.chev }));
}
function applyScreenView() {
  const v = (S.analysis && (S.analysis.screens || []).length) ? (S.settings.screen_view || 'cam') : 'cam';
  const pl = $('#player');
  for (const k of ['cam', 'pip', 'screen', 'both', 'split']) pl.classList.toggle('v-' + k, v === k);
}
function setScreenView(v) {
  S.settings.screen_view = v;
  if (v !== 'cam' && !(S.settings.show_track >= 0)) S.settings.show_track = 0;   // какую дорожку экрана — первую
  api('save_settings', { screen_view: v, show_track: S.settings.show_track });
  renderProxyNote(); renderTracks();
}
$('#screenBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = S.settings.screen_view || 'cam';
  openMenu($('#screenBtn'), t('sv_title'), ['cam', 'screen', 'both', 'pip', 'split'].map((k) => ({
    label: t('sv_' + k), sub: t('sv_' + k + '_d'), on: cur === k, fn: () => setScreenView(k) })));
});
$('#screenBtn').addEventListener('click_old', () => {
  S.settings.show_screen = !S.settings.show_screen;
  api('save_settings', { show_screen: S.settings.show_screen });
  renderProxyNote();
});
$('#qualityBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = S.settings.preview_quality || 'original';
  openMenu($('#qualityBtn'), t('q_title'), [
    { label: t('q_orig'), sub: t('q_orig_d'), on: cur === 'original', fn: () => setQuality('original') },
    { label: t('q_half'), sub: t('q_half_d'), on: cur === 'half', fn: () => setQuality('half') },
    { label: t('q_light'), sub: t('q_light_d'), on: cur === 'light', fn: () => setQuality('light') },
  ]);
});
async function setQuality(q) {
  S.settings.preview_quality = q;
  await api('set_quality', q);
  renderProxyNote();
  Player.reloadCurrent();
  if (q === 'light' && S.analysis && S.analysis.clips.some((c) => c.direct && !c.lightReady)) toast(t('light_wait'), { ms: 6000 });
  if (q === 'half' && S.analysis && S.analysis.clips.some((c) => !c.audioOnly && !c.halfReady)) toast(t('light_wait'), { ms: 6000 });
}

/* ---------- плеер: склейка кусков на лету ----------
   Две «деки» (видео + звук микрофона), пока одна играет, вторая готовит следующий клип.
   Видео, которое браузер умеет сам, идёт прямо из исходника без звука, а звук микрофона —
   отдельной лёгкой дорожкой, синхронизированной с видео. */
function syncOffset(clip, time) {
  let offset = clip.sync.offset;
  for (const point of clip.syncPoints || []) {
    if (point.start > time) break;
    offset = point.offset;
  }
  return offset;
}

const alignedAudioUrl = (index, clip) => `/aligned/${index}?v=${clip.waveSync || ''}`;
function screenAt(screens, clip, time, track, stream = null) {
  if (!clip?.sync?.ok) return null;
  const mic = time + syncOffset(clip, time);
  for (let i = 0; i < screens.length; i++) {
    const s = screens[i];
    // stream — ищем не картинку, а звуковой поток (звук компьютера): браузеру не нужно уметь играть само видео
    if (stream == null ? !s.direct : !(s.streams || []).includes(stream)) continue;
    if ((s.track || 0) !== track || !s.sync.ok || s.sync.mic !== clip.sync.mic) continue;
    const points = s.syncPoints || [];
    let start = 0, offset = s.sync.offset;
    for (let j = 0; j <= points.length; j++) {
      const end = points[j]?.start ?? s.duration, at = mic - offset;
      if (at >= start && at < end) return [i, at];
      if (j < points.length) { start = end; offset = points[j].offset; }
    }
  }
  return null;
}

const Player = (() => {
  const decks = [{ v: $('#vidA'), a: $('#audA') }, { v: $('#vidB'), a: $('#audB') }];
  const sound = [0, 1].map(() => ({ el: new Audio(), index: -1, seek: null }));
  let editedSound = false, soundContext = null;
  let active = 0, items = [], idx = 0, playing = false, total = 0, mode = 'plan', srcRange = null, pending = 0;
  let waitingFor = null, waitArgs = null, lastGlobal = 0, lastHl = null;
  let loadingDeck = 0;
  let scrubbing = false, lastScrubSeek = 0, volume = 1, muted = false, queue = [];
  let scrubWant = null;
  let peeking = false, shuttleDir = 0, shuttleRate = 1, revTimer = null;
  const fpsOf = (clip) => ((S.analysis && S.analysis.clips[clip]) || {}).fps || 25;
  const cur = () => decks[active], other = () => decks[1 - active];
  const sep = (d) => d.v.dataset.sep === '1';
  const light = () => S.settings.preview_quality === 'light';
  const half = () => S.settings.preview_quality === 'half';
  const aTime = (d, tt) => {
    return tt + +(d.v.dataset.aoff || 0);
  };
  const hasAudioAt = (d, time) => time >= 0 && (!Number.isFinite(d.a.duration) || time < d.a.duration);
  const useSoundEdit = () => editedSound && mode === 'plan' && !peeking;

  function startSoundEdit() {
    if (!useSoundEdit() || !window.AudioContext) return;
    if (!soundContext) {
      soundContext = new AudioContext();
      for (const d of sound) {
        d.gain = soundContext.createGain();
        d.gain.gain.value = 0;
        soundContext.createMediaElementSource(d.el).connect(d.gain).connect(soundContext.destination);
        d.el.volume = 1;
      }
    }
    if (soundContext.state !== 'running') soundContext.resume().catch(() => {});
  }

  function stopSoundEdit(clear = false) {
    for (const d of sound) {
      d.el.pause();
      if (clear) {
        d.index = -1; d.seek = null;
        d.el.removeAttribute('src');
        d.el.load();
      }
    }
  }

  function updateSoundEdit(tt, run, speed = 1) {
    const audio = S.audioItems;
    if (!useSoundEdit() || !audio?.length) { stopSoundEdit(); return; }
    let lo = 0, hi = audio.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (audio[mid].t <= tt) lo = mid + 1; else hi = mid;
    }
    const k = Math.max(0, lo - 1);
    const next = audio[k + 1];
    const overlap = next?.fade && tt >= next.fade.start ? k + 1 : audio[k].fade && tt < audio[k].fade.end ? k : -1;
    const incoming = overlap < 0 ? null : audio[overlap].fade;
    const fraction = incoming ? Math.min(1, Math.max(0, (tt - incoming.start) / (incoming.end - incoming.start))) : 0;
    const tracks = incoming ? [[overlap - 1, Math.cos(fraction * Math.PI / 2), true], [overlap, Math.sin(fraction * Math.PI / 2), true]]
      : [[k, 1, true], [k + 1, 0, false]];
    const used = new Set();
    for (const [i, gain, live] of tracks) {
      const piece = audio[i];
      if (!piece) continue;
      const c = S.analysis.clips[piece.clip], d = sound[i % 2], media = d.el;
      if (!c.sync.ok && c.hasCameraAudio === false) continue;
      used.add(d);
      const time = (live ? tt : piece.fade?.start ?? piece.t) - piece.origin;
      const repaired = !!c.syncPoints?.length;
      const at = time + (c.sync.ok && !repaired ? c.sync.offset : 0);
      const url = repaired ? alignedAudioUrl(piece.clip, c)
        : c.sync.ok ? `/syncmic/${c.sync.mic}` : `/clipaudio/${piece.clip}`;
      if (d.index !== i || media.getAttribute('src') !== url) {
        media.pause();
        if (media.getAttribute('src') !== url) media.src = url;
        d.index = i; d.seek = at; d.driftAt = null;
      }
      const level = muted ? 0 : volume * gain * gainOf(piece, 'voice', time);
      if (d.gain) {
        if (d.level !== level) {
          d.gain.gain.setTargetAtTime(level, soundContext.currentTime, 0.004);
          d.level = level;
        }
      } else media.volume = Math.min(1, level);
      if (!run || !live || at < 0 || (Number.isFinite(media.duration) && at >= media.duration)) {
        media.pause();
      }
      if (media.readyState < 1 || at < 0 || at >= media.duration) continue;
      const error = at - media.currentTime;
      const now = performance.now(), held = !run || !live || media.paused;
      if (!held && Math.abs(error) > 0.25) d.driftAt ??= now;
      else d.driftAt = null;
      if (!media.seeking && (d.seek != null || (held && Math.abs(error) > 0.02) ||
          (d.driftAt != null && now - d.driftAt > 250))) {
        media.currentTime = at;
        d.seek = null;
        d.driftAt = null;
      }
      if (run && live && media.paused) media.play().catch(() => {});
      media.playbackRate = Math.max(0.25, Math.min(8, speed + (Math.abs(error) > 0.015 ? Math.max(-0.06, Math.min(0.06, error)) : 0)));
    }
    for (const d of sound) if (!used.has(d)) d.el.pause();
  }

  /* Громкость клипа (vol на куске, дБ). Выше 0 дБ элемент <video>/<audio> не умеет — звук идёт через
     Web Audio (усилитель на каждый элемент), он создаётся при первом запуске воспроизведения. */
  let graph = null, appliedGain = 1;
  const lanes = new Map();   // дорожка (x1, s0.1…) → { el, gain, seek }
  function routeThrough(el) {
    const g = graph.createGain();
    graph.createMediaElementSource(el).connect(g).connect(graph.destination);
    el.volume = 1;
    return g;
  }
  function ensureGraph() {
    if (MOCKED || !window.AudioContext) return;
    if (!graph) {
      try {
        graph = new AudioContext();
        for (const d of decks) { d.vGain = routeThrough(d.v); d.aGain = routeThrough(d.a); }
        for (const L of lanes.values()) L.gain = routeThrough(L.el);
      } catch (e) { graph = null; return; }
      applyVolume();
    }
    if (graph.state !== 'running') graph.resume().catch(() => {});
  }
  function setLevel(el, node, level) {
    if (node) {
      if (node.level !== level) { node.gain.setTargetAtTime(level, graph.currentTime, 0.008); node.level = level; }
    } else el.volume = Math.max(0, Math.min(1, level));
  }
  function applyVolume() {
    appliedGain = mode === 'plan' && !peeking ? gainOf(items[idx], 'voice', cur().v.currentTime) : 1;
    const level = volume * appliedGain;
    for (const d of decks) {
      const off = muted || useSoundEdit();
      setLevel(d.a, d.aGain, off ? 0 : level);
      setLevel(d.v, d.vGain, off || (d.vGain && sep(d)) ? 0 : level);
      d.v.muted = sep(d) || muted || useSoundEdit();
      d.a.preservesPitch = true;
    }
  }
  /* Дополнительные звуковые дорожки (звук компьютера из записи экрана): каждая — свой <audio>,
     идёт за картинкой по времени, громкость — своя у каждого куска. */
  function stopLanes() { for (const L of lanes.values()) L.el.pause(); }
  function updateLanes(d, run) {
    const an = S.analysis, it = items[idx];
    if (!an || !it || MOCKED) return;
    const used = new Set(), tt = d.v.currentTime;
    for (const row of extraLanes()) {
      let url = null, at = 0;
      if (row.track == null) {
        if ((an.clips[it.clip].streams || []).includes(row.stream)) { url = `/stream/c${it.clip}_${row.stream}`; at = tt; }
      } else {
        const ent = screenAt(an.screens || [], an.clips[it.clip], tt, row.track, row.stream);
        if (ent) { url = `/stream/s${ent[0]}_${row.stream}`; at = ent[1]; }
      }
      if (!url) continue;
      let L = lanes.get(row.lane);
      if (!L) {
        L = { el: new Audio(), seek: null };
        L.el.preload = 'auto';
        L.el.preservesPitch = true;
        if (graph) L.gain = routeThrough(L.el);
        lanes.set(row.lane, L);
      }
      used.add(L);
      const m = L.el;
      if (m.getAttribute('src') !== url) { m.src = url; L.seek = at; }
      setLevel(m, L.gain, muted ? 0 : volume * gainOf(it, row.lane, tt));
      if (m.readyState < 1) continue;
      if (at < 0 || at >= m.duration) { m.pause(); continue; }
      const err = at - m.currentTime;
      if (!run) {
        if (!m.paused) m.pause();
        if (!m.seeking && (L.seek != null || Math.abs(err) > 0.05)) { m.currentTime = at; L.seek = null; }
        continue;
      }
      if (!m.seeking && (L.seek != null || Math.abs(err) > 0.25)) { m.currentTime = at; L.seek = null; }
      if (m.paused) m.play().catch(() => {});
      const rate = (d.v.playbackRate || 1) + (Math.abs(err) > 0.02 ? Math.max(-0.06, Math.min(0.06, err)) : 0);
      if (Math.abs(m.playbackRate - rate) > 0.002) m.playbackRate = Math.max(0.25, Math.min(8, rate));
    }
    for (const L of lanes.values()) if (!used.has(L)) L.el.pause();
  }
  function waitMetadata(media) {
    if (MOCKED || media.readyState >= 1) return Promise.resolve(true);
    if (media.error) return Promise.resolve(false);
    return new Promise((resolve) => {
      const done = (ok) => {
        media.removeEventListener('loadedmetadata', loaded);
        media.removeEventListener('error', failed);
        resolve(ok);
      };
      const loaded = () => done(true), failed = () => done(false);
      media.addEventListener('loadedmetadata', loaded);
      media.addEventListener('error', failed);
    });
  }
  function load(d, clip) {
    const c = S.analysis.clips[clip];
    const useHalf = half() && c.halfReady && !c.audioOnly;    // 1/2: копия в половину разрешения
    const useLight = !useHalf && light() && c.direct && c.lightReady;   // 1/4: лёгкая копия; звук уже внутри файла
    const key = String(clip) + (useHalf ? 'H' : useLight ? 'L' : '');
    if (d.v.dataset.key === key && d.v.readyState >= 1 && (!sep(d) || d.a.readyState >= 1)) return Promise.resolve(true);
    d.v.dataset.clip = String(clip);
    d.v.dataset.key = key;
    const repaired = !!c.syncPoints?.length;
    d.v.dataset.sep = repaired || (c.sepAudio && !useLight && !useHalf) ? '1' : '0';
    d.v.dataset.aoff = String(repaired ? 0 : c.aOff || 0);
    d.v.src = MOCKED ? '' : (useHalf ? `/half/${clip}` : useLight ? `/light/${clip}` : `/media/${clip}`);
    if (sep(d) && !MOCKED) d.a.src = repaired ? alignedAudioUrl(clip, c) : `/audio/${clip}`;
    else { d.a.pause(); d.a.removeAttribute('src'); }
    applyVolume();
    const media = sep(d) && !useSoundEdit() ? [d.v, d.a] : [d.v];
    return Promise.all(media.map(waitMetadata)).then((ready) => ready.every(Boolean));
  }
  function setTime(d, tt) {
    d.audioDriftAt = null;
    d.v.currentTime = tt;
    if (sep(d)) d.a.currentTime = Math.max(0, aTime(d, tt));
  }
  function playDeck(d) {
    ensureGraph();
    applyVolume();
    startSoundEdit();
    d.v.play().catch(() => {});
    if (sep(d) && !useSoundEdit()) {
      // звук заранее выставлен на нужное место — не дёргаем его лишней перемоткой
      const want = aTime(d, d.v.currentTime);
      if (!hasAudioAt(d, want)) { d.a.pause(); return; }
      if (Math.abs(d.a.currentTime - want) > 0.04) d.a.currentTime = want;
      d.a.play().catch(() => {});
    }
  }
  function pauseDeck(d) { d.v.pause(); d.a.pause(); }
  function wait(clip, on) {
    $('#playerWait').classList.toggle('on', on);
    $('#playerWaitText').textContent = t('preview_wait');
    waitingFor = on ? clip : null;
  }
  function frameReady(d) {
    if (MOCKED) return Promise.resolve();
    return new Promise((res) => {
      let n = 0;
      const ok = () => !d.v.seeking && d.v.readyState >= 2 &&
        (!sep(d) || useSoundEdit() || (!d.a.seeking && d.a.readyState >= 2));
      const chk = () => { if (ok() || ++n > 50) res(); else setTimeout(chk, 16); };
      chk();
    });
  }
  async function goto(clip, tt, play) {
    const my = ++pending;
    clearTimeout(advTimer); advTimer = null;
    loadingDeck = 0;
    prep = null;
    if (!S.ready[clip]) { pauseDeck(cur()); wait(clip, true); waitArgs = [clip, tt, play]; return; }
    wait(null, false);
    let d = cur();
    if (d.v.dataset.clip !== String(clip)) {
      d = other();
      loadingDeck = my;
      // видео грузится дольше обычного — показываем это, а не чёрный экран
      const slow = setTimeout(() => { if (my === pending) { $('#playerWait').classList.add('on'); $('#playerWaitText').textContent = t('video_loading'); } }, 300);
      const ok = await load(d, clip);
      clearTimeout(slow);
      if (my === pending && !waitingFor) $('#playerWait').classList.remove('on');
      if (my !== pending) return;
      if (!ok) { loadingDeck = 0; setPlaying(false); pauseDeck(cur()); return; }
      setTime(d, tt);
      await frameReady(d);
      if (my !== pending) return;
      pauseDeck(cur());
      active = 1 - active;
      decks.forEach((x, i) => x.v.classList.toggle('active', i === active));
      loadingDeck = 0;
    } else {
      setTime(d, tt);
    }
    if (play) playDeck(d);
    if (mode === 'plan' && !peeking && !scrubbing) prepareNext();
  }
  /* Двойная буферизация: пока играет текущий кусок, вторая дека заранее встаёт на начало следующей
     склейки (видео и звук) и ждёт. На склейке деки меняются местами мгновенно — без ожидания перемотки. */
  let prep = null;   // { k: индекс куска, ready: дека уже перемоталась }
  const contiguous = (k) => {
    const a = items[k - 1], b = items[k];
    return a && b && a.clip === b.clip && Math.abs(b.in - a.out) < 0.05;
  };
  function prepareNext() {
    if (loadingDeck) return;
    let k = idx + 1;
    while (k < items.length && contiguous(k)) k++;
    if (k >= items.length) { prep = null; return; }
    if (prep && prep.k === k) return;
    const nx = items[k];
    if (!S.ready[nx.clip]) { prep = null; return; }
    const d = other();
    const my = { k, ready: false };
    prep = my;
    load(d, nx.clip).then((ok) => {
      if (prep !== my || !ok || d === cur()) return;
      pauseDeck(d);
      if (Math.abs(d.v.currentTime - nx.in) >= 0.02 ||
          (sep(d) && Math.abs(d.a.currentTime - aTime(d, nx.in)) >= 0.02)) setTime(d, nx.in);
      frameReady(d).then(() => { if (prep === my) my.ready = true; });
    });
  }
  function swapToPrepared() {
    const old = cur();
    active = 1 - active;
    const d = cur();
    decks.forEach((x, i) => x.v.classList.toggle('active', i === active));
    playDeck(d);
    pauseDeck(old);
    prep = null;
  }
  function globalTime() {
    const it = items[idx];
    if (!it) return 0;
    return it.t + Math.min(Math.max(cur().v.currentTime - it.in, 0), it.out - it.in);
  }
  function setPlaying(p) {
    playing = p;
    if (!p) { stopSoundEdit(); stopLanes(); clearTimeout(advTimer); advTimer = null; }
    $('#player').classList.toggle('playing', p);
    $('#playBtn').innerHTML = p ? ICON.pause : ICON.play;
  }
  function badge(text) {
    const b = $('#playerBadge');
    if (text) b.textContent = text;
    b.classList.toggle('on', !!text);
  }
  function findItem(tt) {
    let lo = 0, hi = items.length - 1, best = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (items[m].t <= tt) { best = m; lo = m + 1; } else hi = m - 1; }
    return best;
  }
  function highlight(clip, tt) {
    if (!S.analysis) return;
    const p = phraseAt(clip, tt);
    const id = p ? p.id : null;
    if (id === lastHl) return;
    if (lastHl != null) { const r = rowById.get(lastHl); if (r) r.row.classList.remove('playing'); }
    lastHl = id;
    $('#nowText').textContent = p ? p.words.map((w) => w[0]).join(' ') : '';
    $('#nowText').classList.toggle('link', !!p);
    if (p) { const r = rowById.get(id); if (r) r.row.classList.add('playing'); followNow(false); }
  }
  let nowWord = null;
  function highlightWord(clip, tt) {
    const p = lastHl != null ? S.analysis.phrases[lastHl] : null;
    let el = null;
    if (p && p.clip === clip) {
      let k = -1;
      for (let j = 0; j < p.words.length; j++) if (p.words[j][2] <= tt + 0.02) k = j; else break;
      if (k >= 0) el = wordEls[p.w0 + k];
    }
    if (el === nowWord) return;
    if (nowWord) nowWord.classList.remove('now');
    nowWord = el;
    if (el) el.classList.add('now');
  }
  // звук микрофона держим вплотную к видео: мелкое расхождение выправляем скоростью (без щелчков),
  // перематываем только при большом
  function syncAudio(d) {
    if (useSoundEdit() || !sep(d) || d.v.paused) return;
    if (d.v.seeking || d.v.readyState < 2) { d.a.pause(); return; }
    const want = aTime(d, d.v.currentTime);
    if (!hasAudioAt(d, want)) { d.a.pause(); return; }
    if (d.a.seeking || d.a.readyState < 2) return;
    const diff = d.a.currentTime - want;
    const now = performance.now();
    if (Math.abs(diff) > 0.35) {
      d.audioDriftAt ??= now;
      if (d.a.paused || now - d.audioDriftAt > 300) {
        d.a.currentTime = want;
        d.a.playbackRate = d.v.playbackRate;
        d.audioDriftAt = null;
      }
    } else d.audioDriftAt = null;
    if (d.a.paused && d.v.readyState >= 3) d.a.play().catch(() => {});
    const rate = d.v.playbackRate - (Math.abs(diff) < 0.03 ? 0 : Math.max(-0.075, Math.min(0.075, diff * 0.5)));
    if (Math.abs(d.a.playbackRate - rate) > 0.002) d.a.playbackRate = rate;
  }

  function tick() {
    requestAnimationFrame(tick);
    if (!items.length || S.view !== 'result') { stopSoundEdit(); stopLanes(); return; }
    if (loadingDeck) { stopSoundEdit(); stopLanes(); return; }
    const d = cur();
    syncAudio(d);
    if (mode === 'source') {
      stopSoundEdit();
      stopLanes();
      if (srcRange && d.v.currentTime >= srcRange.e) {
        if (queue.length) { const p = queue.shift(); srcRange = { clip: p.clip, e: p.end + 0.3 }; goto(p.clip, Math.max(0, p.start - 0.3), true); return; }
        pauseDeck(d); setPlaying(false); mode = 'plan'; badge(''); seek(lastGlobal, false);
      }
      highlight(srcRange && srcRange.clip, d.v.currentTime);
      return;
    }
    if (peeking) { stopLanes(); return; }
    const it = items[idx];
    if (Math.abs(gainOf(it, 'voice', d.v.currentTime) - appliedGain) > 0.002) applyVolume();   // свой уровень у куска и ключевые кадры
    if (playing && !waitingFor && !scrubbing && !d.v.seeking && d.v.currentTime >= it.out - 0.015 - LOOK) {
      advance();
      return;
    }
    else if (playing && !prep && !waitingFor && !scrubbing) prepareNext();
    applyZoom(it, d);
    syncScreen(it, d);
    if (!waitingFor && !scrubbing) lastGlobal = globalTime();
    updateSoundEdit(lastGlobal, playing && !scrubbing && !waitingFor && !d.v.paused && !d.v.seeking, d.v.playbackRate);
    updateLanes(d, playing && !scrubbing && !waitingFor && !d.v.paused && !d.v.seeking && d.v.readyState >= 3);
    TL.setHead(smoothHead(), playing && !scrubbing);
    $('#timeLabel').textContent = `${clock(lastGlobal)} / ${clock(S.plan ? S.plan.main_duration : total)}`;
    highlight(items[idx].clip, d.v.currentTime);
    highlightWord(items[idx].clip, d.v.currentTime);
  }
  /* Переход через склейку. Раньше переключались, когда время уже ушло за конец куска, — и на экран
     успевал попасть один кадр вырезанного («25-й кадр»). Теперь: колбэк кадров знает, какой кадр показан;
     если он последний в куске, переключаемся ровно к моменту, когда должен был выйти следующий. */
  const LOOK = 0.017;
  let advTimer = null;
  function advance() {
    clearTimeout(advTimer); advTimer = null;
    const d = cur(), it = items[idx];
    if (!it || !playing) return;
    if (idx + 1 >= items.length) { pauseDeck(d); setPlaying(false); return; }
    const k = idx + 1, nx = items[k];
    idx = k;
    if (nx.clip === it.clip && Math.abs(nx.in - it.out) < 0.05) { /* продолжение — играем дальше */ }
    else if (prep && prep.k === k && prep.ready) swapToPrepared();
    else { pauseDeck(d); goto(nx.clip, nx.in, true); }
    badge(nx.kind === 'alt' ? t('badge_alt') : '');
    prepareNext();
  }
  function watchFrames(d) {
    if (!d.v.requestVideoFrameCallback) return;
    const cb = (now, meta) => {
      d.v.requestVideoFrameCallback(cb);
      if (d !== cur() || !playing || peeking || scrubbing || waitingFor || loadingDeck || mode !== 'plan' || advTimer) return;
      const it = items[idx];
      if (!it || String(it.clip) !== d.v.dataset.clip) return;
      const fd = 1 / fpsOf(it.clip), rate = d.v.playbackRate || 1;
      const nextFrame = meta.mediaTime + fd;
      if (nextFrame >= it.out - 0.004) {
        const ms = Math.max(0, (Math.min(nextFrame, it.out) - meta.mediaTime) / rate * 1000 - 16);
        const myIdx = idx;
        advTimer = setTimeout(() => { advTimer = null; if (idx === myIdx) advance(); }, ms);
      }
    };
    d.v.requestVideoFrameCallback(cb);
  }
  /* Плавный плейхед: время видео обновляется раз в кадр (40 мс), и метка прыгала бы по кадрам.
     Между обновлениями двигаем её по часам, мягко подтягивая к настоящему времени. */
  let lastSeenG = null, seenAt = 0;
  function smoothHead() {
    const now = performance.now();
    if (!playing || scrubbing || waitingFor || peeking || mode !== 'plan') { lastSeenG = null; return lastGlobal; }
    if (lastGlobal !== lastSeenG) { lastSeenG = lastGlobal; seenAt = now; return lastGlobal; }
    // между обновлениями времени видео (раз в кадр) метка идёт по часам, но не дальше одного кадра
    const rate = cur().v.playbackRate || 1;
    return lastGlobal + Math.min((now - seenAt) / 1000 * rate, 1 / fpsOf(items[idx] ? items[idx].clip : 0));
  }
  let zPreview = null;
  function applyZoom(it, d) {
    let tr = '';
    if (zPreview) {
      const c = S.analysis.clips[it ? it.clip : 0], w = c.w || 1920, hh = c.h || 1080;
      tr = `translate(${(zPreview.x || 0) / w * 100}%, ${(zPreview.y || 0) / hh * 100}%) scale(${(zPreview.s || 100) / 100})`;
    } else if (it && it.z) {
      const c = S.analysis.clips[it.clip], w = c.w || 1920, hh = c.h || 1080;
      tr = `translate(${(it.z.x || 0) / w * 100}%, ${(it.z.y || 0) / hh * 100}%) scale(${(it.z.s || 100) / 100})`;
    }
    for (const x of decks) {
      const want = x === d ? tr : x.v.style.transform;
      if (x.v.style.transform !== want) x.v.style.transform = want;
    }
    // подготовленная дека сразу с зумом следующего куска — без рывка на склейке
    if (prep && items[prep.k]) {
      const n = items[prep.k], o2 = other();
      let t2 = '';
      if (n.z) { const c = S.analysis.clips[n.clip]; t2 = `translate(${(n.z.x || 0) / (c.w || 1920) * 100}%, ${(n.z.y || 0) / (c.h || 1080) * 100}%) scale(${(n.z.s || 100) / 100})`; }
      if (o2.v.style.transform !== t2) o2.v.style.transform = t2;
    }
  }
  // запись экрана: тот же момент, что и у камеры (через время микрофона)
  const sv = $('#vidScreen');
  function syncScreen(it, d) {
    const view = S.settings.screen_view || 'cam';
    const tr = S.settings.show_track >= 0 ? S.settings.show_track : 0;
    const ent = view !== 'cam' && it ? screenAt(S.analysis.screens || [], S.analysis.clips[it.clip], d.v.currentTime, tr) : null;
    const on = !!ent;
    sv.classList.toggle('on', !!on);
    $('#player').classList.toggle('has-screen', !!on);   // нет экрана в этом куске — показываем камеру как обычно
    if (!on) { if (!sv.paused) sv.pause(); return; }
    const si = ent[0];
    if (sv.dataset.si !== String(si)) { sv.dataset.si = String(si); sv.src = MOCKED ? '' : `/screen/${si}`; }
    const want = ent[1];
    if (want < 0 || sv.readyState < 1) return;
    if (d.v.paused) { if (!sv.paused) sv.pause(); if (Math.abs(sv.currentTime - want) > 0.08 && !sv.seeking) sv.currentTime = want; return; }
    if (sv.paused) { sv.currentTime = want; sv.play().catch(() => {}); return; }
    const diff = sv.currentTime - want;
    if (Math.abs(diff) > 0.3 && !sv.seeking) { sv.currentTime = want; sv.playbackRate = 1; }
    else sv.playbackRate = Math.abs(diff) < 0.04 ? 1 : 1 - Math.max(-0.05, Math.min(0.05, diff));
  }
  function seek(tt, play = playing) {
    if (!items.length) return;
    mode = 'plan'; srcRange = null;
    applyVolume();
    idx = findItem(tt);
    const it = items[idx];
    const st = Math.min(Math.max(it.in + (tt - it.t), it.in), it.out - 0.02);
    lastGlobal = it.t + (st - it.in);
    stopSoundEdit();
    updateSoundEdit(lastGlobal, false);
    badge(it.kind === 'alt' ? t('badge_alt') : '');
    goto(it.clip, st, play);
  }
  function bySource(clip, tt) {
    let best = null;
    for (const x of items) {
      if (x.clip !== clip) continue;
      if (tt >= x.in - 0.01 && tt <= x.out) return x.t + (tt - x.in);
      if (x.in > tt && (!best || x.in < best.in)) best = x;
    }
    return best ? best.t : lastGlobal;
  }
  return {
    setPlan(plan) {
      prep = null;
      const first = !items.length;
      const keep = items.length && items[idx] ? { clip: items[idx].clip, t: cur().v.currentTime } : null;
      items = plan.timeline;
      const edited = !MOCKED && S.audioItems?.some((p, i) => p.fade || Math.abs(p.t - items[i].t) > 0.0001);
      if (editedSound !== !!edited) {
        editedSound = !!edited;
        if (!editedSound) stopSoundEdit(true);
        applyVolume();
      }
      total = Math.max(plan.duration, 0.001);
      if (!items.length) return;
      if (first) { seek(0, false); return; }
      if (mode === 'plan' && keep) {
        const g = bySource(keep.clip, keep.t);
        idx = findItem(g);
        const it = items[idx];
        if (!(it.clip === keep.clip && keep.t >= it.in - 0.01 && keep.t <= it.out)) seek(g);
      }
    },
    reset() {
      pending++;
      loadingDeck = 0;
      prep = null;
      editedSound = false;
      stopSoundEdit(true);
      items = []; idx = 0; lastHl = null;
      decks.forEach((d) => { pauseDeck(d); d.v.removeAttribute('src'); d.a.removeAttribute('src'); d.v.dataset.clip = ''; d.v.load(); });
    },
    toggle() {
      if (!items.length) return;
      if (peeking) { peeking = false; seek(lastGlobal, false); }
      const d = cur();
      if (playing) { pauseDeck(d); setPlaying(false); }
      else {
        if (mode === 'plan' && idx === items.length - 1 && d.v.currentTime >= items[idx].out - 0.03) seek(0, true);
        else if (!waitingFor) playDeck(d);
        setPlaying(true);
      }
    },
    pause() { decks.forEach(pauseDeck); $('#vidScreen').pause(); setPlaying(false); },
    seek(tt, play) { queue = []; return seek(tt, play); },
    // перетаскивание курсора: метка двигается сразу за мышью, видео догоняет не чаще 20 раз в секунду
    scrub(tt) {
      scrubbing = true;
      lastGlobal = Math.min(Math.max(tt, 0), total);
      TL.setHead(lastGlobal, false);
      $('#timeLabel').textContent = `${clock(lastGlobal)} / ${clock(S.plan ? S.plan.main_duration : total)}`;
      const now = performance.now();
      // кадр догоняет мышь сразу, как только видео закончило прошлую перемотку
      if (!cur().v.seeking && now - lastScrubSeek > 16) { lastScrubSeek = now; scrubWant = null; seek(lastGlobal, false); }
      else scrubWant = lastGlobal;
    },
    endScrub(tt) { scrubbing = false; seek(tt, playing); },
    proxyReady(clip) {
      if (waitingFor === clip && waitArgs) { const [c, tt, p] = waitArgs; waitArgs = null; goto(c, tt, p || playing); }
    },
    // смена качества на лету: перезагружаем текущий клип с той же позиции
    reloadCurrent() {
      const d = cur();
      if (!items.length) return;
      const tt = d.v.currentTime, clip = +d.v.dataset.clip, was = playing;
      decks.forEach((x) => { x.v.dataset.key = ''; });
      other().v.dataset.clip = '';
      pauseDeck(d);
      d.v.dataset.clip = '';
      goto(clip, tt, was);
    },
    playPhrase(p, wordIndex) {
      const st = phraseStatus(p);
      const from = wordIndex != null ? (p.words[wordIndex - p.w0] || [])[2] : null;
      const it = items.find((x) => x.phrases.includes(p.id) && (st !== 'alt' || x.kind === 'alt'));
      if (it && st !== 'bad') {
        const srcT = from != null ? from - 0.05 : Math.max(p.start - 0.1, it.in);
        const g = it.kind === 'alt' && from == null ? it.t : bySource(p.clip, Math.max(srcT, it.in));
        seek(g, true); setPlaying(true);
        TL.reveal(g);
      } else {
        mode = 'source';
        srcRange = { clip: p.clip, e: p.end + 0.3 };
        badge(t('badge_src'));
        goto(p.clip, Math.max(0, (from != null ? from : p.start) - 0.3), true);
        setPlaying(true);
      }
    },
    nudge(dt) { seek(Math.min(Math.max(lastGlobal + dt, 0), total), playing); },
    playQueue(list) {
      if (!list.length) return;
      queue = list.slice(1);
      const p = list[0];
      mode = 'source';
      srcRange = { clip: p.clip, e: p.end + 0.3 };
      badge(t('badge_queue', list.length));
      goto(p.clip, Math.max(0, p.start - 0.3), true);
      setPlaying(true);
    },
    forcePlay() { if (!playing) this.toggle(); },
    time() { return lastGlobal; },
    syncPosition() {
      const it = items[findItem(lastGlobal)];
      return it && { clip: it.clip, time: Math.min(it.out, it.in + Math.max(0, lastGlobal - it.t)) };
    },
    refreshSync() {
      decks.forEach((d) => { d.v.dataset.key = ''; d.v.dataset.clip = ''; });
      seek(lastGlobal, false);
    },
    refreshZoom() { if (items[idx]) applyZoom(items[idx], cur()); },
    previewZoom(z, label) { zPreview = z; badge(z ? label : ''); if (items[idx]) applyZoom(items[idx], cur()); },
    debug() { return { idx, active, playing, mode, waitingFor, scrubbing, peeking, prep: prep && { ...prep }, advTimer: !!advTimer, pending }; },
    // J K L: L — вперёд (повторно — быстрее), J — назад, K — стоп
    shuttle(dir) {
      clearInterval(revTimer); revTimer = null;
      if (!items.length) return;
      const d = cur();
      if (dir === 0) { shuttleDir = 0; shuttleRate = 1; decks.forEach((x) => { x.v.playbackRate = 1; }); if (playing) this.toggle(); return; }
      shuttleRate = shuttleDir === dir ? Math.min(shuttleRate * 2, 8) : 1;
      shuttleDir = dir;
      if (dir > 0) {
        decks.forEach((x) => { x.v.playbackRate = shuttleRate; });
        if (!playing) this.toggle();
        if (shuttleRate > 1) toast(`▶▶ ×${shuttleRate}`, { ms: 700 });
        return;
      }
      // назад браузер играть не умеет — идём шагами
      if (playing) { pauseDeck(d); setPlaying(false); }
      const stepS = 0.08 * shuttleRate;
      revTimer = setInterval(() => {
        const g = Math.max(0, lastGlobal - stepS);
        seek(g, false);
        TL.setHead(g, false);
        if (g <= 0) { clearInterval(revTimer); revTimer = null; shuttleDir = 0; }
      }, 80);
      toast(`◀◀ ×${shuttleRate}`, { ms: 700 });
    },
    step(n) {
      clearInterval(revTimer); revTimer = null; shuttleDir = 0;
      if (playing) { decks.forEach(pauseDeck); setPlaying(false); }
      const g = Math.min(Math.max(0, Math.round(lastGlobal * 25 + n) / 25), Math.max(0, total - 0.02));
      seek(g, false);
      TL.setHead(g, false);
      TL.reveal(g);
    },
    // во время подрезки показываем кадр источника под краем
    peek(clip, src) {
      if (!S.ready[clip]) return;
      if (!peeking) { peeking = true; if (playing) { decks.forEach(pauseDeck); setPlaying(false); } }
      const now = performance.now();
      if (now - lastScrubSeek < 40) return;
      lastScrubSeek = now;
      goto(clip, Math.max(0, src), false);
    },
    unpeek() { if (!peeking) return; peeking = false; seek(lastGlobal, false); },
    setVolume(v) { volume = v; muted = v === 0 ? muted : false; applyVolume(); },
    toggleMute() { muted = !muted; applyVolume(); return muted; },
    currentPhrase() { return lastHl; },
    currentClip() { return +cur().v.dataset.clip; },
    init() {
      decks[0].v.classList.add('active');
      $('#playBtn').innerHTML = ICON.play;
      $('#playBtn').addEventListener('click', () => this.toggle());
      $('#bigPlay').addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
      $('#player').addEventListener('click', () => this.toggle());
      for (const d of decks) {
        watchFrames(d);
        d.v.addEventListener('seeked', () => {
          if (scrubbing && scrubWant != null && d === cur()) { const g = scrubWant; scrubWant = null; lastScrubSeek = performance.now(); seek(g, false); lastGlobal = g; }
        });
        // видео встало на подгрузку — звук ждёт вместе с ним
        d.v.addEventListener('waiting', () => d.a.pause());
        d.v.addEventListener('pause', () => d.a.pause());
      }
      requestAnimationFrame(tick);
    },
  };
})();

/* громкость */
function renderVolume() {
  const v = S.settings.volume ?? 1;
  const p = Math.round(v * 100);
  $('#volFill').style.width = p + '%';
  $('#volKnob').style.left = p + '%';
  $('#volBtn').innerHTML = v === 0 || volMuted ? ICON.mute : ICON.vol;
  $('#volBtn').title = t('volume') + ` · ${volMuted ? 0 : p}%`;
}
let volMuted = false, volSave = null;
(function initVolume() {
  const sl = $('#volSlider');
  let drag = false;
  const set = (e) => {
    const r = sl.getBoundingClientRect();
    const v = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
    S.settings.volume = +v.toFixed(2);
    volMuted = false;
    Player.setVolume(S.settings.volume);
    renderVolume();
    clearTimeout(volSave);
    volSave = setTimeout(() => api('save_settings', { volume: S.settings.volume }), 400);
  };
  sl.addEventListener('pointerdown', (e) => { drag = true; sl.setPointerCapture(e.pointerId); set(e); });
  sl.addEventListener('pointermove', (e) => { if (drag) set(e); });
  sl.addEventListener('pointerup', () => { drag = false; });
  sl.addEventListener('wheel', (e) => {
    e.preventDefault();
    S.settings.volume = Math.min(1, Math.max(0, (S.settings.volume ?? 1) + (e.deltaY < 0 ? 0.05 : -0.05)));
    Player.setVolume(S.settings.volume); renderVolume();
  }, { passive: false });
  $('#volBtn').addEventListener('click', () => { volMuted = Player.toggleMute(); renderVolume(); });
})();

/* клик по тексту текущей фразы под плеером — прокрутить список к ней */
$('#nowText').addEventListener('click', () => {
  const id = Player.currentPhrase();
  if (id == null) return;
  const r = rowById.get(id);
  if (!r) return;
  if (r.row.hidden) { S.filter = 'all'; $('#searchInput').value = ''; applySearch(); updatePhrases(); }
  document.querySelector('.side-tab[data-tab="text"]').click();
  scrollRowIntoView(r.row);
  flash(r.row);
});

let WAVES = [], WAVE_FPS = 25;
const decodeWave = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/* ---------- несколько звуковых потоков в файле и громкость клипов ---------- */
// Запись экрана из OBS: речь — в одном потоке, звук компьютера — в другом. Каждый такой поток —
// своя аудиодорожка (A3…): у основного видео и у записей экрана на дополнительных дорожках.
let STREAM_WAVES = {};
async function loadStreamWaves(reset) {
  if (reset) STREAM_WAVES = {};
  const an = S.analysis;
  if (!an || MOCKED || !extraLanes().length) return;
  const res = await api('stream_waves');
  if (S.analysis !== an) return;
  STREAM_WAVES = {};
  for (const [k, v] of Object.entries(res || {})) STREAM_WAVES[k] = decodeWave(v);
  TL.redraw();
}
const dbOf = (it, lane) => (it && it.vol && it.vol[lane]) || 0;   // усиление клипа (G)
// итоговая громкость в момент t исходника: усиление + уровень (линия и ключевые кадры)
const gainOf = (it, lane, t) => (it ? Math.pow(10, Edit.dbAt(it, lane, t ?? it.in) / 20) : 1);
const fmtDb = (db) => (db > 0 ? '+' : db < 0 ? '−' : '') + Math.abs(db).toFixed(Math.abs(db) % 1 ? 1 : 0) + ' ' + t('u_db');
function extraLanes() {
  const an = S.analysis;
  if (!an) return [];
  const out = [];
  const xs = [...new Set(an.clips.flatMap((c) => (c.audioOnly ? [] : c.streams || [])))].sort((a, b) => a - b);
  for (const k of xs) out.push({ lane: 'x' + k, stream: k, sub: t('lane_desk') });
  const pairs = new Map();
  for (const s of an.screens || []) for (const k of s.streams || []) pairs.set(`${s.track || 0}.${k}`, [s.track || 0, k]);
  for (const [key, [tr, k]] of [...pairs].sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1])) {
    out.push({ lane: 's' + key, track: tr, stream: k, sub: t('lane_scr') });
  }
  return out;
}
function laneTitle(lane) {
  const row = TL_ROWS().find((r) => r.lane === lane);
  return row ? `${row.id} · ${t('lane_name_' + (lane === 'voice' ? 'voice' : lane === 'cam' ? 'cam' : lane[0] === 's' ? 'scr' : 'desk'))}` : lane;
}
function TL_ROWS() {
  const an = S.analysis;
  if (!an) return [];
  const out = [];
  const tr = [...new Set((an.screens || []).map((s) => s.track || 0))].sort((a, b) => b - a);
  for (const k of tr) out.push({ id: 'V' + (k + 2), kind: 'video', h: 30, track: k, sub: (an.screens.find((s) => (s.track || 0) === k) || {}).name });
  const ao = an.clips.length && an.clips.every((c) => c.audioOnly);
  if (!ao) out.push({ id: 'V1', kind: 'video', h: 46 });
  out.push({ id: 'A1', kind: 'audio', h: ao ? 72 : 54, sub: an.mics.length ? 'mic' : 'cam', lane: 'voice' });
  if (!ao && an.mics.length && S.settings.camera_audio !== 'off') out.push({ id: 'A2', kind: 'audio', h: 20, cam: true, sub: 'cam', lane: 'cam' });
  let n = out.filter((r) => r.kind === 'audio').length;
  for (const l of ao ? [] : extraLanes()) out.push({ id: 'A' + (++n), kind: 'audio', h: 40, ...l });
  return out;
}
/* Усиление звука (Audio Gain) — как окно G в Premiere: задать усиление, изменить на N дБ,
   нормализовать максимальный пик или все пики. Ctrl+Z отменяет одним шагом. */
const parseDb = (v) => { const x = parseFloat(String(v).replace(',', '.').replace(/[−–]/g, '-')); return Number.isFinite(x) ? x : null; };
const fmtNum = (x) => String(Math.round(x * 10) / 10).replace('.', LANG === 'ru' ? ',' : '.');
function lanesFor(ks) {   // куда применять: дорожка, по которой кликнули, иначе весь звук клипов
  if (S.gainLane) return [S.gainLane];
  const rows = TL_ROWS().filter((r) => r.kind === 'audio' && r.lane && !r.cam);
  return rows.filter((r) => ks.some((k) => peakDb(S.items[k], r.lane) !== undefined)).map((r) => r.lane);
}
/** Пик клипа на дорожке, дБ без учёта усиления (по волне); null — волны нет; undefined — звука на дорожке у клипа нет. */
function peakDb(it, lane) {
  if (!it) return undefined;
  const an = S.analysis;
  let wave = null, from = it.in;
  if (lane === 'voice') wave = WAVES[it.clip];
  else if (lane[0] === 'x') {
    if (!(an.clips[it.clip].streams || []).includes(+lane.slice(1))) return undefined;
    wave = STREAM_WAVES[`c${it.clip}_${lane.slice(1)}`];
  } else if (lane[0] === 's') {
    const [tr, k] = lane.slice(1).split('.').map(Number);
    const e = (it.scr || []).find((q) => ((an.screens || [])[q[0]]?.track || 0) === tr && (an.screens[q[0]].streams || []).includes(k));
    if (!e) return undefined;
    wave = STREAM_WAVES[`s${e[0]}_${k}`]; from = e[1];
  } else return null;
  if (!wave) return null;
  const fps = WAVE_FPS || 200, a = Math.max(0, Math.floor(from * fps)), b = Math.min(wave.length, Math.ceil((from + it.out - it.in) * fps));
  let m = 0;
  for (let i = a; i < b; i++) if (wave[i] > m) m = wave[i];
  return b > a ? 20 * Math.log10(Math.max(1e-5, Math.pow(m / 255, 1 / 0.6))) : null;
}
function closeGain() { const d = $('#gainDialog'); if (d) { d.close(); d.remove(); } }
function openGain(ks) {
  closeGain();
  closeMenu();
  ks = ks.filter((k) => S.edl[k]);
  if (!ks.length) { toast(t('nothing_selected')); return; }
  const lanes = lanesFor(ks);
  if (!lanes.length) { toast(t('gain_no_audio')); return; }
  const hasPeaks = lanes.some((l) => ks.some((k) => peakDb(S.items[k], l) != null));
  let maxPeak = null;
  for (const lane of lanes) for (const k of ks) {
    const v = peakDb(S.items[k], lane);
    if (v != null) maxPeak = Math.max(maxPeak ?? -Infinity, v + dbOf(S.edl[k], lane));
  }
  const first = dbOf(S.edl[ks[0]], lanes[0]);
  const same = ks.every((k) => lanes.every((l) => dbOf(S.edl[k], l) === first));
  const dlg = h('dialog', { id: 'gainDialog', class: 'gain-dialog' });
  dlg.append(h('div', { class: 'gain-title' }, t('gain_title')),
    h('div', { class: 'muted gain-sub' }, lanes.map(laneTitle).join(', ') + (ks.length > 1 ? ' · ' + t('gain_clips', ks.length) : '')));
  const rows = {};
  for (const [id, v] of [['set', same ? first : 0], ['adjust', 0], ['max', 0], ['all', 0]]) {
    const disabled = (id === 'max' || id === 'all') && !hasPeaks;
    const radio = h('input', { type: 'radio', name: 'gainMode', value: id, checked: id === 'adjust', disabled });
    const num = h('input', { type: 'text', class: 'gain-num', value: fmtNum(v), inputmode: 'decimal', disabled, spellcheck: 'false' });
    num.addEventListener('focus', () => { radio.checked = true; num.select(); });
    num.addEventListener('keydown', (e) => {   // ↑ ↓ — по 1 дБ, Shift — по 0,1
      if (e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
      e.preventDefault();
      num.value = fmtNum((parseDb(num.value) ?? 0) + (e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.1 : 1));
    });
    radio.addEventListener('change', () => num.focus());
    rows[id] = { radio, num };
    dlg.append(h('label', { class: 'gain-opt' + (disabled ? ' off' : '') }, radio, h('span', {}, t('gain_' + id)), num, h('span', { class: 'muted' }, t('u_db'))));
  }
  dlg.append(h('div', { class: 'gain-peak muted' }, t('gain_peak') + ': ' + (maxPeak == null ? '—' : fmtDb(Math.round(maxPeak * 10) / 10))));
  const ok = h('button', { class: 'btn btn-primary', type: 'button' }, 'OK');
  const cancel = h('button', { class: 'btn btn-secondary', type: 'button', onclick: closeGain }, t('close_cancel'));
  dlg.append(h('div', { class: 'gain-btns' }, cancel, ok));
  const apply = () => {
    const mode = Object.keys(rows).find((id) => rows[id].radio.checked);
    const v = parseDb(rows[mode].num.value);
    if (v == null) { rows[mode].num.focus(); return; }
    let e = S.edl;
    const clamp = (x) => Math.max(-60, Math.min(60, x));
    for (const lane of lanes) {
      const top = Math.max(...ks.map((k) => (peakDb(S.items[k], lane) ?? -Infinity) + dbOf(S.edl[k], lane)));
      for (const k of ks) {
        const cur = dbOf(S.edl[k], lane), pk = peakDb(S.items[k], lane);
        if (pk === undefined) continue;
        let g = cur;
        if (mode === 'set') g = v;
        else if (mode === 'adjust') g = cur + v;
        else if (mode === 'max' && Number.isFinite(top)) g = cur + (v - top);
        else if (mode === 'all' && pk != null) g = v - pk;
        e = Edit.setVol(e, [k], lane, clamp(g));
      }
    }
    closeGain();
    commit(e, true);
  };
  ok.addEventListener('click', apply);
  dlg.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); apply(); } });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  rows.adjust.num.focus();
}
function gainTargets(i) {
  if (i != null) return S.sel.has(i) ? [...S.sel] : [i];
  if (S.sel.size) return [...S.sel];
  const a = Edit.at(S.edl, Player.time());
  return a.k >= 0 ? [a.k] : [];
}
function gainMenuItem(ks, lane) {
  const db = dbOf(S.edl[ks[0]], lane);
  return { label: t('ctx_gain'), sub: (db ? fmtDb(db) + ' · ' : '') + Keys.label('audio_gain'), fn: () => { S.gainLane = lane; setTimeout(() => openGain(ks), 0); } };
}
function levelMenuItems(k, lane, band) {   // ключевые кадры громкости в меню клипа
  const out = [];
  if (band?.j != null) out.push({ label: t('key_delete'), sub: 'Delete', fn: () => deleteKey({ k, lane, j: band.j }) });
  const v = S.edl[k]?.lvl?.[lane];
  if (Array.isArray(v)) out.push({ label: t('key_clear'), fn: () => commit(Edit.setLevel(S.edl, k, lane, null), true) });
  else if (v) out.push({ label: t('level_reset'), sub: fmtDb(v), fn: () => commit(Edit.setLevel(S.edl, k, lane, null), true) });
  return out;
}
const TL = createTimeline({
  canvas: $('#tlCanvas'), mmCanvas: $('#mmCanvas'), mmWrap: $('#minimap'), mmView: $('#mmView'),
  slider: $('#zoomSlider'), tip: $('#tlTip'), frameWord: '',
  onSeek: (tt) => Player.seek(tt),
  onScrub: (tt) => Player.scrub(tt),
  onScrubEnd: (tt) => Player.endScrub(tt),
  cuts: () => CUTS,
  onCutClick: (c) => openCutCard(c),
  tracks: TL_ROWS,
  wave: (clip) => WAVES[clip] || null,
  streamWave: (key) => STREAM_WAVES[key] || null,
  clipHasStream: (clip, k) => (S.analysis.clips[clip]?.streams || []).includes(k),
  screenHasStream: (si, k) => ((S.analysis.screens || [])[si]?.streams || []).includes(k),
  gainOf: dbOf,
  dbAt: (it, lane, t) => Edit.dbAt(it, lane, t),
  levelAt: (it, lane, t) => Edit.levelAt(it, lane, t),
  selectedKey: () => S.selKey,
  onKeySelect: (key) => { S.selKey = key; if (key) { S.sel = new Set(); S.selCut = null; } TL.redraw(); },
  onLevel: (k, lane, value, token) => {   // линия громкости тянется: история — один шаг на всё перетаскивание
    if (levelToken !== token) { levelToken = token; Edit.push(curState()); markDirty(); }
    S.edl = Edit.setLevel(S.edl, k, lane, value);
    S.manual = true;
    if (Array.isArray(value) && S.selKey && S.selKey.k === k && S.selKey.lane === lane) S.selKey = { ...S.selKey, j: Math.min(S.selKey.j, value.length - 1) };
    cancelAnimationFrame(levelRaf);
    levelRaf = requestAnimationFrame(() => renderEDL(false));
  },
  onLevelEnd: () => { cancelAnimationFrame(levelRaf); renderEDL(false); },
  get dbWord() { return t('u_db'); },
  onRow: (row) => { S.gainLane = row.kind === 'audio' && row.lane ? row.lane : null; },
  get waveFps() { return WAVE_FPS; },
  trackOf: (si) => ((S.analysis.screens || [])[si] || {}).track || 0,
  screenName: (si) => ((S.analysis.screens || [])[si] || {}).name || '',
  tool: () => S.tool,
  snapping: () => snapping(),
  selection: () => S.sel,
  clipLane: () => S.clipLane,
  audioItems: (preview) => preview ? Edit.audioLayout(preview, audioHandles) : S.audioItems || [],
  linkedSelection: () => S.linkedSelection !== false,
  frame: editFrame,
  marks: () => S.marks,
  onSelect: selectClip,
  onSelectRange: selectRange,
  onSelectSet: selectSet,
  selectedCut: () => {
    if (S.selCut == null) return null;
    const lane = S.cutLane, items = lane === 'audio' ? S.audioItems : S.items;
    return items?.[S.selCut + 1] ? { time: items[S.selCut + 1].t, lane } : null;
  },
  onSelectCut: (k, lane) => {
    closeCutCard();
    S.sel = new Set(); S.selCut = k; S.cutLane = lane;
    TL.redraw();
  },
  onPointerStart: () => { if (cutOpen) closeCutCard(); },
  onCutAt: (tt, e) => {
    const k = cutAt(tt);
    if (k < 0) return;
    S.sel = new Set(); S.selCut = k; S.cutLane = null;
    const c = CUTS[k];
    if (c) openCutCard(c, e);
    TL.redraw();
  },
  previewOp: (op) => itemsFrom(opResult(S.edl, op)),
  onEdit: (op) => runOp(op),
  onEdgeFrame: (clip, src) => { if (!Player.debug().playing) Player.peek(clip, src); },   // во время просмотра не останавливаем
  onDragEnd: () => Player.unpeek(),
  onContext: (it, e, i, audioCut, row, band) => {
    const fake = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) };
    const audioRow = row && row.kind === 'audio' && row.lane && !row.cam;
    if (band?.j != null) {   // правый клик по ключевому кадру
      openMenu(fake, laneTitle(row.lane), levelMenuItems(i, row.lane, band));
      return;
    }
    if (row && row.track != null) {   // дорожка записи экрана: только громкость её звука
      if (audioRow) openMenu(fake, laneTitle(row.lane), [gainMenuItem(gainTargets(i), row.lane), ...levelMenuItems(i, row.lane)]);
      return;
    }
    if (audioCut != null) {
      S.sel = new Set(); S.selCut = audioCut; S.cutLane = 'audio'; TL.redraw();
      const entries = [{ label: t('k_audio_fade'), sub: Keys.label('audio_fade'), fn: applyAudioFade }];
      if (S.audioItems[audioCut + 1]?.fade) entries.push({ label: t('audio_remove_fade'), fn: deleteSelected });
      openMenu(fake, 'A1', entries);
      return;
    }
    const ps = it.phrases.map((id) => S.analysis.phrases[id]).filter(Boolean);
    const items = [{ label: t('ctx_delete'), sub: Keys.label('ripple_delete'), fn: () => runOp({ type: 'delete', ks: S.sel.has(i) ? [...S.sel] : [i] }) }];
    if (row && row.kind === 'audio' && row.lane) items.unshift(gainMenuItem(gainTargets(i), row.lane), ...(audioRow ? levelMenuItems(i, row.lane) : []));
    else if (row && row.kind === 'video') items.unshift({ label: t('ctx_gain'), sub: Keys.label('audio_gain'), fn: () => { S.gainLane = null; setTimeout(() => openGain(gainTargets(i)), 0); } });
    items.push({ label: t('ctx_label'), sub: '›', fn: () => { const ks = S.sel.has(i) ? [...S.sel] : [i]; setTimeout(() => openMenu(fake, t('ctx_label'), labelMenuItems(ks)), 0); } });
    items.push({ label: t('ctx_split_here'), sub: Keys.label('split'), fn: () => { Player.seek(Math.max(Player.time(), it.t), false); splitAtHead(); } });
    items.push({ label: t('re_ctx'), sub: Keys.label('reanalyze'), fn: () => reanalyzeRegion(S.sel.has(i) ? [...S.sel] : [i]) });
    for (const p of ps.slice(0, 6)) items.push({ label: t('remove_phrase', p.words.map((w) => w[0]).join(' ').slice(0, 44)), fn: () => setStatus([p], 'bad') });
    openMenu(fake, `${S.analysis.clips[it.clip].name} · ${tc(it.in)}–${tc(it.out)}`, items);
  },
  label: (it) => {
    if (!it.phrases.length) return S.analysis.clips[it.clip].name;
    const p = S.analysis.phrases[it.phrases[0]];
    return p ? p.words.map((w) => w[0]).join(' ') : '';
  },
  fillTip: (tip, it) => {
    tip.innerHTML = '';
    tip.append(h('div', { class: 'muted' }, `${S.analysis.clips[it.clip].name} · ${tc(it.in)}–${tc(it.out)} · ${((it.out - it.in)).toFixed(2)} ${t('u_s')}`));
    const text = it.phrases.map((id) => S.analysis.phrases[id]).filter(Boolean).map((p) => p.words.map((w) => w[0]).join(' ')).join(' ');
    if (text) tip.append(h('div', {}, text.length > 200 ? text.slice(0, 200) + '…' : text));
  },
});
window.TL = TL;
S.tool = 'select'; S.sel = new Set(); S.marks = {};
renderTools();
$('#zoomIn').addEventListener('click', () => TL.zoomIn());
$('#zoomOut').addEventListener('click', () => TL.zoomOut());
$('#zoomFit').addEventListener('click', () => TL.fit());
Player.init();

$('#syncBtn').addEventListener('click', () => {
  const tr = (ru, en) => LANG === 'ru' ? ru : en;
  const pos = Player.syncPosition();
  const c = pos && S.analysis.clips[pos.clip];
  if (MOCKED || !c?.sync?.ok || c.audioOnly || !S.ready[pos.clip]) {
    toast(tr('Поставь курсор на видео с синхронизированным микрофоном', 'Place the playhead on video synced to a microphone'));
    return;
  }
  Player.pause();
  const at = Math.min(Math.max(0, c.duration - 0.04), pos.time);
  const step = 1 / (c.fps || 25);
  const from = Math.min(Math.floor(at / step) * step, c.duration - step);
  const points = c.syncPoints || [];
  const active = points.filter((p) => p.start <= at).at(-1);
  let offset = syncOffset(c, at), data = null, sampleRequest = 0, raf = 0;
  const dlg = h('dialog', { id: 'syncDialog', class: 'sync-dialog' });
  const video = h('video', { src: `/media/${pos.clip}`, controls: true, preload: 'metadata' });
  const audio = h('audio', { src: `/syncmic/${c.sync.mic}`, preload: 'metadata' });
  const camera = h('canvas', { width: 800, height: 48, 'aria-label': tr('Волна камеры', 'Camera waveform') });
  const mic = h('canvas', { id: 'syncDialogMic', width: 800, height: 48, 'aria-label': tr('Волна микрофона', 'Microphone waveform') });
  const value = h('input', { type: 'number', step: '0.001', 'aria-label': tr('Смещение в секундах', 'Offset in seconds') });
  const scope = h('select', { 'aria-label': tr('Область правки', 'Correction scope') },
    h('option', { value: 'point' }, tr(`С исходного кадра ${tc(from)}`, `From source frame ${tc(from)}`)),
    active && h('option', { value: 'active' }, tr(`Изменить точку ${tc(active.start)}`, `Edit point at ${tc(active.start)}`)),
    h('option', { value: 'all' }, tr('Весь исходник', 'Whole source clip')));
  const status = h('div', { class: 'set-desc', role: 'status' });
  const listen = h('select', { 'aria-label': tr('Что слушать', 'Audio to monitor') },
    h('option', { value: 'mic' }, tr('Микрофон', 'Microphone')),
    c.direct && c.hasCameraAudio && h('option', { value: 'cam' }, tr('Камера', 'Camera')));
  const button = (label, fn, cls = 'btn-secondary') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
  const suggestion = button(tr('Применить подсказку', 'Use suggestion'), () => setOffset(data.suggestion));
  suggestion.disabled = true;

  function draw(canvas, peaks, first, duration, shift) {
    const ctx = canvas.getContext('2d'), { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#6aabf5';
    const scale = Math.max(0.001, ...peaks) / (height * 0.45);
    peaks.forEach((amp, i) => {
      const x = (first + i / 100 - data.start - shift) * width / duration;
      const bar = amp / scale;
      ctx.fillRect(x, height / 2 - bar, Math.max(1, width / duration / 100), 2 * bar);
    });
    ctx.fillStyle = '#ecae57';
    ctx.fillRect((at - data.start) * width / duration, 0, 2, height);
  }
  function paint() {
    if (!data) return;
    draw(camera, data.camera, data.start, data.length, 0);
    draw(mic, data.mic, data.micStart, data.length, offset);
  }
  function align(force = false) {
    video.muted = listen.value !== 'cam';
    const want = video.currentTime + offset;
    if (!video.muted || video.paused || video.seeking || video.readyState < 2 ||
        audio.readyState < 1 || want < 0 || want >= audio.duration) {
      audio.pause();
      return;
    }
    if (!audio.seeking && (force || Math.abs(audio.currentTime - want) > 0.10)) audio.currentTime = want;
    if (audio.paused) audio.play().catch(() => {});
  }
  function setOffset(next) {
    if (!Number.isFinite(next) || Math.abs(next) > 86400) return;
    offset = Math.round(next * 10000) / 10000;
    value.value = offset;
    align(true);
    paint();
  }
  async function sample() {
    const id = ++sampleRequest;
    suggestion.disabled = true;
    status.textContent = tr('Сравниваю звук вокруг выбранного кадра…', 'Comparing audio around the selected frame…');
    try {
      const next = await api('sync_sample', pos.clip, at, offset);
      if (!dlg.open || id !== sampleRequest) return;
      data = next;
      suggestion.disabled = data?.suggestion == null;
      status.textContent = suggestion.disabled ? tr('Уверенного совпадения в пределах ±4 с нет.', 'No reliable match within ±4 s.') :
        tr(`Подсказка по звуку: ${secFmt(data.suggestion)}`, `Suggested offset: ${secFmt(data.suggestion)}`);
      paint();
    } catch {
      if (dlg.open && id === sampleRequest) status.textContent = tr('Не удалось прочитать звуковые волны.', 'Could not read waveforms.');
    }
  }
  let drag = null;
  mic.addEventListener('pointerdown', (e) => {
    if (!data) return;
    drag = { x: e.clientX, offset };
    mic.setPointerCapture(e.pointerId);
  });
  mic.addEventListener('pointermove', (e) => {
    if (drag) setOffset(drag.offset - (e.clientX - drag.x) * data.length / mic.clientWidth);
  });
  for (const event of ['pointerup', 'lostpointercapture']) mic.addEventListener(event, () => { drag = null; });
  value.addEventListener('change', () => setOffset(value.valueAsNumber));
  listen.addEventListener('change', () => align(true));
  video.addEventListener('loadedmetadata', () => { video.currentTime = at; }, { once: true });
  video.addEventListener('error', () => { status.textContent = tr('Не удалось открыть видео.', 'Could not open video.'); });
  audio.addEventListener('error', () => { status.textContent = tr('Не удалось воспроизвести файл микрофона.', 'Could not play the microphone file.'); });
  const loop = () => { align(); raf = requestAnimationFrame(loop); };
  let saving = false;
  async function save(next) {
    if (saving) return;
    saving = true;
    try {
      status.textContent = tr('Обновляю звуковую волну…', 'Updating the waveform…');
      const updated = await api('set_sync_points', pos.clip, next);
      if (!updated) throw new Error();
      c.syncPoints = next;
      c.waveSync = updated.key;
      WAVES[pos.clip] = decodeWave(updated.wave);
      markDirty();
      dlg.close();
      renderEDL(false);
      Player.refreshSync();
    } catch {
      status.textContent = tr('Не удалось сохранить точку.', 'Could not save the sync point.');
    } finally { saving = false; }
  }
  const apply = button(tr('Применить', 'Apply'), () => {
    if (scope.value === 'all') { save([{ start: 0, offset }]); return; }
    const start = scope.value === 'active' ? active.start : Math.max(0, +from.toFixed(4));
    save([...points.filter((p) => p.start !== start), { start, offset }].sort((a, b) => a.start - b.start));
  }, 'btn-primary');
  dlg.addEventListener('cancel', (e) => { if (saving) e.preventDefault(); });
  dlg.addEventListener('close', () => { cancelAnimationFrame(raf); audio.pause(); video.pause(); dlg.remove(); });
  dlg.append(
    h('h2', {}, t('sync_edit')),
    h('div', { class: 'set-desc' }, `${c.name} · ${tc(at)}`),
    video, audio,
    h('div', { class: 'sync-row' }, listen, button(tr('К выбранному кадру', 'Back to selected frame'), () => { video.currentTime = at; })),
    h('label', {}, tr('Звук камеры', 'Camera audio'), camera),
    h('label', {}, tr('Микрофон · перетащи волну', 'Microphone · drag the waveform'), mic),
    h('div', { class: 'sync-row' }, h('label', {}, tr('Смещение, с ', 'Offset, s '), value),
      button('← 1', () => setOffset(offset + step)), button('1 →', () => setOffset(offset - step))),
    h('div', { class: 'sync-row' }, button(tr('Сравнить волны', 'Compare waveforms'), sample), suggestion),
    status,
    h('div', { class: 'sync-row' }, scope, apply,
      active && button(tr('Удалить эту точку', 'Remove this point'), () => save(points.filter((p) => p !== active))),
      button(tr('Закрыть', 'Close'), () => { if (!saving) dlg.close(); })));
  document.body.append(dlg);
  dlg.showModal();
  setOffset(offset);
  loop();
  sample();
});

/* ---------- просмотр дублей прямо в плеере: монтаж стоит на месте, Esc — назад ---------- */
const SourceMon = (() => {
  const box = $('#srcMon'), v = $('#smVideo'), a = $('#smAudio');
  let list = [], k = 0, open = false, raf = 0, startAt = 0, endAt = 0, wasPlaying = false;
  const cur = () => list[k];
  const clipOf = () => S.analysis.clips[cur().clip];
  const sepA = () => (clipOf().sepAudio || clipOf().syncPoints?.length) && !MOCKED;
  const audioTime = (c, time) => time + (c.syncPoints?.length ? 0 : c.aOff || 0);
  const text = (p) => p.words.map((w) => w[0]).join(' ');
  function takesOf(p) {   // все дубли этой фразы, по порядку
    if (!(p.takes > 1)) return [p];
    return S.analysis.phrases.filter((x) => x.group === p.group).sort((x, y) => x.take - y.take);
  }
  function render() {
    const p = cur(), c = clipOf(), st = phraseStatus(p);
    $('#smTitle').textContent = list.length > 1 ? t('sm_title_n', k + 1, list.length) : t('sm_title');
    $('#smMeta').textContent = `${t('status_' + st)}${reasonText(p) ? ' · ' + reasonText(p) : ''} · ${c.name} ${tc(p.start)}`;
    $('#smText').textContent = text(p);
    const chips = $('#smTakes');
    chips.innerHTML = '';
    if (list.length > 1) list.forEach((x, i) => {
      const s2 = phraseStatus(x);
      const b = h('button', { class: `sm-chip ${s2}${i === k ? ' on' : ''}`, title: text(x) }, String(i + 1), s2 === 'main' ? h('span', { html: ICON.check }) : null);
      b.addEventListener('click', (e) => { e.stopPropagation(); go(i); });
      chips.append(b);
    });
    const inEdit = st === 'main';
    const mains = list.filter((x) => x !== p && phraseStatus(x) === 'main');
    $('#smInsert').hidden = inEdit;
    $('#smInsert').textContent = mains.length ? t('sm_replace') : t('sm_insert');
    $('#smInEdit').hidden = !inEdit;
    box.classList.toggle('audio-only', !!c.audioOnly);
  }
  function load(play, from) {
    const p = cur(), c = clipOf();
    startAt = Math.max(0, (from != null ? from : p.start) - 0.25);
    endAt = Math.min(c.duration, p.end + 0.3);
    const key = String(p.clip);
    if (v.dataset.clip !== key) {
      v.dataset.clip = key;
      v.src = MOCKED ? '' : `/media/${p.clip}`;
    }
    if (sepA()) {
      const path = c.syncPoints?.length ? alignedAudioUrl(p.clip, c) : `/audio/${p.clip}`;
      if (a.getAttribute('src') !== path) a.src = path;
    } else a.removeAttribute('src');
    v.muted = sepA();
    const vol = muted() ? 0 : Math.min(1, S.settings.volume ?? 1);
    v.volume = a.volume = vol;
    const run = () => {
      v.currentTime = startAt;
      if (sepA()) a.currentTime = Math.max(0, audioTime(c, startAt));
      if (play) { v.play().catch(() => {}); if (sepA()) a.play().catch(() => {}); }
    };
    if (v.readyState >= 1 || MOCKED) run(); else v.addEventListener('loadedmetadata', run, { once: true });
    render();
  }
  const muted = () => { try { return !!volMuted; } catch (e) { return false; } };
  function go(i) { if (i >= 0 && i < list.length) { k = i; load(true); } }
  function loop() {
    raf = requestAnimationFrame(loop);
    if (!open) return;
    const c = clipOf(), dur = Math.max(0.01, endAt - startAt);
    $('#smFill').style.width = `${Math.min(1, Math.max(0, (v.currentTime - startAt) / dur)) * 100}%`;
    $('#smPlay').innerHTML = v.paused ? ICON.play : ICON.pause;
    if (sepA() && !v.paused) {
      const want = audioTime(c, v.currentTime);
      if (want < 0 || want >= a.duration) a.pause();
      else if (!a.seeking) {
        if (Math.abs(a.currentTime - want) > 0.12) a.currentTime = want;
        if (a.paused) a.play().catch(() => {});
      }
    }
    if (!v.paused && v.currentTime >= endAt) { v.pause(); a.pause(); }
  }
  function close() {
    if (!open) return;
    open = false; box.classList.remove('on'); v.pause(); a.pause(); cancelAnimationFrame(raf);
    setTimeout(() => { if (!open) box.hidden = true; }, 160);
    if (wasPlaying) Player.forcePlay();
  }
  function toggle() {
    if (v.paused) { if (v.currentTime >= endAt - 0.02) load(true); else { v.play().catch(() => {}); if (sepA()) a.play().catch(() => {}); } }
    else { v.pause(); a.pause(); }
  }
  /** В монтаж: если у фразы другой дубль уже стоит в монтаже — этот его заменяет. */
  function insert() {
    const p = cur();
    if (!p || phraseStatus(p) === 'main') return;
    const mains = list.filter((x) => x !== p && phraseStatus(x) === 'main');
    Edit.push(curState());
    if (mains.length) setStatus(mains, 'alt', true);
    setStatus([p], 'main', true);
    renderEditState();
    toast(mains.length ? t('sm_replaced') : t('sm_inserted'), { action: { label: t('k_undo'), fn: undo }, ms: 3000 });
    setTimeout(render, 60);
  }
  box.addEventListener('click', (e) => e.stopPropagation());
  $('#smClose').addEventListener('click', close);
  $('#smPlay').addEventListener('click', toggle);
  $('#smScreen').addEventListener('click', toggle);
  $('#smInsert').addEventListener('click', insert);
  $('#smBar').addEventListener('pointerdown', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    v.currentTime = startAt + f * (endAt - startAt);
    if (sepA()) a.currentTime = Math.max(0, audioTime(clipOf(), v.currentTime));
  });
  return {
    open(ps, wordIndex) {
      if (!ps.length) return;
      if (!open) wasPlaying = Player.debug().playing;
      Player.pause();
      let from = null;
      if (ps.length === 1) {
        list = takesOf(ps[0]); k = Math.max(0, list.indexOf(ps[0]));
        if (wordIndex != null) from = (ps[0].words[wordIndex - ps[0].w0] || [])[2];
      } else { list = ps; k = 0; }
      open = true; box.hidden = false;
      requestAnimationFrame(() => box.classList.add('on'));
      load(true, from);
      cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    },
    close, insert, toggle, isOpen: () => open,
    next(d) { go(k + d); },
    pick(i) { go(i); },
  };
})();


/* ---------- зумы: Transform для выделенных клипов и автозум «через клип» ---------- */
function zoomBtn() {
  const b = h('button', { class: 'tool', id: 'zoomPanelBtn', title: t('zp_title') + ` (${Keys.label('zoom_panel')})`, html: ZOOM_ICON });
  b.addEventListener('click', (e) => { e.stopPropagation(); ZoomPanel.toggle(); });
  return b;
}
const ZoomPanel = (() => {
  const box = $('#zoomPanel');
  let open = false;
  const targets = () => {
    let ks = [...S.sel].sort((a, b) => a - b);
    if (!ks.length) { const a = Edit.at(S.edl, Player.time()); if (a.k >= 0) ks = [a.k]; }
    return ks;
  };
  /* Значение, которое тянется мышью, как синие числа в Premiere: курсор прячется, движение бесконечное,
     шаг ровный (Shift — крупнее, Ctrl — точнее), число всегда с одним знаком после запятой — не прыгает. */
  function scrubNum(val, o, onChange, onEnd) {
    const fmt = (v) => (o.dec ? v.toFixed(o.dec) : String(Math.round(v)));
    const el = h('input', { class: 'zp-num', value: fmt(val), spellcheck: 'false' });
    let drag = null, raf = 0;
    const clamp = (v) => Math.min(o.max, Math.max(o.min, v));
    el.addEventListener('pointerdown', (e) => {
      if (document.activeElement === el || e.button !== 0) return;
      e.preventDefault();
      drag = { v0: +el.value || 0, acc: 0, moved: false, x: e.clientX };
      el.setPointerCapture(e.pointerId);
      try { el.requestPointerLock(); } catch (_) { /* без захвата — обычное перетаскивание */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = document.pointerLockElement === el ? e.movementX : e.clientX - drag.x;
      if (document.pointerLockElement !== el) drag.x = e.clientX;
      drag.acc += dx * (e.shiftKey ? 10 : e.ctrlKey ? 0.1 : 1);
      if (Math.abs(drag.acc) > 1) drag.moved = true;
      if (!drag.moved) return;
      const q = o.dec ? Math.pow(10, o.dec) : 1;
      const v = clamp(Math.round((drag.v0 + drag.acc * o.step) * q) / q);
      el.value = fmt(v);
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; onChange(+el.value); });
    });
    const finish = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (document.pointerLockElement === el) document.exitPointerLock();
      if (moved) { cancelAnimationFrame(raf); raf = 0; onChange(+el.value); onEnd(+el.value); } else { el.focus(); el.select(); }
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('lostpointercapture', finish);
    el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') el.blur(); if (e.key === 'Escape') { el.value = fmt(val); el.blur(); } });
    el.addEventListener('change', () => { const v = clamp(+String(el.value).replace(',', '.') || 0); el.value = fmt(v); onChange(v); onEnd(v); });
    return h('span', { class: 'zp-numwrap' }, el, o.unit ? h('span', { class: 'zp-unit' }, o.unit) : null);
  }
  const SCALE = { step: 0.5, dec: 1, min: 10, max: 400, unit: '%' };
  const POS = { step: 1, dec: 0, min: -4000, max: 4000 };
  const row = (label, ...ctl) => h('div', { class: 'zp-row' }, h('span', { class: 'zp-label' }, label), ...ctl);
  /* Свойства выделенных клипов: пока тянем — меняем на месте и сразу показываем в плеере;
     отпустили — одна запись в истории и полный пересчёт. */
  let dragUndo = false;
  function liveZ(key, v) {
    const ks = targets();
    if (!ks.length) return;
    if (!dragUndo) { Edit.push(curState()); dragUndo = true; S.edl = S.edl.map((p) => ({ ...p })); }
    for (const k of ks) {
      const p = S.edl[k];
      const z = { s: 100, x: 0, y: 0, ...(p.z || {}) };
      z[key] = v;
      if (z.s === 100 && !z.x && !z.y) delete p.z; else p.z = z;
      if (S.items[k]) S.items[k].z = p.z;
    }
    S.manual = true;
    Player.refreshZoom();
    TL.redraw();
  }
  function endZ() { dragUndo = false; markDirty(); renderEDL(false); renderEditState(); }
  /** Автозум через клип: обычный план — крупный — обычный… Короткие куски и склейки внутри фразы план не меняют. */
  function auto() {
    const st = S.settings;
    let ks = [...S.sel].sort((a, b) => a - b);
    if (!ks.length) ks = S.edl.map((_, i) => i);
    const A = +st.zoom_a || 100, B = +st.zoom_b || 115, min = +st.zoom_min || 0;
    const mk = (big) => (big ? { s: B, x: +st.zoom_bx || 0, y: +st.zoom_by || 0 } : (A === 100 ? null : { s: A, x: 0, y: 0 }));
    let big = false, prev = null, n = 0;
    const e = S.edl.map((p) => ({ ...p }));
    for (const k of ks) {
      const p = e[k];
      if (prev) {
        const inside = st.zoom_inside !== false && p.clip === prev.clip && p.in - prev.out >= -0.01 && p.in - prev.out < 1.2;
        const short = p.out - p.in < min;
        if (!inside && !short) { big = !big; if (big) n++; }
      }
      const z = mk(big);
      if (z) p.z = z; else delete p.z;
      prev = p;
    }
    commit(e, true);
    toast(t('zp_done', n), { action: { label: t('k_undo'), fn: undo }, ms: 3000 });
  }
  function clearAll() {
    const ks = S.sel.size ? [...S.sel] : S.edl.map((_, i) => i);
    commit(Edit.setAttr(S.edl, ks, 'z', null), true);
  }
  function saveSet(k, v) { S.settings[k] = v; api('save_settings', { [k]: v }); }
  // примерка плана в плеере: наводишь на строку или тянешь значение — видишь кадр
  const planZ = (which) => {
    const st = S.settings;
    return which === 'b' ? { s: +st.zoom_b || 115, x: +st.zoom_bx || 0, y: +st.zoom_by || 0 } : { s: +st.zoom_a || 100, x: 0, y: 0 };
  };
  let previewing = null;
  function preview(which) {
    previewing = which;
    if (!which) { Player.previewZoom(null); return; }
    const z = planZ(which);
    Player.previewZoom(z, `${t(which === 'b' ? 'zp_b' : 'zp_a')} · ${z.s.toFixed(1)}%`);
  }
  const planRow = (which, label, ...ctl) => {
    const r = row(label, ...ctl);
    r.classList.add('zp-plan');
    r.addEventListener('pointerenter', () => preview(which));
    r.addEventListener('pointerleave', () => { if (!document.pointerLockElement) preview(null); });
    return r;
  };
  function render() {
    box.innerHTML = '';
    const ks = targets();
    const cur = (ks.length && S.edl[ks[0]].z) || { s: 100, x: 0, y: 0 };
    const close = h('button', { class: 'icon-btn', html: ICON.x });
    close.addEventListener('click', () => toggle(false));
    box.append(h('div', { class: 'zp-head' }, h('b', {}, t('zp_title')), close));
    box.append(h('div', { class: 'zp-sec' }, ks.length > 1 ? t('zp_sel_n', ks.length) : t('zp_sel')));
    box.append(
      row(t('zp_scale'), scrubNum(cur.s, SCALE, (v) => liveZ('s', v), endZ)),
      row(t('zp_pos'), scrubNum(cur.x, POS, (v) => liveZ('x', v), endZ), scrubNum(cur.y, POS, (v) => liveZ('y', v), endZ)),
    );
    const reset = h('button', { class: 'btn btn-ghost btn-sm' }, t('zp_reset'));
    reset.addEventListener('click', () => { commit(Edit.setAttr(S.edl, targets(), 'z', null), true); render(); });
    box.append(h('div', { class: 'zp-actions' }, reset));
    const st = S.settings;
    const live = (k, which) => (v) => { S.settings[k] = v; if (previewing === which || document.pointerLockElement) preview(which); };
    const done = (k) => (v) => saveSet(k, v);
    box.append(h('div', { class: 'zp-sec' }, t('zp_auto')), h('div', { class: 'zp-hint' }, t('zp_auto_d')));
    box.append(
      planRow('a', t('zp_a'), scrubNum(st.zoom_a ?? 100, SCALE, live('zoom_a', 'a'), done('zoom_a'))),
      planRow('b', t('zp_b'), scrubNum(st.zoom_b ?? 115, SCALE, live('zoom_b', 'b'), done('zoom_b'))),
      planRow('b', t('zp_bpos'), scrubNum(st.zoom_bx ?? 0, POS, live('zoom_bx', 'b'), done('zoom_bx')), scrubNum(st.zoom_by ?? 0, POS, live('zoom_by', 'b'), done('zoom_by'))),
      row(t('zp_min'), scrubNum(st.zoom_min ?? 1, { step: 0.05, dec: 2, min: 0, max: 10, unit: t('u_s') }, (v) => { S.settings.zoom_min = v; }, done('zoom_min'))),
    );
    box.append(h('div', { class: 'zp-hint' }, t('zp_preview_hint')));
    const sw = h('button', { class: 'switch' + (st.zoom_inside !== false ? ' on' : '') });
    sw.addEventListener('click', () => { saveSet('zoom_inside', !(st.zoom_inside !== false)); render(); });
    box.append(h('div', { class: 'zp-row' }, h('span', { class: 'zp-label', title: t('zp_inside_d') }, t('zp_inside')), sw));
    const go = h('button', { class: 'btn btn-primary btn-sm' }, S.sel.size ? t('zp_apply_sel', S.sel.size) : t('zp_apply_all'));
    go.addEventListener('click', () => { auto(); render(); });
    const clr = h('button', { class: 'btn btn-ghost btn-sm' }, t('zp_clear'));
    clr.addEventListener('click', () => { clearAll(); render(); });
    box.append(h('div', { class: 'zp-actions' }, clr, go));
  }
  // панель встаёт поверх правой колонки — видео остаётся открытым, примерку плана видно целиком
  function place() {
    const side = document.querySelector('.side'), pl = $('#player');
    const sr = side ? side.getBoundingClientRect() : null, pr = pl.getBoundingClientRect();
    if (sr && sr.width > 200) {
      box.style.left = (sr.left + 6) + 'px';
      box.style.top = Math.max(8, Math.min(sr.top + 6, innerHeight - box.offsetHeight - 8)) + 'px';
      box.style.width = Math.min(320, sr.width - 12) + 'px';
    } else {   // узкое окно: под плеером справа
      box.style.left = Math.max(8, pr.right - box.offsetWidth) + 'px';
      box.style.top = Math.max(8, Math.min(pr.bottom + 8, innerHeight - box.offsetHeight - 8)) + 'px';
    }
  }
  function toggle(on = !open) {
    open = on;
    box.hidden = !on;
    if (!on) preview(null);
    const b = $('#zoomPanelBtn');
    if (b) b.classList.toggle('on', on);
    if (on) { render(); place(); }
  }
  box.addEventListener('mousedown', (e) => e.stopPropagation());
  return { toggle, refresh: () => { if (open && !dragUndo) { render(); place(); } }, isOpen: () => open };
})();
window.ZoomPanel = ZoomPanel;

/* ---------- горячие клавиши: набор и свои ---------- */
function renderHotkeys() {
  const box = $('#hotkeys');
  if (!box) return;
  const preset = S.settings.hotkey_preset || 'premiere';
  segControl($('#hkPreset'), [['premiere', 'Premiere Pro'], ['resolve', 'DaVinci Resolve'], ['custom', t('hk_custom')]], preset, (p) => {
    S.settings.hotkey_preset = p;
    if (p === 'custom' && !S.settings.hotkeys) S.settings.hotkeys = Keys.map();
    Keys.use(p, S.settings.hotkeys);
    api('save_settings', { hotkey_preset: p, hotkeys: S.settings.hotkeys || null });
    renderHotkeys(); renderTools();
  });
  box.innerHTML = '';
  for (const [act, lab] of Keys.ACTIONS) {
    const keys = Keys.keysOf(act);
    const cell = h('div', { class: 'hk-keys' });
    for (const c of keys) {
      const kb = h('span', { class: 'kbd' }, Keys.pretty(c));
      if (preset === 'custom') {
        const x = h('button', { class: 'kbd-x', html: ICON.x, title: t('hk_remove') });
        x.addEventListener('click', () => { S.settings.hotkeys[act] = keys.filter((z) => z !== c); saveCustom(); });
        kb.append(x);
      }
      cell.append(kb);
    }
    const add = h('button', { class: 'btn btn-ghost btn-sm hk-add' }, preset === 'custom' ? t('hk_add') : t('hk_change'));
    add.addEventListener('click', () => captureKey(act, add));
    cell.append(add);
    box.append(h('div', { class: 'hk-row' }, h('span', { class: 'hk-label' }, t(lab)), cell));
  }
}
function saveCustom() {
  Keys.use('custom', S.settings.hotkeys);
  api('save_settings', { hotkey_preset: 'custom', hotkeys: S.settings.hotkeys });
  renderHotkeys(); renderTools();
}
function captureKey(act, btn) {
  btn.textContent = t('hk_press');
  btn.classList.add('capturing');
  capturingKey = act;
  const onKey = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') { finish(); renderHotkeys(); return; }
    const c = Keys.combo(e);
    if (!c) return;
    // переход на «свои»: берём текущий набор за основу
    if ((S.settings.hotkey_preset || 'premiere') !== 'custom') { S.settings.hotkeys = Keys.map(); S.settings.hotkey_preset = 'custom'; }
    const hk = S.settings.hotkeys;
    for (const a of Object.keys(hk)) hk[a] = (hk[a] || []).filter((z) => z !== c);   // одна клавиша — одно действие
    hk[act] = [...(hk[act] || []), c];
    finish();
    saveCustom();
  };
  const finish = () => { capturingKey = null; document.removeEventListener('keydown', onKey, true); };
  document.addEventListener('keydown', onKey, true);
}
$('#hkReset').addEventListener('click', () => {
  S.settings.hotkey_preset = 'premiere'; S.settings.hotkeys = null;
  Keys.use('premiere'); api('save_settings', { hotkey_preset: 'premiere', hotkeys: null });
  renderHotkeys(); renderTools();
});


/* ---------- проекты: Ctrl+S — сохранить нарезку, потом открыть и продолжить ---------- */
S.dirty = false; S.projectName = null;
const markDirty = () => { if (S.analysis) { S.dirty = true; renderProjTitle(); } };
function renderProjTitle() {
  const b = $('#saveProjBtn');
  if (!b) return;
  b.classList.toggle('dirty', !!S.dirty);
  b.title = (S.projectName || t('proj_unsaved')) + (S.dirty ? ' •' : '');
}
const uiState = () => ({ edl: S.edl, autoEdl: S.autoEdl, manual: S.manual, overrides: S.overrides, wordOverrides: S.wordOverrides,
  marks: S.marks, time: Player.time(), view: TL.view() });
async function saveProject(saveAs) {
  if (!S.analysis) return false;
  const r = await api('save_project', uiState(), null, !!saveAs);
  if (!r) return false;
  S.dirty = false; S.projectName = r.name; renderProjTitle();
  toast(t('proj_saved', r.name), { ms: 1800 });
  loadRecent();
  return true;
}
function openProject(path) {
  return beforeLeavingEdit(() => loadProject(path));
}
async function loadProject(path) {
  const r = await api('open_project', path || null);
  if (!r) return;
  if (r.error) { toast(r.error, { error: true, ms: 8000 }); return; }
  S.settings = r.settings;
  await App.done({ restore: r.ui });
  S.projectName = r.name; S.dirty = false; renderProjTitle();
  const files = await api('init');
  S.files = (files && files.files) || S.files;
  renderFiles();
}
function restoreUi(ui) {
  if (!ui) return;
  S.overrides = ui.overrides || {}; S.wordOverrides = ui.wordOverrides || {}; S.marks = ui.marks || {};
  if (ui.manual && Array.isArray(ui.edl)) { S.manual = true; S.edl = ui.edl; S.autoEdl = ui.autoEdl || edlFromPlan(S.plan); }
  renderResult(true);
  if (ui.view) TL.setView(ui.view.v0, ui.view.vd);
  if (ui.time != null) Player.seek(Math.min(ui.time, Math.max(0, S.dur - 0.05)), false);
}
async function loadRecent() {
  const list = await api('recent_projects');
  const box = $('#recentList');
  if (!box) return;
  box.innerHTML = '';
  $('#projects').classList.toggle('empty', !(list && list.length));
  for (const p of list || []) {
    const row = h('div', { class: 'proj-row', title: p.path }, h('span', { class: 'em' }, '🥚'), h('span', { class: 'proj-name' }, p.name.replace(/\.yaitserez$/i, '')));
    row.addEventListener('click', () => openProject(p.path));
    box.append(row);
  }
}
$('#saveProjBtn').addEventListener('click', () => saveProject(false));
$('#openProjBtn').addEventListener('click', () => openProject());
// закрытие с несохранённой нарезкой — спрашиваем
let leaveEditAction = null;
function beforeLeavingEdit(action) {
  if (!S.dirty || !S.analysis) return action();
  leaveEditAction = action;
  $('#closeAsk').hidden = false;
}
function dismissLeaveEdit() {
  const action = leaveEditAction;
  leaveEditAction = null;
  $('#closeAsk').hidden = true;
  return action;
}
function askClose() { return beforeLeavingEdit(() => api('win_close')); }
$('#closeCancel').addEventListener('click', dismissLeaveEdit);
$('#closeDiscard').addEventListener('click', () => dismissLeaveEdit()?.());
$('#closeSave').addEventListener('click', async () => {
  const action = dismissLeaveEdit();
  if (await saveProject(false)) await action?.();
});

/* ---------- дозаписанные исходники — в конец монтажа ---------- */
async function appendSources(dropped) {
  const r = await api(dropped ? 'append_dropped' : 'append_sources');
  if (!r) return;
  if (!r.started) { toast(t('append_none'), { ms: 3500 }); return; }
  S.appending = true;
  S.busy = true; S.busyFrac = 0; renderModelState();
  renderSteps(false);
  $('#progressTitle') && ($('#progressTitle').textContent = t('append_title'));
  show('progress');
}

/* ---------- масштаб интерфейса: Ctrl + / Ctrl − / Ctrl 0 / Ctrl + колесо ---------- */
const ZOOMS = [0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6];
function applyZoom(z, announce) {
  z = Math.min(1.6, Math.max(0.7, z));
  S.settings.ui_zoom = z;
  document.documentElement.style.zoom = z;
  if (window.TL) TL.theme();
  if (announce) { toast(t('zoom_is', Math.round(z * 100)), { ms: 1200 }); api('save_settings', { ui_zoom: z }); }
}
function stepZoom(dir) {
  const z = S.settings.ui_zoom || 1;
  let i = ZOOMS.findIndex((x) => Math.abs(x - z) < 0.01);
  if (i < 0) i = ZOOMS.findIndex((x) => x > z) - (dir > 0 ? 1 : 0);
  applyZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + dir))], true);
}
const RUN = {
  play: () => { if (!Player.debug().playing) closeCutCard(); Player.toggle(); }, play_fwd: () => Player.shuttle(1), stop: () => Player.shuttle(0), play_back: () => Player.shuttle(-1),
  frame_back: () => Player.step(-1), frame_fwd: () => Player.step(1), frames_back: () => Player.step(-5), frames_fwd: () => Player.step(5),
  prev_edit: () => goEdit(-1), next_edit: () => goEdit(1), go_start: () => Player.seek(0, false), go_end: () => Player.seek(Math.max(0, S.dur - 0.04), false),
  tool_select: () => setTool('select'), tool_razor: () => setTool('razor'), tool_ripple: () => setTool('ripple'), tool_roll: () => setTool('roll'),
  tool_slip: () => setTool('slip'), tool_hand: () => setTool('hand'), snap: toggleSnap,
  audio_fade: applyAudioFade, linked_selection: toggleLinkedSelection,
  audio_gain: () => openGain(gainTargets()),
  label_1: () => setLabel(1), label_2: () => setLabel(2), label_3: () => setLabel(3), label_4: () => setLabel(4), label_5: () => setLabel(5), label_6: () => setLabel(6), label_clear: () => setLabel(null),
  zoom_panel: () => ZoomPanel.toggle(),
  split: () => { closeCutCard(); splitAtHead(); }, ripple_delete: () => { if (S.sel.size) closeCutCard(); deleteSelected(); }, trim_start: () => trimToHead('start'), trim_end: () => trimToHead('end'),
  mark_in: () => setMark('in'), mark_out: () => setMark('out'), clear_marks: () => { S.marks = {}; TL.redraw(); }, extract: extractMarks,
  undo, redo, select_all: () => { S.sel = new Set(S.items.map((_, i) => i)); S.clipLane = null; S.selCut = null; TL.redraw(); },
  deselect: () => { S.sel = new Set(); S.selCut = null; TL.redraw(); closeMenu(); },
  zoom_in: () => TL.zoomIn(), zoom_out: () => TL.zoomOut(), zoom_fit: () => TL.fit(),
  find: () => { document.querySelector('.side-tab[data-tab="text"]').click(); $('#searchInput').focus(); $('#searchInput').select(); },
  export: () => exportXml(), reanalyze: () => reanalyzeRegion(),
  ui_zoom_in: () => stepZoom(1), ui_zoom_out: () => stepZoom(-1), ui_zoom_reset: () => applyZoom(1, true),
  save_project: () => saveProject(false), save_project_as: () => saveProject(true), open_project: () => openProject(),
};
const ANYWHERE = new Set(['ui_zoom_in', 'ui_zoom_out', 'ui_zoom_reset', 'open_project']);
let capturingKey = null;
document.addEventListener('keydown', (e) => {
  if (capturingKey) return;
  if ($('#syncDialog')?.open || $('#gainDialog')?.open) return;
  if (e.target.closest('input,textarea,[contenteditable]')) return;
  if (SourceMon.isOpen()) {
    if (e.code === 'Escape') { e.preventDefault(); SourceMon.close(); }
    else if (e.code === 'Space') { e.preventDefault(); SourceMon.toggle(); }
    else if (e.code === 'Enter') { e.preventDefault(); SourceMon.insert(); }
    else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { e.preventDefault(); SourceMon.next(1); }
    else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { e.preventDefault(); SourceMon.next(-1); }
    else if (/^Digit[1-9]$/.test(e.code)) { e.preventDefault(); SourceMon.pick(+e.code.slice(5) - 1); }
    else if (e.code === 'Backspace') { e.preventDefault(); SourceMon.close(); }
    return;
  }
  const a = Keys.action(e);
  if (!a || !RUN[a]) return;
  if (!ANYWHERE.has(a) && (S.view !== 'result' || !S.analysis)) return;
  e.preventDefault();
  RUN[a]();
});
window.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  stepZoom(e.deltaY < 0 ? 1 : -1);
}, { passive: false });

/* ---------- события от Python ---------- */
const App = {
  dropStart() { $('#dragOverlay').classList.remove('on'); dragDepth = 0; },
  filesAdded(res) { addResult(res); },
  progress({ stage, fraction, message }) {
    const i = STEPS.indexOf(stage);
    if (i < 0) return;
    STEPS.forEach((id, k) => {
      if (k < i && stepState[id] && stepState[id].cls !== 'done') {
        stepState[id].cls = 'done';
        const el = $('#step-' + id); if (el) el.className = 'step done';
      }
    });
    const st = stepState[stage] = { cls: fraction >= 1 ? 'done' : 'active', frac: fraction, msg: message };
    const el = $('#step-' + stage);
    if (el) {
      el.className = 'step ' + st.cls;
      el.querySelector('.bar > i').style.width = Math.round(fraction * 100) + '%';
      el.querySelector('.step-msg').textContent = message;
    }
    $('#progressMsg').textContent = message;
    const w = { sync: [0, 0.15], speech: [0.15, 0.95], takes: [0.95, 1] }[stage];
    S.busyFrac = w[0] + (w[1] - w[0]) * fraction;
    renderModelState();
  },
  modelState({ state, error }) { S.modelState = state; S.modelError = error; renderModelState(); },
  async done(payload) {
    const data = payload && payload.analysis ? payload : await (await fetch('/api/result?' + Date.now())).json();
    const restore = payload && payload.restore;
    S.projectName = null; S.dirty = false; renderProjTitle();
    STEPS.forEach((id) => { stepState[id] = { cls: 'done', frac: 1, msg: '' }; const el = $('#step-' + id); if (el) el.className = 'step done'; });
    Player.reset();
    S.analysis = data.analysis;
    S.plan = data.plan;
    indexPhrases();
    S.overrides = {};
    S.wordOverrides = {};
    S.trims = {};
    S.manual = false; S.edl = []; S.sel = new Set(); S.marks = {};
    $('#player').classList.toggle('audio-only', S.analysis.clips.length > 0 && S.analysis.clips.every((c) => c.audioOnly));
    Edit.clearHistory();
    WAVES = (data.wave || []).map(decodeWave);
    WAVE_FPS = data.waveFps || 25;
    loadStreamWaves(true);
    Edit.setSourceDurations((c) => (S.analysis.clips[c] ? S.analysis.clips[c].duration : Infinity));
    closeCutCard();
    S.filter = 'all';
    $('#searchInput').value = '';
    S.ready = S.analysis.clips.map((c) => !!c.ready);
    S.busy = false; renderModelState();
    indexPhrases();
    const showEdit = () => {
      show('result');
      renderSettings($('#liveSettings'), SETTINGS_LIVE, onLiveSetting);
      if (restore) restoreUi(restore);
      else renderResult(true);
    };
    if (restore) showEdit();
    else setTimeout(showEdit, 300);
  },
  // дозаписанные исходники разобраны: добавляем в конец, ручная работа остаётся
  async appended({ added }) {
    const data = await (await fetch('/api/result?' + Date.now())).json();
    S.appending = false; S.busy = false; renderModelState();
    Edit.push(curState());
    S.analysis = data.analysis;
    S.plan = data.plan;
    indexPhrases();
    WAVES = (data.wave || []).map(decodeWave);
    loadStreamWaves(true);
    S.ready = S.analysis.clips.map((c, i) => S.ready[i] || !!c.ready);
    const fresh = edlFromPlan(S.plan);
    if (S.manual && S.autoEdl) { S.edl = Edit.rebase(S.autoEdl, S.edl, fresh); S.autoEdl = fresh; }
    show('result');
    renderResult(true);
    markDirty();
    toast(t('append_done', added), { action: { label: t('k_undo'), fn: undo }, ms: 6000 });
  },
  appendFailed({ message }) {
    S.appending = false; S.busy = false; renderModelState();
    show('result');
    toast(message, { error: true, ms: 8000 });
  },
  learnProgress(d) { LEARN.prog = d; LEARN.busy = true; renderLearn(); },
  learnDone(d) {
    LEARN.busy = false; LEARN.prog = null;
    if (d.report) { LEARN.report = d.report; if (d.settings) S.settings = d.settings; toast(t('learn_done')); }
    else if (d.error) toast(d.error, { error: true, ms: 8000 });
    else if (d.cancelled) toast(t('cancelled'));
    renderLearn();
  },
  llmProgress(d) { llmProg = d; renderLlm(); },
  reanalyzeProgress(d) { S.busyFrac = d.fraction || 0; renderModelState(); },
  styleProgress(d) { STYLE.prog = d; STYLE.busy = true; renderStyle(); },
  styleDone(d) {
    STYLE.busy = false; STYLE.prog = null;
    if (d.report) { settingsChanged(d.settings); toast(t('style_done', d.report.pause)); }
    else if (d.error) toast(d.error, { error: true, ms: 8000 });
    else if (d.cancelled) toast(t('cancelled'));
    renderStyle();
  },
  updateProgress(d) { UPD.prog = d; renderUpdate(); },
  updateFailed({ message }) { UPD.prog = null; renderUpdate(); toast(message, { error: true, ms: 9000 }); },
  llmDone({ error, status }) {
    llmProg = null; LLM = status; renderLlm();
    if (error) toast(error, { error: true, ms: 7000 }); else toast(t('llm_ready'));
  },
  proxyReady({ clip, error, light }) {
    if (!S.analysis) return;
    if (error) toast(t('proxy_fail') + error, { error: true, ms: 8000 });
    else if (light === 'half') {
      S.analysis.clips[clip].halfReady = true;
      if (S.settings.preview_quality === 'half' && Player.currentClip() === clip && !Player.debug().playing) Player.reloadCurrent();
    } else if (light) {
      S.analysis.clips[clip].lightReady = true;
      if (S.settings.preview_quality === 'light' && Player.currentClip() === clip && !Player.debug().playing) Player.reloadCurrent();
    } else { S.ready[clip] = true; S.analysis.clips[clip].lightReady = S.analysis.clips[clip].lightReady || !S.analysis.clips[clip].direct; Player.proxyReady(clip); }
    renderProxyNote();
  },
  cancelled() { S.busy = false; renderModelState(); show('files'); toast(t('cancelled')); },
  failed({ message }) { S.busy = false; renderModelState(); show('files'); toast(message, { error: true, ms: 9000 }); },
};
window.App = App;

function onMainSetting() { api('save_settings', S.settings); }
let liveUndoArmed = true;
function onLiveSetting(key, dragging) {
  markDirty();
  // одна запись в истории на одно движение ползунка; ручной монтаж не сбрасывается
  if (liveUndoArmed) { Edit.push(curState()); renderEditState(); }
  liveUndoArmed = !dragging;
  replan(dragging ? 40 : 0);
}
/* Фокус таймлайна: тот же момент исходника остаётся на том же месте экрана при любых пересчётах. */
function viewAnchor() {
  if (!S.edl || !S.edl.length) return null;
  const v = TL.view(), g = v.v0 + v.vd / 2, a = Edit.at(S.edl, g);
  if (a.k < 0) return null;
  return { clip: S.edl[a.k].clip, src: a.src, g, v };
}
function restoreAnchor(an) {
  if (!an) return;
  let best = null;
  for (const it of S.items) {
    if (it.clip !== an.clip) continue;
    if (an.src >= it.in - 0.01 && an.src <= it.out) { best = it.t + (an.src - it.in); break; }
    if (it.in > an.src && (best == null)) best = it.t;
  }
  if (best != null) TL.setView(an.v.v0 + (best - an.g), an.v.vd);
}
/* ---------- нейросеть для разбора дублей: 9B точнее, 4B меньше места ---------- */
let LLM = null, llmProg = null;
const gb = (b) => (b / 1e9).toFixed(1).replace('.', LANG === 'ru' ? ',' : '.') + (LANG === 'ru' ? ' ГБ' : ' GB');
async function loadLlm() { LLM = await api('llm_status'); renderLlm(); }
function renderLlm() {
  const box = $('#llmBox');
  if (!box || !LLM) return;
  box.innerHTML = '';
  for (const k of ['9b', '4b']) {
    const on = LLM.choice === k, has = LLM['has_' + k];
    const pick = h('button', { class: 'radio' + (on ? ' on' : '') });
    const row = h('div', { class: 'set-row llm-row' + (on ? ' on' : '') }, pick,
      h('div', { class: 'set-text' }, h('div', { class: 'set-label' }, t('llm_' + k)), h('div', { class: 'set-desc' }, t('llm_' + k + '_d', gb(LLM['size_' + k])))));
    if (has) row.append(h('span', { class: 'tag green' }, t('llm_have')));
    else if (llmProg && llmProg.choice === k) {
      const bar = h('div', { class: 'llm-bar' }, h('div', { class: 'llm-fill', style: `width:${Math.round(llmProg.fraction * 100)}%` }));
      const stop = h('button', { class: 'btn btn-ghost btn-sm' }, t('llm_stop'));
      stop.addEventListener('click', () => api('cancel_llm_download'));
      row.append(h('div', { class: 'llm-prog' }, bar, h('span', { class: 'hint' }, `${gb(llmProg.got)} / ${gb(llmProg.total || LLM['size_' + k])}`)), stop);
    } else {
      const dl = h('button', { class: 'btn btn-secondary btn-sm', disabled: !!llmProg }, t('llm_download', gb(LLM['size_' + k])));
      dl.addEventListener('click', async () => { llmProg = { choice: k, fraction: 0, got: 0, total: LLM['size_' + k] }; renderLlm(); if (!(await api('download_llm', k))) { llmProg = null; renderLlm(); } });
      row.append(dl);
    }
    const choose = async () => { if (!on) { LLM = await api('set_llm', k); renderLlm(); } };
    pick.addEventListener('click', choose);
    row.querySelector('.set-text').addEventListener('click', choose);
    box.append(row);
  }
  const using = LLM.using ? t('llm_using', LLM.using.replace(/\.gguf$/, '')) : t('llm_none');
  box.append(h('div', { class: 'hint llm-note' }, using));
}
/* ---------- учимся на ручном монтаже ---------- */
const LEARN = { projects: [], picked: new Set(), report: null, llm: false, useLlm: true, busy: false, prog: null };
async function loadLearn() {
  const d = await api('learn_info');
  if (!d) return;
  LEARN.projects = d.projects; LEARN.report = d.report; LEARN.llm = d.llm; LEARN.busy = d.busy;
  LEARN.picked = new Set(d.projects.map((p) => p.path));
  renderLearn();
}
const pct = (x) => (x * 100).toFixed(1).replace('.', LANG === 'ru' ? ',' : '.') + '%';
function renderLearn() {
  const box = $('#learnBox');
  if (!box) return;
  box.innerHTML = '';
  box.append(h('p', { class: 'set-desc learn-intro' }, t('learn_d')));
  const list = h('div', { class: 'learn-list' });
  if (!LEARN.projects.length) list.append(h('div', { class: 'hint' }, t('learn_none')));
  for (const p of LEARN.projects) {
    const on = LEARN.picked.has(p.path);
    const sw = h('button', { class: 'switch' + (on ? ' on' : '') });
    const row = h('div', { class: 'set-row click' + (LEARN.busy ? ' disabled' : '') }, sw,
      h('div', { class: 'set-text' }, h('div', { class: 'set-label' }, p.name.replace(/\.yaitserez$/i, '')), h('div', { class: 'set-desc learn-path' }, p.path)));
    row.addEventListener('click', () => { if (on) LEARN.picked.delete(p.path); else LEARN.picked.add(p.path); renderLearn(); });
    list.append(row);
  }
  box.append(list);
  const add = h('button', { class: 'btn btn-ghost btn-sm', disabled: LEARN.busy }, t('learn_add'));
  add.addEventListener('click', async () => {
    const more = await api('learn_add');
    for (const p of more || []) { if (!LEARN.projects.some((x) => x.path === p.path)) LEARN.projects.push(p); LEARN.picked.add(p.path); }
    renderLearn();
  });
  const opts = h('div', { class: 'learn-actions' }, add);
  if (LEARN.llm) {
    const sw = h('button', { class: 'switch' + (LEARN.useLlm ? ' on' : '') });
    const lab = h('div', { class: 'learn-opt' + (LEARN.busy ? ' disabled' : '') }, sw, h('span', {}, t('learn_llm')));
    lab.addEventListener('click', () => { if (!LEARN.busy) { LEARN.useLlm = !LEARN.useLlm; renderLearn(); } });
    opts.append(lab);
  }
  box.append(opts);
  if (LEARN.busy) {
    const p = LEARN.prog || { fraction: 0, message: t('learn_start') };
    const stop = h('button', { class: 'btn btn-ghost btn-sm' }, t('llm_stop'));
    stop.addEventListener('click', () => api('learn_cancel'));
    box.append(h('div', { class: 'learn-prog' },
      h('div', { class: 'llm-bar learn-bar' }, h('div', { class: 'llm-fill', style: `width:${Math.round((p.fraction || 0) * 100)}%` })),
      h('span', { class: 'hint' }, p.message), stop));
  } else {
    const go = h('button', { class: 'btn btn-primary', disabled: !LEARN.picked.size }, t('learn_go'));
    go.addEventListener('click', async () => {
      LEARN.busy = true; LEARN.prog = null; renderLearn();
      if (!(await api('learn_start', [...LEARN.picked], LEARN.llm && LEARN.useLlm))) { LEARN.busy = false; renderLearn(); toast(t('learn_busy'), { error: true }); }
    });
    box.append(h('div', { class: 'learn-go' }, go, h('span', { class: 'hint' }, t(LEARN.llm && LEARN.useLlm ? 'learn_time_llm' : 'learn_time'))));
  }
  if (LEARN.report) box.append(learnReport(LEARN.report));
}
function learnReport(r) {
  const el = h('div', { class: 'learn-report' });
  el.append(h('div', { class: 'set-label' }, t('learn_report', r.date)));
  if (r.changed) {
    const ch = Object.keys(r.params).filter((k) => r.params[k] !== r.defaults[k]).map((k) => t('learn_p_' + k, r.params[k]));
    el.append(h('div', { class: 'set-desc' }, t('learn_changed'), h('ul', {}, ch.map((x) => h('li', {}, x)))));
  } else el.append(h('div', { class: 'set-desc' }, t('learn_same')));
  if (r.n_examples) el.append(h('div', { class: 'set-desc' }, t('learn_examples', r.n_examples)));
  for (const p of r.projects) {
    if (p.error) { el.append(h('div', { class: 'learn-proj' }, h('b', {}, p.name), h('span', { class: 'hint' }, ' — ' + p.error))); continue; }
    const b = p.before, a = p.after, up = a.agree - b.agree;
    const card = h('div', { class: 'learn-proj' },
      h('div', { class: 'learn-head' }, h('b', {}, p.name),
        h('span', { class: 'tag ' + (up > 0.0005 ? 'green' : up < -0.0005 ? 'red' : 'gray') }, `${pct(b.agree)} → ${pct(a.agree)}`)),
      h('div', { class: 'set-desc' }, t(p.source === 'premiere' ? 'learn_src_pr' : 'learn_src_ya', p.source_file)),
      h('div', { class: 'set-desc' }, t('learn_nums', b.extra, a.extra, b.lost, a.lost, a.minutes, a.target_minutes)));
    const more = (title, items) => (items && items.length ? h('details', { class: 'learn-more' }, h('summary', {}, title), h('ul', {}, items.map((x) => h('li', {}, x)))) : null);
    card.append(...[more(t('learn_extra'), a.extra_examples), more(t('learn_lost'), a.lost_examples)].filter(Boolean));
    el.append(card);
  }
  const reset = h('button', { class: 'btn btn-ghost btn-sm' }, t('learn_reset'));
  reset.addEventListener('click', async () => { S.settings = await api('learn_reset'); LEARN.report = null; renderLearn(); toast(t('learn_reset_done')); });
  el.append(reset);
  return el;
}
/* ---------- стиль нарезки по образцу: XML или проект Premiere ---------- */
const STYLE = { busy: false, prog: null };
async function pickStyle() {
  const path = await api('style_pick');
  if (!path) return;
  STYLE.busy = true; STYLE.prog = null; renderStyle();
  if (!(await api('style_start', path))) { STYLE.busy = false; renderStyle(); toast(t('learn_busy'), { error: true }); }
}
/** Новые настройки пауз: открытый монтаж пересчитывается сразу (ручная работа остаётся, Ctrl+Z работает). */
function settingsChanged(next) {
  if (S.analysis) { Edit.push(curState()); markDirty(); }
  S.settings = next;
  renderSettings($('#settings'), SETTINGS_MAIN, onMainSetting);
  if (S.analysis) { renderSettings($('#liveSettings'), SETTINGS_LIVE, onLiveSetting); replan(); renderEditState(); }
}
function progRow(p, onStop) {
  const row = h('div', { class: 'learn-prog' },
    h('div', { class: 'llm-bar learn-bar' }, h('div', { class: 'llm-fill', style: `width:${Math.round((p.fraction || 0) * 100)}%` })),
    h('span', { class: 'hint' }, p.message));
  if (onStop) {
    const stop = h('button', { class: 'btn btn-ghost btn-sm' }, t('llm_stop'));
    stop.addEventListener('click', onStop);
    row.append(stop);
  }
  return row;
}
function renderStyle() {
  const box = $('#styleBox');
  if (!box || !S.settings) return;
  box.innerHTML = '';
  box.append(h('p', { class: 'set-desc learn-intro' }, t('style_d')));
  if (STYLE.busy) box.append(progRow(STYLE.prog || { fraction: 0, message: t('learn_start') }, () => api('learn_cancel')));
  else {
    const go = h('button', { class: 'btn btn-primary', disabled: LEARN.busy }, t('style_pick'));
    go.addEventListener('click', pickStyle);
    box.append(h('div', { class: 'learn-go' }, go, h('span', { class: 'hint' }, t('style_time'))));
  }
  const r = S.settings.style_ref;
  if (!r) return;
  const el = h('div', { class: 'learn-report' },
    h('div', { class: 'set-label' }, t('style_report', r.file, r.sequence)),
    h('div', { class: 'set-desc' }, t('style_nums', r.cuts, r.pause, r.pause_lo, r.pause_hi)),
    h('div', { class: 'set-desc' }, t(r.after.cut_breaths ? 'style_br_cut' : 'style_br_keep', pct(r.breath_share))));
  if (r.missing && r.missing.length) el.append(h('div', { class: 'set-desc' }, t('style_missing', r.missing.join(', '))));
  const undoBtn = h('button', { class: 'btn btn-ghost btn-sm' }, t('style_undo'));
  undoBtn.addEventListener('click', async () => { settingsChanged(await api('style_undo')); renderStyle(); toast(t('style_undone')); });
  el.append(undoBtn);
  box.append(el);
}

/* ---------- обновления с GitHub ---------- */
const UPD = { info: null, prog: null };
async function checkUpdate(manual) {
  const r = await api('check_update', !!manual);
  UPD.info = r || null;
  renderUpdate();
  if (r && !manual) toast(t('upd_avail', r.version), { action: { label: t('upd_go'), fn: installUpdate }, ms: 15000 });
  else if (manual && !r) toast(t('upd_none'), { ms: 2500 });
}
async function installUpdate() {
  if (S.busy) { toast(t('upd_busy'), { error: true }); return; }
  if (S.dirty && S.analysis && !(await saveProject(false))) { toast(t('upd_save'), { ms: 4000 }); return; }
  UPD.prog = { fraction: 0, message: t('upd_start') }; renderUpdate();
  if (!(await api('install_update'))) { UPD.prog = null; renderUpdate(); toast(t('upd_busy'), { error: true }); }
}
function renderUpdate() {
  const box = $('#updBox');
  if (!box || !S.settings) return;
  box.innerHTML = '';
  const on = S.settings.auto_update !== false;
  const row = h('div', { class: 'set-row click' }, h('button', { class: 'switch' + (on ? ' on' : '') }),
    h('div', { class: 'set-text' }, h('div', { class: 'set-label' }, t('upd_auto')), h('div', { class: 'set-desc' }, t('upd_auto_d'))));
  row.addEventListener('click', () => { S.settings.auto_update = !on; api('save_settings', { auto_update: !on }); renderUpdate(); });
  box.append(row);
  if (UPD.prog) { box.append(progRow(UPD.prog)); return; }
  const text = h('div', { class: 'set-text' });
  const st = h('div', { class: 'set-row' }, text);
  if (UPD.info) {
    text.append(h('div', { class: 'set-label' }, t('upd_avail', UPD.info.version)), h('div', { class: 'set-desc' }, t('upd_restart')));
    const go = h('button', { class: 'btn btn-primary btn-sm' }, t('upd_go'));
    go.addEventListener('click', installUpdate);
    st.append(go);
  } else {
    text.append(h('div', { class: 'set-label' }, t('upd_current', S.version || '')));
    const chk = h('button', { class: 'btn btn-secondary btn-sm' }, t('upd_check'));
    chk.addEventListener('click', () => checkUpdate(true));
    st.append(chk);
  }
  box.append(st);
}

function renderModelCallout() {
  const c = $('#modelCallout');
  const parts = t(S.model ? 'model_vt' : 'model_dl');
  c.innerHTML = '';
  c.append(h('span', { class: 'emoji' }, '💡'), h('div', {}, parts[0], h('b', {}, parts[1]), parts[2]));
}

/* ---------- старт ---------- */
(async function init() {
  applyStaticText();
  applyTheme((() => { try { return localStorage.getItem('theme') || 'system'; } catch (e) { return 'system'; } })());
  const st = await api('init');
  S.settings = st.settings;
  S.files = st.files || [];
  S.model = st.model;
  S.gigaam = st.gigaam;
  S.version = st.version;
  S.modelState = st.modelState;
  applyTheme(S.settings.theme || 'system');   // источник правды — настройки программы, а не память браузера
  Keys.use(S.settings.hotkey_preset || 'premiere', S.settings.hotkeys);
  applyZoom(S.settings.ui_zoom || 1, false);
  Player.setVolume(S.settings.volume ?? 1);
  setLang(S.settings.ui_lang || LANG, false);
  renderVolume();
  S.view = null; show('files');
  if (S.settings.auto_update !== false) setTimeout(() => checkUpdate(false), 4000);
  if (st.startupProject) await openProject(st.startupProject);
})();
