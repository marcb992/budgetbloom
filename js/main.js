/* ============================================================
   BudgetBloom app core: router, navigation, appearance engine.
   ============================================================ */

import { db, session } from './db.js';
import { seedCatalogs } from './seed.js';
import { $, $$, esc, modal } from './ui.js';

import * as auth from './views/auth.js';
import * as home from './views/home.js';
import * as moneyV from './views/money.js';
import * as calendarV from './views/calendar.js';
import * as docsV from './views/documents.js';
import * as perksV from './views/perks.js';
import * as legalV from './views/legal.js';
import * as connectV from './views/connect.js';
import * as legacyV from './views/legacy.js';
import * as plansV from './views/plans.js';
import * as profileV from './views/profile.js';
import * as founderV from './views/founder.js';
import * as adminV from './views/admin.js';
import * as legalpagesV from './views/legalpages.js';

/* ---------------- Theme Studio data (original, non-infringing) ---------------- */

export const THEMES = {
  'clean-mono':   { name: 'Clean Mono',        ico: '◻️', accent: '#2f6f4f', accent2: '#b8893a', bg: '#f6f7fb', card: '#ffffff', soft: '#e3f0e9' },
  'kawaii-cat':   { name: 'Kawaii Cat Café',   ico: '🐱', accent: '#d95f88', accent2: '#8a6fb8', bg: '#fff5f8', card: '#ffffff', soft: '#fbe3ec' },
  'glam-doll':    { name: 'Glam Doll Studio',  ico: '💄', accent: '#b03a8c', accent2: '#c79a3d', bg: '#fdf4fa', card: '#ffffff', soft: '#f6dff0' },
  'parisian':     { name: 'Parisian Kitten',   ico: '🎀', accent: '#7a5ea8', accent2: '#c98da6', bg: '#f7f5fb', card: '#ffffff', soft: '#e9e3f5' },
  'comic-hero':   { name: 'Comic Hero City',   ico: '⚡', accent: '#1f5fbf', accent2: '#d8412f', bg: '#f2f6fd', card: '#ffffff', soft: '#dce8fa' },
  'blush-paris':  { name: 'Blush Paris',       ico: '🌷', accent: '#c2566f', accent2: '#90a583', bg: '#fcf6f5', card: '#ffffff', soft: '#f7e2e6' },
  'neon-cyber':   { name: 'Neon Cyber',        ico: '🔮', accent: '#0e8f8f', accent2: '#b03ab0', bg: '#f0f7f7', card: '#ffffff', soft: '#d7eeee' },
  'game-day':     { name: 'Game Day',          ico: '🏈', accent: '#226633', accent2: '#b8862b', bg: '#f4f8f4', card: '#ffffff', soft: '#ddeede' },
  'arcade-mode':  { name: 'Arcade Mode',       ico: '🕹️', accent: '#5b3fbf', accent2: '#e0742a', bg: '#f5f3fc', card: '#ffffff', soft: '#e6e0f8' },
  'rainbow':      { name: 'Rainbow Sparkle',   ico: '🌈', accent: '#c2378a', accent2: '#2e7fb8', bg: '#fdf6fb', card: '#ffffff', soft: '#f8e0ef' },
  'midnight-gold':{ name: 'Midnight Gold',     ico: '🌙', accent: '#caa64b', accent2: '#d4b86a', bg: '#0e1016', card: '#171a23', soft: '#262a36', darkOnly: true },
};

export const MODES = {
  light:           { name: 'Light' },
  dark:            { name: 'Standard Dark', bg: '#12151c', card: '#1b1f29', text: '#e8ecf2', soft2: '#9aa5b4', line: '#2c3140' },
  'soft-night':    { name: 'Soft Night', bg: '#1a1c22', card: '#23262e', text: '#dcdfe6', soft2: '#a0a6b2', line: '#333742' },
  'hc-night':      { name: 'High Contrast Night', bg: '#000000', card: '#101010', text: '#ffffff', soft2: '#d0d0d0', line: '#5a5a5a' },
  'midnight-gold': { name: 'Midnight Gold', bg: '#0e1016', card: '#171a23', text: '#ece5d3', soft2: '#b3ab95', line: '#2b2f3c', accent: '#caa64b', accent2: '#d8c07a' },
};

export const FONTS = {
  default:   { name: 'Default',          stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  modern:    { name: 'Modern',           stack: '"Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif' },
  classic:   { name: 'Classic',          stack: 'Georgia, "Times New Roman", serif' },
  rounded:   { name: 'Rounded',          stack: '"Trebuchet MS", "Comic Neue", Verdana, sans-serif' },
  bold:      { name: 'Bold',             stack: '"Arial Black", "Segoe UI", system-ui, sans-serif' },
  simple:    { name: 'Simple',           stack: 'Arial, Helvetica, sans-serif' },
  largeprint:{ name: 'Large Print',      stack: 'Verdana, Geneva, sans-serif', scale: 1.18 },
  reading:   { name: 'Reading Friendly', stack: 'Verdana, "Atkinson Hyperlegible", Geneva, sans-serif', scale: 1.06 },
  mono:      { name: 'Monospace / Tech', stack: 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace' },
};

export function applyAppearance() {
  const r = document.documentElement.style;
  const themeKey = db.setting('theme', 'clean-mono');
  let mode = db.setting('mode', 'light');
  const theme = THEMES[themeKey] || THEMES['clean-mono'];
  if (theme.darkOnly) mode = 'midnight-gold';
  const m = MODES[mode] || MODES.light;

  const accent = m.accent || theme.accent;
  const accent2 = m.accent2 || theme.accent2;
  r.setProperty('--accent', accent);
  r.setProperty('--accent-2', accent2);

  if (mode === 'light') {
    r.setProperty('--bg', theme.bg);
    r.setProperty('--bg-card', theme.card);
    r.setProperty('--bg-raised', theme.card);
    r.setProperty('--text', '#1c2430');
    r.setProperty('--text-soft', '#5b6675');
    r.setProperty('--line', '#e3e7ee');
    r.setProperty('--accent-soft', theme.soft);
    r.setProperty('--accent-text', '#ffffff');
  } else {
    r.setProperty('--bg', m.bg);
    r.setProperty('--bg-card', m.card);
    r.setProperty('--bg-raised', m.card);
    r.setProperty('--text', m.text);
    r.setProperty('--text-soft', m.soft2);
    r.setProperty('--line', m.line);
    r.setProperty('--accent-soft', 'rgba(255,255,255,.08)');
    r.setProperty('--accent-text', mode === 'midnight-gold' ? '#15130a' : '#ffffff');
  }
  document.body.dataset.mode = mode;
  document.body.dataset.theme = themeKey;

  const fontKey = db.setting('font', 'default');
  const font = FONTS[fontKey] || FONTS.default;
  r.setProperty('--font-body', font.stack);
  r.setProperty('--font-scale', String((font.scale || 1) * (db.setting('text_size', 1))));

  document.body.classList.toggle('reduce-motion', !!db.setting('reduce_motion', false));
  document.body.classList.toggle('high-contrast', !!db.setting('high_contrast', false));
  document.body.classList.toggle('simple-mode', !!db.setting('simple_mode', false));

  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = mode === 'light' ? accent : (m.bg || '#12151c');
  document.getElementById('topbarLogo').textContent = theme.ico;
}

/* ---------------- navigation ---------------- */

const NAV_PRIMARY = [
  { href: '#/home', ico: '🏠', label: 'Home' },
  { href: '#/money', ico: '💵', label: 'Money' },
  { href: '#/calendar', ico: '📅', label: 'Calendar' },
  { href: '#/docs', ico: '📄', label: 'Docs' },
];

const NAV_MORE = [
  { href: '#/perks', ico: '🎁', label: 'Perks' },
  { href: '#/legal', ico: '⚖️', label: 'Legal' },
  { href: '#/connect', ico: '🤝', label: 'Connect' },
  { href: '#/legacy', ico: '🗝️', label: 'Legacy Vault' },
  { href: '#/plans', ico: '✅', label: 'Plans & Cases' },
  { href: '#/profile', ico: '👤', label: 'Profile & Settings' },
  { href: '#/founder', ico: '💬', label: 'Message the Founder' },
];

function renderNav() {
  const route = location.hash || '#/home';
  const bottom = $('#bottomnav');
  const items = [...NAV_PRIMARY];
  bottom.innerHTML = items.map((n) => `
    <button data-href="${n.href}" class="${route.startsWith(n.href) ? 'active' : ''}">
      <span class="nav-ico" aria-hidden="true">${n.ico}</span><span>${n.label}</span>
    </button>`).join('') + `
    <button data-more class="${NAV_MORE.some((n) => route.startsWith(n.href)) ? 'active' : ''}">
      <span class="nav-ico" aria-hidden="true">☰</span><span>More</span>
    </button>`;
  $$('button[data-href]', bottom).forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.href; }));
  bottom.querySelector('[data-more]').addEventListener('click', openMoreSheet);

  const side = $('#sidenavLinks');
  const all = [...NAV_PRIMARY, ...NAV_MORE];
  if (session.isAdmin()) all.push({ href: '#/admin', ico: '🛡️', label: 'Admin' });
  side.innerHTML = all.map((n) => `
    <a href="${n.href}" class="${route.startsWith(n.href) ? 'active' : ''}">
      <span aria-hidden="true">${n.ico}</span> ${n.label}</a>`).join('');
}

function openMoreSheet() {
  const items = [...NAV_MORE];
  if (session.isAdmin()) items.push({ href: '#/admin', ico: '🛡️', label: 'Admin Dashboard' });
  items.push({ href: '#/legalpages', ico: '📜', label: 'Legal Pages' });
  modal({
    title: 'More',
    body: `<div class="rowlist">${items.map((n) => `
      <a class="rowitem tappable" href="${n.href}" style="text-decoration:none">
        <span style="font-size:1.3rem" aria-hidden="true">${n.ico}</span>
        <div class="grow"><div class="row-title">${esc(n.label)}</div></div>
        <span class="muted">›</span>
      </a>`).join('')}</div>`,
    onMount(body, close) {
      $$('a', body).forEach((a) => a.addEventListener('click', close));
    },
  });
}

/* ---------------- router ---------------- */

const ROUTES = [
  ['#/welcome', auth.welcome, { public: true }],
  ['#/auth', auth.authScreen, { public: true }],
  ['#/onboarding', auth.onboarding],
  ['#/home', home.render],
  ['#/money/bills', moneyV.bills],
  ['#/money/payday', moneyV.paydayPlanner],
  ['#/money/paycheck', moneyV.paycheckCalc],
  ['#/money/subscriptions', moneyV.subscriptions],
  ['#/money/fees', moneyV.fees],
  ['#/money/grocery', moneyV.grocery],
  ['#/money/debts', moneyV.debts],
  ['#/money/leaks', moneyV.leaks],
  ['#/money/report', moneyV.leakReport],
  ['#/money/review', moneyV.weeklyReview],
  ['#/money', moneyV.dashboard],
  ['#/calendar', calendarV.render],
  ['#/docs/upload', docsV.upload],
  ['#/docs/view/', docsV.viewDoc],
  ['#/docs', docsV.dashboard],
  ['#/perks/finder', perksV.finder],
  ['#/perks/wallet', perksV.wallet],
  ['#/perks', perksV.dashboard],
  ['#/legal/workplace', legalV.workplaceFile],
  ['#/legal/finder', legalV.helpFinder],
  ['#/legal/agencies', legalV.agencies],
  ['#/legal', legalV.dashboard],
  ['#/connect/view/', connectV.profile],
  ['#/connect', connectV.directory],
  ['#/legacy', legacyV.render],
  ['#/plans/view/', plansV.planDetail],
  ['#/plans/cases', plansV.cases],
  ['#/plans/modes', plansV.modes],
  ['#/plans', plansV.dashboard],
  ['#/profile/theme', profileV.themeStudio],
  ['#/profile/fonts', profileV.fontSettings],
  ['#/profile/privacy', profileV.privacy],
  ['#/profile/billing', profileV.billing],
  ['#/profile/household', profileV.household],
  ['#/profile/support', profileV.supportProfile],
  ['#/profile/data', profileV.dataControls],
  ['#/profile', profileV.render],
  ['#/founder', founderV.render],
  ['#/admin', adminV.render],
  ['#/legalpages', legalpagesV.render],
];

function route() {
  db.init();
  const hash = location.hash || (session.user() ? '#/home' : '#/welcome');
  const match = ROUTES.find(([prefix]) => hash.startsWith(prefix));
  const [prefix, handler, opts = {}] = match || ['#/home', home.render, {}];

  const user = session.user();
  if (!opts.public && !user) { location.hash = '#/welcome'; return; }
  if (opts.public && user && (hash.startsWith('#/welcome') || hash.startsWith('#/auth'))) {
    location.hash = '#/home'; return;
  }

  const isAppShell = !!user && !opts.public;
  $('#topbar').hidden = !isAppShell;
  $('#bottomnav').hidden = !isAppShell;
  $('#sidenav').hidden = !isAppShell;
  document.body.classList.toggle('has-sidenav', isAppShell);

  if (isAppShell) renderNav();

  const content = $('#content');
  content.innerHTML = '';
  const param = hash.slice(prefix.length).replace(/^\//, '');
  handler(content, param);
  content.scrollTop = 0;
  window.scrollTo(0, 0);

  const back = $('#backBtn');
  const depth = hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).length;
  back.hidden = depth <= 1;
}

/* ---------------- boot ---------------- */

function boot() {
  db.init();
  seedCatalogs();
  applyAppearance();
  $('#backBtn').addEventListener('click', () => history.back());
  $('#moreBtn').addEventListener('click', openMoreSheet);
  window.addEventListener('hashchange', route);
  route();
}

boot();
