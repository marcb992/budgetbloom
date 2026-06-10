/* Legal module — education and organization only. Not legal advice.
   Workplace File is private by default; employers never see it;
   lawyers only receive what the user chooses to share. */

import { db, session } from '../db.js';
import {
  $, $$, esc, toast, modal, formModal, confirmModal,
  pageHead, empty, disclaimer, fmtDate, fmtDateShort, todayISO, footerLegal, fieldHTML, readForm, statusBadge,
} from '../ui.js';
import { LEGAL_CATEGORIES } from '../seed.js';

const LEGAL_DISCLAIMER = 'Information in the Legal section is for general education and organization only. It is not legal advice and does not create an attorney-client relationship. Only a licensed attorney can give legal advice about a specific situation.';

export function dashboard(root) {
  const wf = db.mine('workplace_files')[0];
  const incidents = db.mine('workplace_incidents');

  root.innerHTML = `
    ${pageHead('Legal', 'Organize workplace concerns and find resources — calmly and privately.')}
    <div class="disclaimer">${esc(LEGAL_DISCLAIMER)}</div>
    <div class="rowlist">
      <a class="rowitem tappable" href="#/legal/workplace" style="text-decoration:none">
        <span style="font-size:1.4rem" aria-hidden="true">📋</span>
        <div class="grow"><div class="row-title">Workplace File</div>
        <div class="row-sub">${wf ? `${incidents.length} timeline entr${incidents.length === 1 ? 'y' : 'ies'} · private` : 'Organize your concern before contacting anyone'}</div></div>
        <span class="muted">›</span></a>
      <a class="rowitem tappable" href="#/legal/finder" style="text-decoration:none">
        <span style="font-size:1.4rem" aria-hidden="true">🔎</span>
        <div class="grow"><div class="row-title">Legal Help Finder</div>
        <div class="row-sub">Local lawyers, legal aid, and worker-rights nonprofits</div></div>
        <span class="muted">›</span></a>
      <a class="rowitem tappable" href="#/legal/agencies" style="text-decoration:none">
        <span style="font-size:1.4rem" aria-hidden="true">🏛️</span>
        <div class="grow"><div class="row-title">Official Agency Resources</div>
        <div class="row-sub">Government complaint and information links</div></div>
        <span class="muted">›</span></a>
    </div>
    <div class="section-title"><span>Common workplace concerns</span></div>
    ${LEGAL_CATEGORIES.map((c) => `
      <div class="card">
        <h3>${esc(c.name)}</h3>
        <p class="tiny muted mt1">${esc(c.blurb)}</p>
        <div class="btn-row">
          <a class="btn small" href="#/legal/workplace">Start organizing</a>
          <a class="btn small secondary" href="#/legal/finder">Find help</a>
        </div>
      </div>`).join('')}
    ${disclaimer('Your Workplace File and legal activity are private. Employers never see them. BudgetBloom does not determine whether you have a legal case and never guarantees outcomes.')}
    ${footerLegal()}`;
}

/* ---------------- Workplace File ---------------- */

const WF_FIELDS = [
  { name: 'employer', label: 'Employer name', type: 'text', half: true },
  { name: 'location', label: 'Work location', type: 'text', half: true },
  { name: 'job_title', label: 'Job title', type: 'text', half: true },
  { name: 'managers', label: 'Manager name(s)', type: 'text', half: true },
  { name: 'hr_contacts', label: 'HR contact(s)', type: 'text', half: true },
  { name: 'category', label: 'Main concern', type: 'select', half: true, options: LEGAL_CATEGORIES.map((c) => c.name) },
  { name: 'desired_outcome', label: 'What outcome would you like?', type: 'textarea', help: 'In your own words. This helps you explain your goal to anyone you contact.' },
  { name: 'witnesses', label: 'Witness names', type: 'text' },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

export function workplaceFile(root) {
  const wf = db.mine('workplace_files')[0];
  const incidents = db.mine('workplace_incidents').sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const docs = db.mine('documents').filter((d) => ['Pay stub', 'Employer letter', 'Legal document'].includes(d.doc_type));

  root.innerHTML = `
    ${pageHead('Workplace File', 'A private, dated record of your workplace concern. You control every share.')}
    <div class="disclaimer">${esc(LEGAL_DISCLAIMER)} Your Workplace File is private by default — employers never see it, and lawyers only see what you choose to share.</div>
    ${wf ? `
      <div class="card">
        <div class="spread"><h3>${esc(wf.employer || 'My workplace concern')}</h3><span class="badge gray">🔐 Private</span></div>
        <p class="tiny muted">${esc(wf.job_title || '')}${wf.location ? ` · ${esc(wf.location)}` : ''}${wf.category ? ` · ${esc(wf.category)}` : ''}</p>
        ${wf.desired_outcome ? `<p class="tiny mt1"><strong>Desired outcome:</strong> ${esc(wf.desired_outcome)}</p>` : ''}
        <div class="btn-row">
          <button class="btn small secondary" id="editWf">Edit details</button>
          <button class="btn small" id="exportWf">🖨 Export report</button>
        </div>
      </div>
      <div class="section-title"><span>Incident timeline (${incidents.length})</span></div>
      ${incidents.length ? `<div class="rowlist">${incidents.map((i) => `
        <div class="rowitem tappable" data-inc="${i.id}">
          <div class="grow"><div class="row-title">${esc(i.summary)}</div>
          <div class="row-sub">${fmtDate(i.date)}${i.category ? ` · ${esc(i.category)}` : ''}</div></div>
          <span class="muted">›</span></div>`).join('')}</div>`
      : '<div class="card"><p class="muted tiny">No timeline entries yet. Add what happened, with dates — small details fade fast.</p></div>'}
      <div class="btn-row"><button class="btn" id="addInc">+ Add timeline entry</button></div>
      <div class="section-title"><span>Related documents</span><a href="#/docs/upload">Upload</a></div>
      ${docs.length ? `<div class="rowlist">${docs.map((d) => `
        <a class="rowitem tappable" href="#/docs/view/${d.id}" style="text-decoration:none">
          <span aria-hidden="true">📄</span><div class="grow"><div class="row-title">${esc(d.name)}</div>
          <div class="row-sub">${esc(d.doc_type)}</div></div></a>`).join('')}</div>`
      : '<div class="card"><p class="muted tiny">Pay stubs, schedules, written warnings, texts, emails, photos — upload anything relevant in Documents and tag it.</p></div>'}
      <div class="btn-row"><a class="btn secondary" href="#/legal/finder">Find legal help</a></div>`
    : `
      ${empty('📋', 'Start your Workplace File', 'Putting dates, names, documents, and your goal in one private place makes any later conversation easier.')}
      <div class="btn-row"><button class="btn block" id="startWf">Start my Workplace File</button></div>`}
    ${footerLegal()}`;

  const start = $('#startWf', root);
  if (start) start.addEventListener('click', () => {
    formModal({
      title: 'Start Workplace File', fields: WF_FIELDS,
      onSave(d) { db.insert('workplace_files', { ...d, visibility: 'private' }); db.audit('workplace_file', 'Created workplace file'); toast('Workplace File created — private to you'); workplaceFile(root); },
    });
  });

  const edit = $('#editWf', root);
  if (edit) edit.addEventListener('click', () => {
    formModal({ title: 'Edit Workplace File', fields: WF_FIELDS, initial: wf, onSave(d) { db.update('workplace_files', wf.id, d); workplaceFile(root); } });
  });

  const addInc = $('#addInc', root);
  if (addInc) addInc.addEventListener('click', () => {
    formModal({
      title: 'Add timeline entry',
      fields: [
        { name: 'date', label: 'Date of incident', type: 'date', required: true, value: todayISO(), half: true },
        { name: 'category', label: 'Concern type', type: 'select', half: true, options: LEGAL_CATEGORIES.map((c) => c.name) },
        { name: 'summary', label: 'What happened (facts, in your words)', type: 'textarea', required: true },
        { name: 'witnesses', label: 'Who was present', type: 'text' },
      ],
      onSave(d) { db.insert('workplace_incidents', { ...d, visibility: 'private' }); toast('Timeline entry added'); workplaceFile(root); },
    });
  });

  $$('[data-inc]', root).forEach((row) => row.addEventListener('click', () => {
    const i = db.get('workplace_incidents', row.dataset.inc);
    modal({
      title: fmtDate(i.date),
      body: `<p>${esc(i.summary)}</p>
        ${i.witnesses ? `<p class="tiny muted mt1">Present: ${esc(i.witnesses)}</p>` : ''}
        <div class="btn-row"><button class="btn danger" data-del>Delete entry</button></div>`,
      onMount(body, close) {
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal('Delete this timeline entry?', () => { db.remove('workplace_incidents', i.id); workplaceFile(root); });
        });
      },
    });
  }));

  const exp = $('#exportWf', root);
  if (exp) exp.addEventListener('click', () => {
    db.audit('workplace_file_sharing', 'User exported workplace file report');
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>Workplace File — private report</title>
      <style>body{font-family:Georgia,serif;max-width:700px;margin:2rem auto;padding:0 1rem;color:#111}h1{font-size:1.4rem}h2{font-size:1.05rem;margin-top:1.5rem}td,th{border:1px solid #999;padding:6px;text-align:left;font-size:.9rem}table{border-collapse:collapse;width:100%}p.fine{font-size:.75rem;color:#555}</style></head><body>
      <h1>Workplace File — Private Report</h1>
      <p class="fine">Prepared by the user with BudgetBloom on ${fmtDate(todayISO())}. For the user's own records. This document is not legal advice and does not create an attorney-client relationship.</p>
      <h2>Details</h2>
      <table>${['employer', 'location', 'job_title', 'managers', 'hr_contacts', 'category', 'witnesses'].map((k) => `<tr><th>${k.replace('_', ' ')}</th><td>${esc(wf[k] || '')}</td></tr>`).join('')}</table>
      ${wf.desired_outcome ? `<h2>Desired outcome</h2><p>${esc(wf.desired_outcome)}</p>` : ''}
      <h2>Incident timeline</h2>
      <table><tr><th>Date</th><th>Type</th><th>What happened</th><th>Present</th></tr>
      ${incidents.map((i) => `<tr><td>${fmtDate(i.date)}</td><td>${esc(i.category || '')}</td><td>${esc(i.summary)}</td><td>${esc(i.witnesses || '')}</td></tr>`).join('')}</table>
      ${wf.notes ? `<h2>Notes</h2><p>${esc(wf.notes)}</p>` : ''}
      <p class="fine">© 2026 Aqila Serenity LLC. BudgetBloom is not a law firm or legal service.</p>
      <script>window.print()<\/script></body></html>`);
    w.document.close();
  });
}

/* ---------------- Legal Help Finder ---------------- */

const FINDER_ORDER = { Local: 0, Regional: 1, County: 1, State: 2, Nationwide: 3 };

export function helpFinder(root, _, kindFilter = 'all') {
  let listings = db.all('provider_listings').filter((p) => ['lawyer', 'nonprofit'].includes(p.kind) && p.status === 'approved');
  if (kindFilter === 'lawyers') listings = listings.filter((p) => p.kind === 'lawyer');
  if (kindFilter === 'aid') listings = listings.filter((p) => p.kind === 'nonprofit');
  listings.sort((a, b) => (FINDER_ORDER[a.service_area] ?? 9) - (FINDER_ORDER[b.service_area] ?? 9) || (a.sponsored === b.sponsored ? 0 : a.sponsored ? 1 : -1));

  root.innerHTML = `
    ${pageHead('Legal Help Finder', 'Local employment lawyers first, then regional lawyers, legal aid, worker-rights nonprofits, and official agencies.')}
    <div class="disclaimer">${esc(LEGAL_DISCLAIMER)} BudgetBloom does not guarantee lawyer quality, pricing, availability, results, or outcomes. Verify licensing before hiring — sponsored listings are always labeled.</div>
    <div class="tabs">
      ${[['all', 'All'], ['lawyers', 'Lawyers'], ['aid', 'Legal aid & nonprofits']].map(([k, l]) => `<button data-k="${k}" class="${kindFilter === k ? 'active' : ''}">${l}</button>`).join('')}
      <button data-agencies>Official agencies</button>
    </div>
    ${listings.map((p) => `
      <div class="card">
        <div class="spread"><h3>${esc(p.name)}</h3>
          <span>${p.sponsored ? '<span class="badge sponsored">Sponsored</span>' : ''} <span class="badge gray">${esc(p.service_area)}</span></span></div>
        <p class="tiny muted">${esc(p.area)} · ${esc(p.city)} · ${esc(p.languages)}</p>
        <p class="tiny mt1">${esc(p.desc)}</p>
        <p class="tiny mt1">
          ${p.free_consult ? '<span class="badge good">Free consultation</span>' : ''}
          ${p.remote ? '<span class="badge">Remote available</span>' : ''}
          ${(p.trust || []).map((t) => `<span class="badge gray">${esc(t)}</span>`).join(' ')}
        </p>
        <div class="btn-row">
          <button class="btn small" data-consult="${p.id}">Request consultation</button>
          <a class="btn small secondary" href="#/connect/view/${p.id}">Full profile</a>
          <button class="btn small ghost" data-report="${p.id}">Report listing</button>
        </div>
      </div>`).join('')}
    ${footerLegal()}`;

  $$('[data-k]', root).forEach((b) => b.addEventListener('click', () => helpFinder(root, _, b.dataset.k)));
  root.querySelector('[data-agencies]').addEventListener('click', () => { location.hash = '#/legal/agencies'; });
  $$('[data-consult]', root).forEach((b) => b.addEventListener('click', () => consultForm(b.dataset.consult, () => helpFinder(root, _, kindFilter))));
  $$('[data-report]', root).forEach((b) => b.addEventListener('click', () => reportListing(b.dataset.report)));
}

export function consultForm(listingId, after) {
  const p = db.get('provider_listings', listingId);
  formModal({
    title: `Request consultation — ${p.name}`,
    fields: [
      { name: 'name', label: 'Your name', type: 'text', required: true, value: session.user().name },
      { name: 'contact', label: 'Email or phone', type: 'text', required: true, value: session.user().email },
      { name: 'topic', label: 'Concern type', type: 'select', options: LEGAL_CATEGORIES.map((c) => c.name) },
      { name: 'share_wf', label: 'Include a copy of my Workplace File summary (only if I confirm)', type: 'checkbox' },
      { name: 'message', label: 'Brief message (no need for full details yet)', type: 'textarea' },
    ],
    footnote: 'This sends a request only. It does not create an attorney-client relationship, and the provider decides whether to respond. You control what is shared — nothing from your Workplace File is included unless you check the box.',
    onSave(d) {
      db.insert('consultation_requests', { listing_id: p.id, provider: p.name, ...d, status: 'New' });
      if (d.share_wf) db.audit('workplace_file_sharing', `User chose to share workplace summary with ${p.name}`);
      db.insert('outcome_tracking', { kind: 'consultation_requested', label: `Consultation requested: ${p.name}` });
      toast('Request saved. Email delivery starts when the Resend connector is live.');
      if (after) after();
    },
  });
}

export function reportListing(listingId) {
  const p = db.get('provider_listings', listingId);
  formModal({
    title: `Report listing — ${p.name}`,
    fields: [
      { name: 'reason', label: 'What is wrong?', type: 'select', options: ['Inaccurate information', 'Suspicious or scam-like', 'Abusive behavior', 'Out of business', 'Wrong category', 'Other'] },
      { name: 'detail', label: 'Details', type: 'textarea' },
    ],
    onSave(d) {
      db.insert('report_listing_requests', { listing_id: p.id, provider: p.name, ...d, status: 'New' });
      toast('Thanks — an admin will review this listing.');
    },
  });
}

/* ---------------- Official agencies ---------------- */

export function agencies(root) {
  const links = db.all('official_links');
  root.innerHTML = `
    ${pageHead('Official Agency Resources', 'Government information and complaint resources. Free to use.')}
    ${links.map((l) => `
      <div class="card">
        <h3>${esc(l.name)}</h3>
        <p class="tiny muted">${esc(l.topic)}</p>
        <p class="tiny mt1">${esc(l.desc)}</p>
        <div class="btn-row"><a class="btn small secondary" href="${esc(l.url)}" target="_blank" rel="noopener">Official site ↗</a></div>
      </div>`).join('')}
    ${disclaimer(LEGAL_DISCLAIMER + ' BudgetBloom is not a government agency and is not affiliated with the agencies listed.')}
    ${footerLegal()}`;
}
