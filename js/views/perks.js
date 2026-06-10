/* Perks module — local-first support programs, discounts, and resources.
   Catalog entries link to official sources. BudgetBloom never decides
   eligibility or guarantees approval. */

import { db } from '../db.js';
import {
  $, $$, esc, toast, modal, formModal, confirmModal,
  pageHead, empty, disclaimer, statusBadge, fmtDateShort, footerLegal, fieldHTML, readForm,
} from '../ui.js';

const PERKS_DISCLAIMER = 'Perks and assistance programs have their own eligibility rules. BudgetBloom may help users find possible resources, but BudgetBloom does not decide eligibility or guarantee approval.';

const LEVEL_ORDER = { Local: 0, County: 1, Regional: 2, State: 3, Nationwide: 4 };
const PERK_STATUSES = ['Saved', 'Started', 'Need documents', 'Applied', 'Waiting', 'Approved', 'Denied', 'Not eligible', 'Renew later'];

export const PERK_CATEGORIES = [
  'Food assistance', 'Housing assistance', 'Utility assistance', 'Health coverage',
  'Child care support', 'Transportation help', 'Legal aid', 'Job support',
  'Education and training', 'Emergency help', 'Senior support', 'Disability support',
  'Veteran support', 'Student discounts', 'Local business discounts', 'Small-business resources',
];

function sortLocalFirst(list) {
  return [...list].sort((a, b) => (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9));
}

function perkCard(p, savedIds) {
  const saved = savedIds.has(p.id);
  return `<div class="card">
    <div class="spread"><h3>${esc(p.name)}</h3><span class="badge ${p.level === 'Local' || p.level === 'County' ? '' : 'gray'}">${esc(p.level)}</span></div>
    <p class="tiny muted">${esc(p.category)}</p>
    <p class="tiny mt1">${esc(p.desc)}</p>
    ${p.docs ? `<p class="tiny muted mt1">Documents usually needed: ${esc(p.docs)}</p>` : ''}
    <div class="btn-row">
      ${p.url ? `<a class="btn small secondary" href="${esc(p.url)}" target="_blank" rel="noopener">Official site ↗</a>` : ''}
      ${saved ? '<span class="badge good">In your wallet</span>' : `<button class="btn small" data-save="${p.id}">＋ Save to Perk Wallet</button>`}
    </div>
  </div>`;
}

export function dashboard(root, _, state = {}) {
  const cat = state.cat || 'all';
  const q = state.q || '';
  const catalog = db.all('perks_catalog');
  const savedIds = new Set(db.mine('saved_perks').map((s) => s.catalog_id).filter(Boolean));
  let list = sortLocalFirst(catalog);
  if (cat !== 'all') list = list.filter((p) => p.category === cat);
  if (q) list = list.filter((p) => `${p.name} ${p.category} ${p.desc}`.toLowerCase().includes(q.toLowerCase()));
  const zip = db.setting('zip', '');

  root.innerHTML = `
    ${pageHead('Perks', 'Local help near you — discounts, programs, and support. Local results come first.',
      `<a class="btn" href="#/perks/finder">🔎 Support Finder</a>
       <a class="btn secondary" href="#/perks/wallet">👛 Perk Wallet (${db.mine('saved_perks').length})</a>`)}
    <div class="card">
      <div class="form-grid">
        <div class="field"><label>Your ZIP code (optional)</label>
          <input type="text" id="zipIn" inputmode="numeric" maxlength="5" value="${esc(zip)}" placeholder="e.g., 30301">
          <div class="help">Used only to label local searches. Map-based local results arrive when the maps connector is added.</div></div>
        <div class="field"><label>Search perks</label>
          <input type="search" id="perkQ" value="${esc(q)}" placeholder="food, rent, legal…"></div>
      </div>
    </div>
    <div class="tabs">
      <button data-cat="all" class="${cat === 'all' ? 'active' : ''}">All</button>
      ${PERK_CATEGORIES.map((c) => `<button data-cat="${esc(c)}" class="${cat === c ? 'active' : ''}">${esc(c)}</button>`).join('')}
    </div>
    ${list.length ? list.map((p) => perkCard(p, savedIds)).join('') : empty('🎁', 'No perks match', 'Try another category or search word.')}
    ${disclaimer(PERKS_DISCLAIMER)}
    ${footerLegal()}`;

  $('#zipIn', root).addEventListener('change', (e) => { db.setSetting('zip', e.target.value.trim()); toast('ZIP saved'); });
  $('#perkQ', root).addEventListener('input', (e) => dashboard(root, _, { ...state, q: e.target.value }));
  $$('[data-cat]', root).forEach((b) => b.addEventListener('click', () => dashboard(root, _, { ...state, cat: b.dataset.cat })));
  $$('[data-save]', root).forEach((b) => b.addEventListener('click', () => {
    const p = db.get('perks_catalog', b.dataset.save);
    db.insert('saved_perks', { catalog_id: p.id, name: p.name, category: p.category, level: p.level, desc: p.desc, url: p.url, docs: p.docs, status: 'Saved', checklist: defaultChecklist(p) });
    db.insert('outcome_tracking', { kind: 'perk_saved', label: `Saved perk: ${p.name}` });
    toast('Saved to your Perk Wallet');
    dashboard(root, _, state);
  }));
}

function defaultChecklist(p) {
  const items = ['Read the eligibility notes', 'Gather documents'];
  if (p && p.docs && p.docs !== 'None' && !/usually none|none to/i.test(p.docs)) items.push(`Collect: ${p.docs}`);
  items.push('Apply or contact the program', 'Set a follow-up reminder');
  return items.map((text) => ({ text, done: false }));
}

/* ---------------- Support Finder ---------------- */

const FINDER_FIELDS = [
  { name: 'zip', label: 'ZIP code', type: 'text', half: true, placeholder: 'e.g., 30301' },
  { name: 'household_size', label: 'Household size', type: 'number', half: true },
  { name: 'income_range', label: 'Income range (optional)', type: 'select', half: true, options: ['Prefer not to say', 'Lower income', 'Middle income', 'Higher income'], help: 'Optional — helps match income-based programs.' },
  { name: 'employment', label: 'Employment status', type: 'select', half: true, options: ['Prefer not to say', 'Working', 'Between jobs', 'Student', 'Retired', 'Self-employed / business owner'] },
  { name: 'children', label: 'Children in household', type: 'checkbox' },
  { name: 'student', label: 'Student in household', type: 'checkbox' },
  { name: 'veteran', label: 'Veteran in household', type: 'checkbox' },
  { name: 'senior', label: 'Adult 60+ in household', type: 'checkbox' },
  { name: 'disability', label: 'Disability in household (optional — only used for matching)', type: 'checkbox' },
  { name: 'business_owner', label: 'Small-business owner', type: 'checkbox' },
];

export function finder(root) {
  const saved = db.setting('finder_profile', null);

  root.innerHTML = `
    ${pageHead('Support Finder', 'Answer a few optional questions to see programs that may fit. Sensitive answers are optional and stay private.')}
    <div class="card">
      <form class="form-grid" id="finderForm">
        ${FINDER_FIELDS.map((f) => fieldHTML(f, saved || { zip: db.setting('zip', '') })).join('')}
        <div class="span2"><button class="btn block" type="submit">Find possible resources</button></div>
      </form>
    </div>
    <div id="results"></div>
    ${disclaimer(PERKS_DISCLAIMER + ' Sensitive fields are optional; they only filter the list you see and are never shared.')}
    ${footerLegal()}`;

  if (saved) showResults(saved);

  $('#finderForm', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const data = readForm(e.target, FINDER_FIELDS);
    db.setSetting('finder_profile', data);
    if (data.zip) db.setSetting('zip', data.zip);
    db.insert('support_finder_profiles', { ...data, visibility: 'private' });
    showResults(data);
  });

  function showResults(p) {
    const catalog = sortLocalFirst(db.all('perks_catalog'));
    const cats = new Set(['Food assistance', 'Utility assistance', 'Emergency help', 'Housing assistance', 'Health coverage', 'Job support', 'Education and training', 'Legal aid', 'Transportation help', 'Local business discounts']);
    if (p.children) cats.add('Child care support');
    if (p.student || p.employment === 'Student') { cats.add('Student discounts'); }
    if (p.veteran) cats.add('Veteran support');
    if (p.senior) cats.add('Senior support');
    if (p.disability) cats.add('Disability support');
    if (p.business_owner || p.employment === 'Self-employed / business owner') cats.add('Small-business resources');
    const savedIds = new Set(db.mine('saved_perks').map((s) => s.catalog_id).filter(Boolean));
    const hits = catalog.filter((c) => cats.has(c.category));
    $('#results', root).innerHTML = `
      <div class="section-title"><span>Possible resources (${hits.length}) — local first</span></div>
      ${hits.map((x) => perkCard(x, savedIds)).join('')}`;
    $$('[data-save]', root).forEach((b) => b.addEventListener('click', () => {
      const perk = db.get('perks_catalog', b.dataset.save);
      db.insert('saved_perks', { catalog_id: perk.id, name: perk.name, category: perk.category, level: perk.level, desc: perk.desc, url: perk.url, docs: perk.docs, status: 'Saved', checklist: defaultChecklist(perk) });
      toast('Saved to your Perk Wallet');
      showResults(p);
    }));
  }
}

/* ---------------- Perk Wallet ---------------- */

export function wallet(root) {
  const saved = db.mine('saved_perks').sort((a, b) => b.created_at.localeCompare(a.created_at));

  root.innerHTML = `
    ${pageHead('Perk Wallet', 'Track every program from "saved" to "approved".', '<button class="btn" id="addCustom">+ Add my own</button>')}
    ${saved.length ? saved.map((s) => `
      <div class="card">
        <div class="spread"><h3>${esc(s.name)}</h3>${statusBadge(s.status)}</div>
        <p class="tiny muted">${esc(s.category || '')}${s.level ? ` · ${esc(s.level)}` : ''}${s.renewal ? ` · renew ${fmtDateShort(s.renewal)}` : ''}${s.deadline ? ` · deadline ${fmtDateShort(s.deadline)}` : ''}</p>
        ${s.desc ? `<p class="tiny mt1">${esc(s.desc)}</p>` : ''}
        ${s.eligibility ? `<p class="tiny muted mt1">Eligibility notes: ${esc(s.eligibility)}</p>` : ''}
        ${(s.checklist || []).length ? `
          <h3 class="mt1" style="font-size:.85rem">Application checklist</h3>
          ${(s.checklist || []).map((c, i) => `<div class="checkline">
            <input type="checkbox" id="ck_${s.id}_${i}" data-perk="${s.id}" data-i="${i}" ${c.done ? 'checked' : ''}>
            <label for="ck_${s.id}_${i}" class="tiny">${esc(c.text)}</label></div>`).join('')}` : ''}
        <div class="btn-row">
          <select class="btn small secondary" data-status="${s.id}" style="appearance:auto" aria-label="Perk status">
            ${PERK_STATUSES.map((st) => `<option ${st === s.status ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
          ${s.url ? `<a class="btn small secondary" href="${esc(s.url)}" target="_blank" rel="noopener">Official site ↗</a>` : ''}
          <button class="btn small secondary" data-edit="${s.id}">Notes</button>
          <button class="btn small danger" data-del="${s.id}">Remove</button>
        </div>
      </div>`).join('')
    : empty('👛', 'Your Perk Wallet is empty', 'Save support programs, benefits, and discounts here, then track each application.', 'Browse perks', '#/perks')}
    ${disclaimer(PERKS_DISCLAIMER)}
    ${footerLegal()}`;

  $('#addCustom', root).addEventListener('click', () => {
    formModal({
      title: 'Add a perk or program',
      fields: [
        { name: 'name', label: 'Program / discount name', type: 'text', required: true },
        { name: 'category', label: 'Category', type: 'select', options: PERK_CATEGORIES, half: true },
        { name: 'level', label: 'Coverage', type: 'select', options: ['Local', 'County', 'Regional', 'State', 'Nationwide'], half: true },
        { name: 'url', label: 'Website', type: 'url', half: true },
        { name: 'phone', label: 'Phone', type: 'tel', half: true },
        { name: 'office', label: 'Local office / service area', type: 'text', half: true },
        { name: 'deadline', label: 'Deadline (if any)', type: 'date', half: true },
        { name: 'renewal', label: 'Renewal date (if any)', type: 'date', half: true },
        { name: 'eligibility', label: 'Eligibility notes', type: 'textarea' },
        { name: 'docs', label: 'Documents needed', type: 'text' },
        { name: 'desc', label: 'Notes', type: 'textarea' },
      ],
      onSave(d) {
        db.insert('saved_perks', { ...d, status: 'Saved', checklist: defaultChecklist(d) });
        toast('Added to your wallet');
        wallet(root);
      },
    });
  });

  $$('input[data-perk]', root).forEach((c) => c.addEventListener('change', () => {
    const s = db.get('saved_perks', c.dataset.perk);
    const list = s.checklist || [];
    list[Number(c.dataset.i)].done = c.checked;
    db.update('saved_perks', s.id, { checklist: list });
  }));

  $$('select[data-status]', root).forEach((sel) => sel.addEventListener('change', () => {
    db.update('saved_perks', sel.dataset.status, { status: sel.value });
    const s = db.get('saved_perks', sel.dataset.status);
    db.insert('outcome_tracking', { kind: 'perk_status', label: `${s.name}: ${sel.value}` });
    if (sel.value === 'Applied') toast('Application tracked — set a follow-up reminder in the calendar?');
    wallet(root);
  }));

  $$('button[data-edit]', root).forEach((b) => b.addEventListener('click', () => {
    const s = db.get('saved_perks', b.dataset.edit);
    formModal({
      title: `Notes: ${s.name}`,
      fields: [
        { name: 'eligibility', label: 'Eligibility notes', type: 'textarea' },
        { name: 'docs', label: 'Documents needed', type: 'text' },
        { name: 'deadline', label: 'Deadline', type: 'date', half: true },
        { name: 'renewal', label: 'Renewal date', type: 'date', half: true },
        { name: 'desc', label: 'My notes', type: 'textarea' },
      ],
      initial: s,
      onSave(d) { db.update('saved_perks', s.id, d); wallet(root); },
    });
  }));

  $$('button[data-del]', root).forEach((b) => b.addEventListener('click', () => {
    const s = db.get('saved_perks', b.dataset.del);
    confirmModal(`Remove "${s.name}" from your wallet?`, () => { db.remove('saved_perks', s.id); wallet(root); });
  }));
}
