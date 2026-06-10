/* Documents module — private uploads, organization, and the
   Document Analyzer (manual entry first; AI-assisted extraction is
   a placeholder until the backend AI connector is added).
   Every suggested action requires explicit user approval. */

import { db, files, session } from '../db.js';
import {
  $, $$, esc, money, num, toast, modal, formModal, confirmModal,
  pageHead, empty, disclaimer, visBadge, fmtDate, fmtDateShort, todayISO, footerLegal, VIS_FIELD, fieldHTML, readForm,
} from '../ui.js';

export const DOC_TYPES = [
  'Pay stub', 'Bank statement', 'Credit card statement', 'Bill', 'Utility bill',
  'Insurance document', 'Benefit letter', 'Tax form', 'Employer letter',
  'Rent/mortgage document', 'Receipt', 'Legal document', 'Other',
];

const ANALYZER_NOTE = 'Items below are based on the uploaded document and what you enter — estimated, review for accuracy before saving. Not legal, tax, payroll, or financial advice.';

/* ---------------- analyzer field sets per document type ---------------- */

const ANALYZER_FIELDS = {
  'Pay stub': [
    { name: 'employer', label: 'Employer name', type: 'text', half: true },
    { name: 'pay_date', label: 'Paycheck date', type: 'date', half: true },
    { name: 'period', label: 'Pay period', type: 'text', half: true, placeholder: 'e.g., Jun 1–14' },
    { name: 'gross', label: 'Gross pay ($)', type: 'money', half: true },
    { name: 'net', label: 'Net pay ($)', type: 'money', half: true },
    { name: 'rate', label: 'Hourly rate ($)', type: 'money', half: true },
    { name: 'ot_hours', label: 'Overtime hours', type: 'number', half: true },
    { name: 'ot_pay', label: 'Overtime pay ($)', type: 'money', half: true },
    { name: 'fed', label: 'Federal tax withheld ($)', type: 'money', half: true },
    { name: 'state', label: 'State tax withheld ($)', type: 'money', half: true },
    { name: 'ss', label: 'Social Security ($)', type: 'money', half: true },
    { name: 'medicare', label: 'Medicare ($)', type: 'money', half: true },
    { name: 'benefits', label: 'Benefits deductions ($)', type: 'money', half: true },
    { name: 'retirement', label: 'Retirement deductions ($)', type: 'money', half: true },
    { name: 'ytd_gross', label: 'Year-to-date gross ($)', type: 'money', half: true },
  ],
  'Bank statement': [
    { name: 'period', label: 'Statement period', type: 'text', half: true },
    { name: 'opening', label: 'Opening balance ($)', type: 'money', half: true },
    { name: 'closing', label: 'Closing balance ($)', type: 'money', half: true },
    { name: 'deposits', label: 'Total deposits ($)', type: 'money', half: true },
    { name: 'withdrawals', label: 'Total withdrawals ($)', type: 'money', half: true },
    { name: 'fees_found', label: 'Fees you spotted ($)', type: 'money', half: true },
    { name: 'recurring', label: 'Recurring charges you spotted', type: 'textarea', help: 'One per line: Name $amount (e.g., "Streaming TV 15.99")' },
  ],
  'Utility bill': [
    { name: 'provider', label: 'Provider', type: 'text', half: true },
    { name: 'amount_due', label: 'Amount due ($)', type: 'money', half: true },
    { name: 'due_date', label: 'Due date', type: 'date', half: true },
    { name: 'account_no', label: 'Account number (if visible)', type: 'text', half: true },
    { name: 'service_period', label: 'Service period', type: 'text', half: true },
    { name: 'late_fee', label: 'Late fee warning ($, if visible)', type: 'money', half: true },
  ],
  'Employer letter': [
    { name: 'employer', label: 'Employer name', type: 'text', half: true },
    { name: 'letter_date', label: 'Date on letter', type: 'date', half: true },
    { name: 'subject', label: 'Subject', type: 'text' },
    { name: 'issue_category', label: 'Related workplace concern', type: 'select', options: ['(none)', 'Unpaid wages', 'Overtime concerns', 'Retaliation concerns', 'Discrimination concerns', 'Harassment concerns', 'Unsafe workplace concerns', 'Wrongful termination concerns', 'Denied leave or accommodation', 'Pay discussion punishment', 'Misclassification concerns'] },
  ],
  'Insurance document': [
    { name: 'policy_type', label: 'Policy type', type: 'select', options: ['Life', 'Health', 'Auto', 'Home/Renters', 'Disability', 'Other'], half: true },
    { name: 'policy_no', label: 'Policy number', type: 'text', half: true },
    { name: 'company', label: 'Company', type: 'text', half: true },
    { name: 'renewal', label: 'Renewal date', type: 'date', half: true },
    { name: 'beneficiary', label: 'Beneficiary notes (if visible)', type: 'text' },
  ],
  'Benefit letter': [
    { name: 'program', label: 'Program name', type: 'text', half: true },
    { name: 'status', label: 'Status in letter', type: 'select', options: ['Approved', 'Denied', 'Waiting', 'Need documents', 'Renew later'], half: true },
    { name: 'renewal', label: 'Renewal / deadline date', type: 'date', half: true },
  ],
};
ANALYZER_FIELDS['Bill'] = ANALYZER_FIELDS['Utility bill'];

/* ---------------- suggestions (user-approved document-to-action) ---------------- */

function buildSuggestions(doc, x) {
  const out = [];
  const t = doc.doc_type;
  if (t === 'Pay stub') {
    if (x.pay_date || x.net) out.push({ id: 'paycheck', label: `Save paycheck${x.net ? ` of ${money(x.net)}` : ''}${x.pay_date ? ` on ${fmtDateShort(x.pay_date)}` : ''} to your calendar?`, apply() { db.insert('paydays', { date: x.pay_date || todayISO(), amount: num(x.net), source: x.employer || 'Pay stub' }); } });
    if (x.ot_hours) out.push({ id: 'ot', label: `Possible item found: ${x.ot_hours} overtime hours. Add a note to review overtime pay?`, apply() { db.insert('action_plans', { name: 'Uploaded pay stub review', template: 'paystub_review', status: 'Not started', steps: [{ text: `Review ${x.ot_hours} OT hours on ${doc.name}`, done: false }] }); } });
  }
  if (t === 'Bank statement' && x.recurring) {
    for (const line of String(x.recurring).split('\n').map((l) => l.trim()).filter(Boolean)) {
      const m = line.match(/^(.*?)[\s$]*([\d.]+)?$/);
      const name = (m && m[1] ? m[1] : line).replace(/[$]/g, '').trim();
      const amt = m && m[2] ? num(m[2]) : 0;
      out.push({ id: `sub_${name}`, label: `Possible subscription found: "${name}"${amt ? ` ~${money(amt)}/mo` : ''}. Add to Subscription Tracker?`, apply() { db.insert('subscriptions', { name, amount: amt, status: 'Review', category: 'Other' }); } });
    }
    if (num(x.fees_found) > 0) out.push({ id: 'fees', label: `Log ${money(x.fees_found)} in fees from this statement to the Fee Tracker?`, apply() { db.insert('fees', { name: `From ${doc.name}`, category: 'Service fee', amount: num(x.fees_found), date: todayISOClamp(doc) }); } });
  }
  if ((t === 'Utility bill' || t === 'Bill') && (x.amount_due || x.due_date)) {
    out.push({ id: 'bill', label: `Save to bill calendar: ${x.provider || doc.name}${x.amount_due ? ` — ${money(x.amount_due)}` : ''}${x.due_date ? ` due ${fmtDateShort(x.due_date)}` : ''}?`, apply() { db.insert('bills', { name: x.provider || doc.name, amount: num(x.amount_due), due_date: x.due_date || todayISO(), category: t === 'Utility bill' ? 'Utilities' : 'Other', frequency: 'monthly', payments: [], related_document: doc.id }); } });
  }
  if (t === 'Employer letter' && x.issue_category && x.issue_category !== '(none)') {
    out.push({ id: 'wf', label: `Add to Workplace File under "${x.issue_category}"?`, apply() { db.insert('workplace_incidents', { date: x.letter_date || todayISO(), category: x.issue_category, summary: x.subject || doc.name, related_document: doc.id }); } });
  }
  if (t === 'Insurance document') {
    out.push({ id: 'legacy', label: `Add to Legacy Vault as an insurance record${x.company ? ` (${x.company})` : ''}?`, apply() { db.insert('legacy_insurance', { policy_type: x.policy_type, policy_no: x.policy_no, company: x.company, renewal: x.renewal, beneficiary: x.beneficiary, related_document: doc.id, visibility: 'eyes_only' }); } });
    if (x.renewal) out.push({ id: 'renew', label: `Set a renewal reminder for ${fmtDateShort(x.renewal)}?`, apply() { db.insert('calendar_items', { kind: 'task', date: x.renewal, title: `Insurance renewal: ${x.company || x.policy_type || 'policy'}` }); } });
  }
  if (t === 'Benefit letter' && x.program) {
    out.push({ id: 'perk', label: `Add "${x.program}" to your Perk Wallet${x.status ? ` with status ${x.status}` : ''}?`, apply() { db.insert('saved_perks', { name: x.program, category: 'Benefit letter', status: x.status || 'Saved', renewal: x.renewal, related_document: doc.id, desc: `From uploaded letter ${doc.name}` }); } });
    if (x.renewal) out.push({ id: 'renew', label: `Set a renewal reminder for ${fmtDateShort(x.renewal)}?`, apply() { db.insert('calendar_items', { kind: 'task', date: x.renewal, title: `Benefit renewal: ${x.program}` }); } });
  }
  return out;
}

function todayISOClamp() { return todayISO(); }

/* ---------------- dashboard ---------------- */

export function dashboard(root, _, filter = 'all') {
  const docs = db.mine('documents').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const list = filter === 'all' ? docs
    : filter === 'review' ? docs.filter((d) => d.needs_review)
    : docs.filter((d) => d.doc_type === filter);
  const types = [...new Set(docs.map((d) => d.doc_type))];

  root.innerHTML = `
    ${pageHead('Documents', 'Private by default. Upload, organize, and turn paperwork into actions.', '<a class="btn" href="#/docs/upload">⬆ Upload document</a>')}
    <div class="field"><input type="search" id="docSearch" placeholder="Search documents…" aria-label="Search documents"></div>
    <div class="tabs">
      <button data-f="all" class="${filter === 'all' ? 'active' : ''}">All (${docs.length})</button>
      <button data-f="review" class="${filter === 'review' ? 'active' : ''}">Needs review (${docs.filter((d) => d.needs_review).length})</button>
      ${types.map((t) => `<button data-f="${esc(t)}" class="${filter === t ? 'active' : ''}">${esc(t)}</button>`).join('')}
    </div>
    <div class="rowlist" id="docList">
      ${list.length ? list.map(docRow).join('')
      : empty('📄', 'No documents yet', 'Upload pay stubs, statements, and bills. They stay private unless you choose to share them.', 'Upload a document', '#/docs/upload')}
    </div>
    ${disclaimer('Uploaded documents are private by default and stored on this device in this version. When the secure backend is connected they will be encrypted in private cloud storage. ' + ANALYZER_NOTE)}
    ${footerLegal()}`;

  $$('[data-f]', root).forEach((b) => b.addEventListener('click', () => dashboard(root, _, b.dataset.f)));
  $('#docSearch', root).addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    const hits = list.filter((d) => [d.name, d.doc_type, d.institution, d.notes, (d.tags || []).join(' ')].join(' ').toLowerCase().includes(q));
    $('#docList', root).innerHTML = hits.length ? hits.map(docRow).join('') : '<div class="card"><p class="muted tiny">No matches.</p></div>';
    wireRows();
  });

  function wireRows() {
    $$('[data-doc]', root).forEach((r) => r.addEventListener('click', () => { location.hash = `#/docs/view/${r.dataset.doc}`; }));
  }
  wireRows();
}

function docRow(d) {
  return `<div class="rowitem tappable" data-doc="${d.id}">
    <span style="font-size:1.3rem" aria-hidden="true">📄</span>
    <div class="grow"><div class="row-title">${esc(d.name)} ${visBadge(d.visibility)} ${d.needs_review ? '<span class="badge warn">Needs review</span>' : ''} ${d.analyzed ? '<span class="badge good">Analyzed</span>' : ''}</div>
      <div class="row-sub">${esc(d.doc_type)}${d.institution ? ` · ${esc(d.institution)}` : ''}${d.month_year ? ` · ${esc(d.month_year)}` : ''} · ${fmtDateShort(d.created_at)}</div></div>
    <span class="muted">›</span></div>`;
}

/* ---------------- upload ---------------- */

export function upload(root) {
  const fields = [
    { name: 'doc_type', label: 'Document type', type: 'select', options: DOC_TYPES, required: true },
    { name: 'month_year', label: 'Month / year', type: 'text', half: true, placeholder: 'e.g., 2026-06' },
    { name: 'institution', label: 'Institution / employer', type: 'text', half: true },
    { name: 'tags', label: 'Tags (comma separated)', type: 'text', placeholder: 'e.g., rent, 2026' },
    { ...VIS_FIELD },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];
  root.innerHTML = `
    ${pageHead('Upload document', 'Files stay private by default.')}
    <div class="card">
      <form class="form-grid" id="upForm">
        <div class="field span2"><label for="fileInput">Choose file</label>
          <input type="file" id="fileInput" accept="image/*,.pdf,.txt,.csv,.heic" required>
          <div class="help">Photos, PDFs, and text files work well.</div></div>
        ${fields.map((f) => fieldHTML(f, { visibility: 'private' })).join('')}
        <div class="span2 btn-row"><button class="btn" type="submit">Upload & continue</button>
        <a class="btn secondary" href="#/docs">Cancel</a></div>
      </form>
    </div>
    ${disclaimer(ANALYZER_NOTE)}
    ${footerLegal()}`;

  $('#upForm', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = $('#fileInput', root).files[0];
    if (!file) { toast('Choose a file first'); return; }
    if (file.size > 8 * 1024 * 1024) { toast('Files over 8 MB are too large for on-device storage in this version.'); return; }
    const d = readForm(root, fields);
    const rec = db.insert('documents', {
      name: file.name, size: file.size, mime: file.type,
      doc_type: d.doc_type, month_year: d.month_year, institution: d.institution,
      tags: (d.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      notes: d.notes, visibility: d.visibility || 'private',
      needs_review: true, analyzed: false,
    });
    try { await files.save(rec.id, file); } catch (err) { toast('Could not store the file on this device.'); db.hardRemove('documents', rec.id); return; }
    db.audit('document_upload', `${file.name} (${d.doc_type})`);
    toast('Uploaded — review it when ready');
    location.hash = `#/docs/view/${rec.id}`;
  });
}

/* ---------------- view + analyzer ---------------- */

export function viewDoc(root, id) {
  const d = db.get('documents', id);
  if (!d) { location.hash = '#/docs'; return; }
  const x = d.extracted || {};
  const aFields = ANALYZER_FIELDS[d.doc_type] || [];
  const suggestions = d.analyzed ? buildSuggestions(d, x) : [];
  const applied = new Set(d.applied_suggestions || []);

  root.innerHTML = `
    ${pageHead(d.name, `${d.doc_type}${d.institution ? ` · ${d.institution}` : ''}`)}
    <div class="card">
      <div class="flex">${visBadge(d.visibility)} ${d.needs_review ? '<span class="badge warn">Needs review</span>' : '<span class="badge good">Reviewed</span>'} ${d.analyzed ? '<span class="badge good">Analyzed</span>' : ''}</div>
      <p class="tiny muted mt1">Uploaded ${fmtDate(d.created_at)} · ${(d.size / 1024).toFixed(0)} KB${d.month_year ? ` · ${esc(d.month_year)}` : ''}</p>
      ${d.tags && d.tags.length ? `<p class="tiny mt1">${d.tags.map((t) => `<span class="badge gray">${esc(t)}</span>`).join(' ')}</p>` : ''}
      ${d.notes ? `<p class="tiny mt1">${esc(d.notes)}</p>` : ''}
      <div class="btn-row">
        <button class="btn secondary" id="dlBtn">⬇ Download</button>
        <button class="btn secondary" id="editBtn">Edit details</button>
        ${d.needs_review ? '<button class="btn" id="reviewedBtn">Mark reviewed</button>' : ''}
        <button class="btn danger" id="delBtn">Delete</button>
      </div>
    </div>

    ${aFields.length ? `
    <div class="card">
      <h3>Document Analyzer — ${esc(d.doc_type)}</h3>
      <p class="tiny muted">Enter what you see on the document. AI-assisted extraction will pre-fill these fields once the AI connector is enabled — you will always review before saving.</p>
      <form class="form-grid mt1" id="anForm">
        ${aFields.map((f) => fieldHTML(f, x)).join('')}
        <div class="span2"><button class="btn block" type="submit">Save analysis & see suggestions</button></div>
      </form>
      <div class="disclaimer">${esc(ANALYZER_NOTE)}</div>
    </div>` : ''}

    ${suggestions.length ? `
    <div class="card">
      <h3>Possible items found — review before saving</h3>
      <p class="tiny muted">Nothing is saved until you approve it.</p>
      <div class="rowlist mt1">
        ${suggestions.map((s) => `
          <div class="rowitem"><div class="grow"><div class="row-sub" style="font-size:.88rem;color:var(--text)">${esc(s.label)}</div></div>
            ${applied.has(s.id) ? '<span class="badge good">Saved</span>' : `<button class="btn small" data-sug="${esc(s.id)}">Save</button>`}
          </div>`).join('')}
      </div>
    </div>` : (d.analyzed ? '<div class="card"><p class="muted tiny">No suggested actions from this analysis. You can still link items manually from each module.</p></div>' : '')}
    ${footerLegal()}`;

  $('#dlBtn', root).addEventListener('click', async () => {
    const blob = await files.get(d.id);
    if (!blob) { toast('File data not found on this device.'); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = d.name; a.click();
    URL.revokeObjectURL(url);
  });

  $('#editBtn', root).addEventListener('click', () => {
    formModal({
      title: 'Edit document details',
      fields: [
        { name: 'doc_type', label: 'Document type', type: 'select', options: DOC_TYPES },
        { name: 'month_year', label: 'Month / year', type: 'text', half: true },
        { name: 'institution', label: 'Institution / employer', type: 'text', half: true },
        { ...VIS_FIELD },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ],
      initial: d,
      onSave(p) {
        if (p.visibility !== d.visibility) db.audit('document_sharing', `${d.name} visibility → ${p.visibility}`);
        db.update('documents', d.id, p); viewDoc(root, id);
      },
    });
  });

  const rb = $('#reviewedBtn', root);
  if (rb) rb.addEventListener('click', () => { db.update('documents', d.id, { needs_review: false }); db.insert('outcome_tracking', { kind: 'document_reviewed', label: `Reviewed: ${d.name}` }); viewDoc(root, id); });

  $('#delBtn', root).addEventListener('click', () => {
    confirmModal(`Delete "${d.name}"? The file is removed from this device.`, async () => {
      await files.remove(d.id);
      db.remove('documents', d.id);
      db.audit('document_deletion', d.name);
      toast('Document deleted');
      location.hash = '#/docs';
    });
  });

  const anForm = $('#anForm', root);
  if (anForm) anForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = readForm(anForm, aFields);
    db.update('documents', d.id, { extracted: data, analyzed: true });
    db.insert('extracted_items', { document_id: d.id, doc_type: d.doc_type, data });
    toast('Analysis saved — review the suggestions');
    viewDoc(root, id);
  });

  $$('[data-sug]', root).forEach((b) => b.addEventListener('click', () => {
    const s = suggestions.find((x2) => x2.id === b.dataset.sug);
    if (!s) return;
    s.apply();
    db.update('documents', d.id, { applied_suggestions: [...applied, s.id] });
    db.insert('document_action_suggestions', { document_id: d.id, suggestion: s.id, approved: true });
    toast('Saved — you approved it, so it is now in the app');
    viewDoc(root, id);
  }));
}
