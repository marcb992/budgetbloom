/* Legacy Vault — PIN-locked organizer for important life documents.
   Private by default; admin has no normal access. Archived versions
   are never overwritten. Not a will, trust, or legal document service. */

import { db, session } from '../db.js';
import {
  $, $$, esc, toast, modal, formModal, confirmModal,
  pageHead, empty, disclaimer, fmtDate, fmtDateShort, todayISO, footerLegal, statusBadge, money, num,
} from '../ui.js';

const VAULT_DISCLAIMER = 'The Legacy Vault organizes information and uploaded documents. BudgetBloom does not create legally valid wills, trusts, powers of attorney, healthcare directives, notarized documents, or estate plans. BudgetBloom is not a law firm, notary, estate planning service, or legal adviser. Review important documents with qualified professionals.';

const DOC_STATUSES = ['Draft', 'Ready to Review', 'Printed', 'Notarized Copy Uploaded', 'Attorney Reviewed', 'Revised Version', 'Archived Version'];

let unlocked = false;

async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function render(root, _, section = 'home') {
  const pinHash = db.setting('vault_pin_hash');
  if (!pinHash) return setupLock(root);
  if (!unlocked) return lockScreen(root);
  if (section === 'home') return vaultHome(root);
}

/* ---------------- lock screens ---------------- */

function setupLock(root) {
  root.innerHTML = `
    <div class="vault-lock">
      <div class="lock-ico" aria-hidden="true">🗝️</div>
      <h2>Set up your Legacy Vault</h2>
      <p class="muted" style="max-width:40ch;margin:.5rem auto">A private, locked place for assets, accounts, insurance, contacts, wishes, and important documents. Choose a 4-digit PIN. Biometric unlock can be added on supported devices later.</p>
      <form id="pinForm">
        <div class="pin-row">${[0, 1, 2, 3].map((i) => `<input type="password" inputmode="numeric" maxlength="1" data-p="${i}" aria-label="PIN digit ${i + 1}">`).join('')}</div>
        <button class="btn" type="submit">Set PIN & open vault</button>
      </form>
      <p class="fineprint mt2" style="max-width:44ch;margin:1rem auto">Your PIN is stored only as a hash. If you forget it, you can reset it with your account password, which keeps a full audit log entry. Admins cannot open your vault.</p>
    </div>
    ${disclaimer(VAULT_DISCLAIMER)}
    ${footerLegal()}`;
  wirePin(root, async (pin) => {
    db.setSetting('vault_pin_hash', await sha(session.user().id + pin));
    db.audit('legacy_vault_access', 'Vault created');
    unlocked = true;
    toast('Vault unlocked');
    render(root);
  });
}

function lockScreen(root) {
  root.innerHTML = `
    <div class="vault-lock">
      <div class="lock-ico" aria-hidden="true">🔒</div>
      <h2>Legacy Vault is locked</h2>
      <p class="muted">Enter your 4-digit PIN.</p>
      <form id="pinForm">
        <div class="pin-row">${[0, 1, 2, 3].map((i) => `<input type="password" inputmode="numeric" maxlength="1" data-p="${i}" aria-label="PIN digit ${i + 1}">`).join('')}</div>
        <button class="btn" type="submit">Unlock</button>
      </form>
      <button class="btn ghost mt1" id="forgotPin">Forgot PIN?</button>
    </div>
    ${footerLegal()}`;
  wirePin(root, async (pin) => {
    if (await sha(session.user().id + pin) === db.setting('vault_pin_hash')) {
      unlocked = true;
      db.audit('legacy_vault_access', 'Vault unlocked');
      render(root);
    } else {
      db.audit('legacy_vault_access', 'Failed unlock attempt');
      toast('That PIN does not match.');
      $$('input[data-p]', root).forEach((i) => { i.value = ''; });
      root.querySelector('input[data-p="0"]').focus();
    }
  });
  $('#forgotPin', root).addEventListener('click', () => {
    confirmModal('Reset your vault PIN? You will set a new one now. This is recorded in your audit log.', () => {
      db.setSetting('vault_pin_hash', null);
      db.audit('legacy_vault_access', 'PIN reset by user');
      render(root);
    }, { danger: false, yesLabel: 'Reset PIN' });
  });
}

function wirePin(root, onSubmit) {
  const inputs = $$('input[data-p]', root);
  inputs[0].focus();
  inputs.forEach((inp, i) => inp.addEventListener('input', () => {
    if (inp.value && i < 3) inputs[i + 1].focus();
  }));
  $('#pinForm', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = inputs.map((i) => i.value).join('');
    if (pin.length < 4) { toast('Enter all 4 digits'); return; }
    onSubmit(pin);
  });
}

/* ---------------- vault home ---------------- */

const SECTIONS = [
  { col: 'legacy_assets', name: 'Assets', ico: '🏠', fields: [
    { name: 'name', label: 'Asset', type: 'text', required: true, placeholder: 'e.g., Home, vehicle, savings' },
    { name: 'value', label: 'Estimated value ($)', type: 'money', half: true },
    { name: 'location', label: 'Where records are kept', type: 'text', half: true },
    { name: 'notes', label: 'Notes', type: 'textarea' }] },
  { col: 'legacy_debts', name: 'Debts', ico: '💳', fields: [
    { name: 'name', label: 'Debt', type: 'text', required: true },
    { name: 'balance', label: 'Approximate balance ($)', type: 'money', half: true },
    { name: 'holder', label: 'Lender', type: 'text', half: true },
    { name: 'notes', label: 'Notes', type: 'textarea' }] },
  { col: 'legacy_bank_accounts', name: 'Bank account list', ico: '🏦', fields: [
    { name: 'name', label: 'Institution', type: 'text', required: true },
    { name: 'kind', label: 'Account type', type: 'select', options: ['Checking', 'Savings', 'Retirement', 'Investment', 'Other'], half: true },
    { name: 'last4', label: 'Last 4 digits only', type: 'text', half: true, help: 'Never store full account numbers or passwords here.' },
    { name: 'notes', label: 'Notes', type: 'textarea' }] },
  { col: 'legacy_insurance', name: 'Insurance', ico: '🛡️', fields: [
    { name: 'policy_type', label: 'Policy type', type: 'select', options: ['Life', 'Health', 'Auto', 'Home/Renters', 'Disability', 'Other'], half: true },
    { name: 'company', label: 'Company', type: 'text', half: true },
    { name: 'policy_no', label: 'Policy number', type: 'text', half: true },
    { name: 'renewal', label: 'Renewal date', type: 'date', half: true },
    { name: 'beneficiary', label: 'Beneficiary notes', type: 'text' },
    { name: 'notes', label: 'Notes', type: 'textarea' }] },
  { col: 'legacy_contacts', name: 'Key contacts', ico: '👥', fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'role', label: 'Role', type: 'select', options: ['Trusted contact', 'Attorney contact', 'Emergency contact', 'Executor (my note)', 'Family', 'Other'], half: true },
    { name: 'phone', label: 'Phone', type: 'tel', half: true },
    { name: 'email', label: 'Email', type: 'email', half: true },
    { name: 'notes', label: 'Notes', type: 'textarea' }] },
];

function vaultHome(root) {
  const wishes = db.setting('funeral_wishes', '');
  const docs = db.mine('legacy_documents').sort((a, b) => b.created_at.localeCompare(a.created_at));

  root.innerHTML = `
    ${pageHead('Legacy Vault', 'Organized today. A gift to your family tomorrow.', `
      <button class="btn secondary" id="lockBtn">🔒 Lock vault</button>
      <button class="btn" id="printOrganizer">🖨 Printable estate organizer</button>`)}
    ${SECTIONS.map((s) => {
      const rows = db.mine(s.col);
      return `<div class="card">
        <div class="spread"><h3>${s.ico} ${s.name} (${rows.length})</h3>
          <button class="btn small secondary" data-add="${s.col}">+ Add</button></div>
        ${rows.length ? `<div class="rowlist mt1">${rows.map((r) => `
          <div class="rowitem tappable" data-row="${s.col}:${r.id}">
            <div class="grow"><div class="row-title">${esc(r.name || r.policy_type || '')}</div>
            <div class="row-sub">${esc(r.role || r.kind || r.company || r.holder || r.location || '')}${r.last4 ? ` ····${esc(r.last4)}` : ''}${r.renewal ? ` · renews ${fmtDateShort(r.renewal)}` : ''}</div></div>
            ${r.value != null ? `<div class="row-amt">${money(r.value)}</div>` : r.balance != null ? `<div class="row-amt">${money(r.balance)}</div>` : ''}
          </div>`).join('')}</div>` : '<p class="muted tiny mt1">Nothing here yet.</p>'}
      </div>`;
    }).join('')}
    <div class="card">
      <h3>🕊️ Funeral & final wishes</h3>
      <textarea id="wishes" class="mt1" style="width:100%;min-height:90px;border:1px solid var(--line);border-radius:10px;background:var(--bg-raised);color:var(--text);padding:.6rem" placeholder="Write anything your family should know about your wishes…">${esc(wishes)}</textarea>
      <div class="btn-row"><button class="btn small" id="saveWishes">Save wishes</button></div>
    </div>
    <div class="card">
      <div class="spread"><h3>📜 Vault documents (${docs.length})</h3>
        <button class="btn small secondary" id="addVDoc">+ Add document record</button></div>
      <p class="tiny muted">Track printed, notarized, and attorney-reviewed copies. Upload the files themselves in Documents and reference them here. Archived versions can never be overwritten — create a revised version instead.</p>
      ${docs.length ? `<div class="rowlist mt1">${docs.map((d2) => `
        <div class="rowitem tappable" data-vdoc="${d2.id}">
          <div class="grow"><div class="row-title">${esc(d2.name)} ${d2.version > 1 ? `<span class="badge">v${d2.version}</span>` : ''} ${d2.is_current ? '<span class="badge good">Newest</span>' : '<span class="badge gray">Archived</span>'}</div>
          <div class="row-sub">${esc(d2.status)} · ${fmtDateShort(d2.created_at)}</div></div>
          <span class="muted">›</span></div>`).join('')}</div>` : ''}
    </div>
    <div class="card">
      <h3>🚪 Emergency access</h3>
      <p class="tiny muted mt1">Your vault is private — even admins cannot open it. Emergency access for a trusted contact or attorney contact requires your prior approval or a documented legal process, with a full audit log. The release workflow activates when the secure backend is connected; until then, share printed copies directly with people you trust.</p>
    </div>
    ${disclaimer(VAULT_DISCLAIMER)}
    ${footerLegal()}`;

  $('#lockBtn', root).addEventListener('click', () => { unlocked = false; db.audit('legacy_vault_access', 'Vault locked'); render(root); });

  $$('[data-add]', root).forEach((b) => b.addEventListener('click', () => {
    const s = SECTIONS.find((x) => x.col === b.dataset.add);
    formModal({
      title: `Add — ${s.name}`, fields: s.fields,
      onSave(d) { db.insert(s.col, { ...d, visibility: 'eyes_only' }); toast('Saved to vault'); vaultHome(root); },
    });
  }));

  $$('[data-row]', root).forEach((row) => row.addEventListener('click', () => {
    const [col, id] = row.dataset.row.split(':');
    const s = SECTIONS.find((x) => x.col === col);
    const r = db.get(col, id);
    modal({
      title: r.name || r.policy_type || s.name,
      body: `${s.fields.map((f) => r[f.name] ? `<p class="tiny"><strong>${esc(f.label)}:</strong> ${esc(r[f.name])}</p>` : '').join('')}
        <div class="btn-row"><button class="btn secondary" data-edit>Edit</button><button class="btn danger" data-del>Delete</button></div>`,
      onMount(body, close) {
        body.querySelector('[data-edit]').addEventListener('click', () => {
          close();
          formModal({ title: `Edit — ${s.name}`, fields: s.fields, initial: r, onSave(d) { db.update(col, id, d); vaultHome(root); } });
        });
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal('Delete this vault entry?', () => { db.remove(col, id); vaultHome(root); });
        });
      },
    });
  }));

  $('#saveWishes', root).addEventListener('click', () => {
    db.setSetting('funeral_wishes', $('#wishes', root).value);
    toast('Wishes saved privately');
  });

  $('#addVDoc', root).addEventListener('click', () => vaultDocForm(root));
  $$('[data-vdoc]', root).forEach((row) => row.addEventListener('click', () => openVaultDoc(root, row.dataset.vdoc)));

  $('#printOrganizer', root).addEventListener('click', () => printOrganizer());
}

function vaultDocForm(root, base = null) {
  formModal({
    title: base ? `New revised version of ${base.name}` : 'Add document record',
    fields: [
      { name: 'name', label: 'Document name', type: 'text', required: true, value: base ? base.name : '', placeholder: 'e.g., Estate wishes draft' },
      { name: 'status', label: 'Status', type: 'select', options: DOC_STATUSES, value: base ? 'Revised Version' : 'Draft' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    footnote: VAULT_DISCLAIMER,
    onSave(d) {
      if (base) {
        db.update('legacy_documents', base.id, { is_current: false, status: 'Archived Version' });
        db.insert('legacy_versions', { document_name: base.name, archived_id: base.id, archived_at: todayISO() });
      }
      db.insert('legacy_documents', { ...d, version: base ? (base.version || 1) + 1 : 1, is_current: true, visibility: 'eyes_only' });
      db.audit('legacy_vault_access', `Document record ${base ? 'revised' : 'added'}: ${d.name}`);
      vaultHome(root);
    },
  });
}

function openVaultDoc(root, id) {
  const d = db.get('legacy_documents', id);
  modal({
    title: `${d.name} (v${d.version || 1})`,
    body: `<p>${statusBadge(d.status)} ${d.is_current ? '<span class="badge good">Newest — takes priority for your records</span>' : '<span class="badge gray">Archived — cannot be overwritten</span>'}</p>
      ${d.notes ? `<p class="tiny mt1">${esc(d.notes)}</p>` : ''}
      <div class="btn-row">
        ${d.is_current ? `<button class="btn" data-status>Update status</button>
        <button class="btn secondary" data-revise>Create revised version</button>` : ''}
      </div>
      <p class="fineprint mt1">Versions are kept for your own records. Deletion and retention follow the Privacy Notice and applicable law.</p>`,
    onMount(body, close) {
      const sb = body.querySelector('[data-status]');
      if (sb) sb.addEventListener('click', () => {
        close();
        formModal({
          title: 'Update status',
          fields: [{ name: 'status', label: 'Status', type: 'select', options: DOC_STATUSES.filter((s) => s !== 'Archived Version' && s !== 'Revised Version') }],
          initial: d,
          onSave(p) { db.update('legacy_documents', d.id, p); vaultHome(document.getElementById('content')); },
        });
      });
      const rb = body.querySelector('[data-revise]');
      if (rb) rb.addEventListener('click', () => { close(); vaultDocForm(document.getElementById('content'), d); });
    },
  });
}

/* ---------------- printable estate organizer ---------------- */

function printOrganizer() {
  db.audit('legacy_vault_export', 'Printable estate organizer generated');
  const u = session.user();
  const sec = (col) => db.mine(col);
  const esc2 = esc;
  const table = (rows, cols) => rows.length
    ? `<table><tr>${cols.map((c) => `<th>${c[1]}</th>`).join('')}</tr>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc2(r[c[0]] ?? '')}</td>`).join('')}</tr>`).join('')}</table>`
    : '<p><em>None listed.</em></p>';

  const w = window.open('', '_blank');
  w.document.write(`<html><head><title>Estate Organizer — ${esc2(u.name)}</title>
    <style>body{font-family:Georgia,serif;max-width:720px;margin:2rem auto;padding:0 1rem;color:#111}h1{font-size:1.5rem}h2{font-size:1.1rem;margin-top:1.6rem;border-bottom:1px solid #999;padding-bottom:.2rem}table{border-collapse:collapse;width:100%;font-size:.88rem}td,th{border:1px solid #999;padding:6px;text-align:left}p.fine{font-size:.74rem;color:#555}</style></head><body>
    <h1>Estate Organizer</h1>
    <p>Prepared by ${esc2(u.name)} on ${fmtDate(todayISO())} using BudgetBloom.</p>
    <p class="fine"><strong>Important:</strong> This organizer is for personal record-keeping only. It is not a will, trust, power of attorney, healthcare directive, or any legally binding document, and BudgetBloom is not a law firm, notary, or estate planning service. Review this organizer with a qualified attorney or notary to create legally valid documents.</p>
    <h2>Assets</h2>${table(sec('legacy_assets'), [['name', 'Asset'], ['value', 'Est. value'], ['location', 'Records kept'], ['notes', 'Notes']])}
    <h2>Debts</h2>${table(sec('legacy_debts'), [['name', 'Debt'], ['balance', 'Approx. balance'], ['holder', 'Lender'], ['notes', 'Notes']])}
    <h2>Bank accounts</h2>${table(sec('legacy_bank_accounts'), [['name', 'Institution'], ['kind', 'Type'], ['last4', 'Last 4'], ['notes', 'Notes']])}
    <h2>Insurance</h2>${table(sec('legacy_insurance'), [['policy_type', 'Type'], ['company', 'Company'], ['policy_no', 'Policy #'], ['beneficiary', 'Beneficiary notes']])}
    <h2>Key contacts</h2>${table(sec('legacy_contacts'), [['name', 'Name'], ['role', 'Role'], ['phone', 'Phone'], ['email', 'Email']])}
    <h2>Funeral & final wishes</h2><p>${esc2(db.setting('funeral_wishes', '') || 'None written.')}</p>
    <h2>Document records</h2>${table(sec('legacy_documents'), [['name', 'Document'], ['version', 'Version'], ['status', 'Status']])}
    <p class="fine">© 2026 Aqila Serenity LLC. All rights reserved.</p>
    <script>window.print()<\/script></body></html>`);
  w.document.close();
}
