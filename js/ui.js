/* ============================================================
   BudgetBloom shared UI helpers: formatting, modals, generic
   form builder, toasts, badges, empty states, disclaimers.
   ============================================================ */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function money(n) {
  const num = Number(n) || 0;
  return num.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export function num(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function fmtDateShort(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function daysUntil(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - t) / 86400000);
}

export function dueLabel(iso) {
  const d = daysUntil(iso);
  if (d === null) return '';
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} overdue`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  return `Due in ${d} days`;
}

/* ---------------- toast ---------------- */

export function toast(msg) {
  const root = $('#toastRoot');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* ---------------- modal ---------------- */

export function modal({ title, body, onMount }) {
  const root = $('#modalRoot');
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head">
        <h3>${esc(title)}</h3>
        <button class="icon-btn modal-x" aria-label="Close">&times;</button>
      </div>
      <div class="modal-body">${body}</div>
    </div>`;
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  wrap.querySelector('.modal-x').addEventListener('click', close);
  root.appendChild(wrap);
  if (onMount) onMount(wrap.querySelector('.modal-body'), close);
  return { close, el: wrap };
}

export function confirmModal(message, onYes, { danger = true, yesLabel = 'Yes, continue' } = {}) {
  modal({
    title: 'Please confirm',
    body: `
      <p>${esc(message)}</p>
      <div class="btn-row">
        <button class="btn ${danger ? 'danger' : ''}" data-yes>${esc(yesLabel)}</button>
        <button class="btn secondary" data-no>Cancel</button>
      </div>`,
    onMount(body, close) {
      body.querySelector('[data-yes]').addEventListener('click', () => { close(); onYes(); });
      body.querySelector('[data-no]').addEventListener('click', close);
    },
  });
}

/* ---------------- generic form builder ----------------
   fields: [{ name, label, type, options?, required?, help?, value?,
              placeholder?, step?, half? }]
   types: text, email, password, number, money, date, select,
          textarea, checkbox, tel, url                            */

export function fieldHTML(f, initial = {}) {
  const val = initial[f.name] ?? f.value ?? '';
  const req = f.required ? 'required' : '';
  const half = f.half ? '' : 'span2';
  const help = f.help ? `<div class="help">${esc(f.help)}</div>` : '';
  const ph = f.placeholder ? `placeholder="${esc(f.placeholder)}"` : '';
  if (f.type === 'checkbox') {
    return `<div class="field-check ${half}">
      <input type="checkbox" id="f_${f.name}" name="${f.name}" ${val ? 'checked' : ''}>
      <label for="f_${f.name}">${esc(f.label)}</label>
    </div>`;
  }
  if (f.type === 'select') {
    const opts = (f.options || []).map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
    }).join('');
    return `<div class="field ${half}"><label for="f_${f.name}">${esc(f.label)}</label>
      <select id="f_${f.name}" name="${f.name}" ${req}>${opts}</select>${help}</div>`;
  }
  if (f.type === 'textarea') {
    return `<div class="field ${half}"><label for="f_${f.name}">${esc(f.label)}</label>
      <textarea id="f_${f.name}" name="${f.name}" ${req} ${ph}>${esc(val)}</textarea>${help}</div>`;
  }
  const type = f.type === 'money' ? 'number' : (f.type || 'text');
  const step = f.type === 'money' ? 'step="0.01" inputmode="decimal" min="0"' : (f.step ? `step="${f.step}"` : '');
  return `<div class="field ${half}"><label for="f_${f.name}">${esc(f.label)}</label>
    <input type="${type}" id="f_${f.name}" name="${f.name}" value="${esc(val)}" ${req} ${step} ${ph}>${help}</div>`;
}

export function readForm(formEl, fields) {
  const out = {};
  for (const f of fields) {
    const el = formEl.querySelector(`[name="${f.name}"]`);
    if (!el) continue;
    if (f.type === 'checkbox') out[f.name] = el.checked;
    else if (f.type === 'number' || f.type === 'money') out[f.name] = el.value === '' ? null : parseFloat(el.value);
    else out[f.name] = el.value.trim();
  }
  return out;
}

export function formModal({ title, fields, initial = {}, submitLabel = 'Save', onSave, footnote = '' }) {
  modal({
    title,
    body: `
      <form class="form-grid" novalidate>
        ${fields.map((f) => fieldHTML(f, initial)).join('')}
        <div class="span2">
          ${footnote ? `<div class="disclaimer">${esc(footnote)}</div>` : ''}
          <div class="btn-row">
            <button type="submit" class="btn">${esc(submitLabel)}</button>
            <button type="button" class="btn secondary" data-cancel>Cancel</button>
          </div>
        </div>
      </form>`,
    onMount(body, close) {
      const form = body.querySelector('form');
      body.querySelector('[data-cancel]').addEventListener('click', close);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        for (const f of fields) {
          if (f.required) {
            const el = form.querySelector(`[name="${f.name}"]`);
            if (el && !el.value.trim()) { el.focus(); toast(`Please fill in: ${f.label}`); return; }
          }
        }
        const data = readForm(form, fields);
        const result = onSave(data, close);
        if (result !== false) close();
      });
    },
  });
}

/* ---------------- page fragments ---------------- */

export function pageHead(title, sub = '', actions = '') {
  return `<div class="page-head">
    <h2>${esc(title)}</h2>
    ${sub ? `<p>${esc(sub)}</p>` : ''}
    ${actions ? `<div class="head-actions">${actions}</div>` : ''}
  </div>`;
}

export function sectionTitle(title, linkHTML = '') {
  return `<div class="section-title"><span>${esc(title)}</span>${linkHTML}</div>`;
}

export function empty(ico, title, text, btnLabel = '', href = '') {
  return `<div class="empty">
    <div class="empty-ico" aria-hidden="true">${ico}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${btnLabel ? `<a class="btn" href="${href}">${esc(btnLabel)}</a>` : ''}
  </div>`;
}

export function disclaimer(text) {
  return `<div class="disclaimer">${esc(text)}</div>`;
}

export function visBadge(v) {
  if (v === 'shared') return '<span class="badge">👪 Shared</span>';
  if (v === 'eyes_only') return '<span class="badge gold">🔒 Eyes Only</span>';
  if (v === 'public') return '<span class="badge gray">Public</span>';
  return '<span class="badge gray">🔐 Private</span>';
}

export function statusBadge(status) {
  const map = {
    paid: 'good', unpaid: 'warn', overdue: 'bad',
    keep: 'good', review: 'warn', cancelled: 'gray', trial: 'gold', paused: 'gray',
    new: 'warn', reviewing: 'gold', fixed: 'good', ignored: 'gray', 'needs more info': 'gray',
    saved: 'gray', started: 'gold', applied: 'gold', waiting: 'warn',
    approved: 'good', denied: 'bad', 'not eligible': 'gray', 'renew later': 'gray',
    'need documents': 'warn', done: 'good', blocked: 'bad', 'not started': 'gray',
    planned: 'gold', closed: 'gray',
  };
  const cls = map[String(status).toLowerCase()] || 'gray';
  return `<span class="badge ${cls}">${esc(status)}</span>`;
}

export const VIS_FIELD = {
  name: 'visibility', label: 'Visibility', type: 'select',
  options: [['private', '🔐 Private (only me)'], ['shared', '👪 Shared with household'], ['eyes_only', '🔒 Eyes Only (extra confirm)']],
  help: 'Shared items are visible to household members. Private items are visible only to you.',
};

export function footerLegal() {
  return `<div class="footer-legal">
    <p class="fineprint">
      <a href="#/legalpages/terms">Terms</a> · <a href="#/legalpages/privacy">Privacy</a> ·
      <a href="#/legalpages/disclaimer">Disclaimer</a> · <a href="#/legalpages">All legal pages</a>
    </p>
    <p class="fineprint mt1">© 2026 Aqila Serenity LLC. All rights reserved.</p>
  </div>`;
}

export const MAIN_DISCLAIMER = 'BudgetBloom is a budgeting, resource-finding, document-organization, and connection platform. BudgetBloom is not a bank, law firm, legal service, credit repair company, debt settlement company, investment adviser, insurance agency, tax adviser, payroll provider, notary, estate planning law firm, or government agency. BudgetBloom does not provide legal, financial, tax, payroll, investment, estate planning, or benefit-eligibility advice. Users should verify information with qualified professionals or official sources. Lawyers, businesses, nonprofits, agencies, and providers listed in the app are independent third parties. Users should verify qualifications, licensing, pricing, eligibility, and terms before using any service.';
