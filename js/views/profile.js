/* Profile & Settings: account, household mode, Theme Studio, fonts,
   privacy, billing (Paddle placeholder), support profile, data controls. */

import { db, session, uid } from '../db.js';
import {
  $, $$, esc, toast, modal, formModal, confirmModal,
  pageHead, disclaimer, fmtDate, footerLegal, fieldHTML, readForm, money, MAIN_DISCLAIMER,
} from '../ui.js';
import { THEMES, MODES, FONTS, applyAppearance } from '../main.js';

export function render(root) {
  const u = session.user();
  const role = session.role();
  const items = [
    ['🎨', 'Theme Studio', 'Colors, dark modes, Midnight Gold', '#/profile/theme'],
    ['🔤', 'Font Settings', 'Pick a comfortable typeface', '#/profile/fonts'],
    ['👪', 'Household Mode', 'Share bills with your family', '#/profile/household'],
    ['🔐', 'Privacy Settings', 'Visibility defaults & audit log', '#/profile/privacy'],
    ['🪪', 'My Support Profile', 'Everything in one exportable view', '#/profile/support'],
    ['💳', 'Billing & Plan', 'Trial, subscription, refunds', '#/profile/billing'],
    ['📦', 'Data Export & Deletion', 'Your data is yours', '#/profile/data'],
    ['💬', 'Message the Founder', 'Tips, bugs, ideas', '#/founder'],
    ['📜', 'Legal Pages', 'Terms, privacy, disclaimers', '#/legalpages'],
  ];
  if (session.isAdmin()) items.push(['🛡️', 'Admin Dashboard', 'Moderation, messages, audit', '#/admin']);

  root.innerHTML = `
    ${pageHead('Profile & Settings', '')}
    <div class="card">
      <div class="card-row">
        <span style="font-size:2rem" aria-hidden="true">👤</span>
        <div class="grow">
          <strong>${esc(u.name)}</strong>
          <div class="tiny muted">${esc(u.email)} · ${esc(role)} account</div>
        </div>
        <button class="btn small secondary" id="editAcc">Edit</button>
      </div>
      <div class="btn-row"><button class="btn small ghost" id="logoutBtn">Log out</button></div>
    </div>
    <div class="rowlist">
      ${items.map(([i, t, s, href]) => `
        <a class="rowitem tappable" href="${href}" style="text-decoration:none">
          <span style="font-size:1.3rem" aria-hidden="true">${i}</span>
          <div class="grow"><div class="row-title">${t}</div><div class="row-sub">${s}</div></div>
          <span class="muted">›</span></a>`).join('')}
    </div>
    ${footerLegal()}`;

  $('#logoutBtn', root).addEventListener('click', () => { session.logout(); location.hash = '#/welcome'; });
  $('#editAcc', root).addEventListener('click', () => {
    formModal({
      title: 'Edit account',
      fields: [
        { name: 'name', label: 'Name', type: 'text', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true },
      ],
      initial: u,
      onSave(d) {
        db.raw().users.find((x) => x.id === u.id).name = d.name;
        db.raw().users.find((x) => x.id === u.id).email = d.email.toLowerCase();
        db.audit('account_update', 'Profile edited');
        toast('Account updated');
        render(root);
      },
    });
  });
}

/* ---------------- Theme Studio ---------------- */

export function themeStudio(root) {
  const current = db.setting('theme', 'clean-mono');
  const mode = db.setting('mode', 'light');

  root.innerHTML = `
    ${pageHead('Theme Studio', 'Make BudgetBloom feel like yours. Original themes only — preview before applying.')}
    <div class="section-title"><span>Themes</span></div>
    <div class="theme-grid">
      ${Object.entries(THEMES).map(([key, t]) => `
        <button class="theme-swatch ${key === current ? 'active' : ''}" data-theme="${key}">
          <div class="sw-top" style="background:${t.darkOnly ? t.bg : t.bg};color:${t.accent}">
            <span>${t.ico}</span>
            <span style="display:inline-block;width:28px;height:12px;border-radius:6px;background:${t.accent};margin-left:6px"></span>
            <span style="display:inline-block;width:16px;height:12px;border-radius:6px;background:${t.accent2};margin-left:3px"></span>
          </div>
          <div class="sw-name">${t.name}${t.darkOnly ? ' 🌙' : ''}</div>
        </button>`).join('')}
    </div>
    <div class="section-title"><span>Light & dark mode</span></div>
    <div class="tabs">
      ${Object.entries(MODES).map(([key, m]) => `<button data-mode="${key}" class="${key === mode ? 'active' : ''}">${m.name}</button>`).join('')}
    </div>
    <div class="section-title"><span>Accessibility</span></div>
    <div class="card">
      ${[
        ['high_contrast', 'High contrast', 'Stronger borders and text'],
        ['reduce_motion', 'Reduce motion', 'No animations'],
        ['simple_mode', 'Simple mode', 'One column, fewer decorations'],
      ].map(([k, l, s]) => `<div class="checkline">
        <input type="checkbox" id="acc_${k}" data-acc="${k}" ${db.setting(k, false) ? 'checked' : ''}>
        <label for="acc_${k}"><strong>${l}</strong><br><span class="tiny muted">${s}</span></label></div>`).join('')}
      <div class="field mt1"><label>Text size</label>
        <select id="textSize">
          ${[['0.9', 'Smaller'], ['1', 'Standard'], ['1.1', 'Larger'], ['1.25', 'Largest']].map(([v, l]) => `<option value="${v}" ${String(db.setting('text_size', 1)) === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select></div>
      <p class="tiny muted">Accessibility settings always win over decorative theme choices.</p>
    </div>
    <div class="card">
      <h3>Preview</h3>
      <div class="bestmove mt1"><div class="bm-label">⭐ Today's Best Move</div><h3>This is how cards look</h3><p>Numbers stay readable in every theme.</p></div>
      <div class="bignum">$1,234.56</div>
      <button class="btn mt1">Primary button</button>
    </div>
    ${footerLegal()}`;

  $$('[data-theme]', root).forEach((b) => b.addEventListener('click', () => {
    db.setSetting('theme', b.dataset.theme);
    if (THEMES[b.dataset.theme].darkOnly) db.setSetting('mode', 'midnight-gold');
    applyAppearance();
    themeStudio(root);
    toast(`Theme: ${THEMES[b.dataset.theme].name}`);
  }));
  $$('[data-mode]', root).forEach((b) => b.addEventListener('click', () => {
    db.setSetting('mode', b.dataset.mode);
    if (b.dataset.mode !== 'midnight-gold' && THEMES[db.setting('theme')].darkOnly) db.setSetting('theme', 'clean-mono');
    applyAppearance();
    themeStudio(root);
  }));
  $$('[data-acc]', root).forEach((c) => c.addEventListener('change', () => { db.setSetting(c.dataset.acc, c.checked); applyAppearance(); }));
  $('#textSize', root).addEventListener('change', (e) => { db.setSetting('text_size', parseFloat(e.target.value)); applyAppearance(); });
}

/* ---------------- Font Settings ---------------- */

export function fontSettings(root) {
  const current = db.setting('font', 'default');
  root.innerHTML = `
    ${pageHead('Font Settings', 'Open-source and system fonts only. Accessibility settings override hard-to-read choices.')}
    <div class="rowlist">
      ${Object.entries(FONTS).map(([key, f]) => `
        <button class="rowitem tappable" data-font="${key}" style="width:100%;text-align:left;${key === current ? 'border-color:var(--accent)' : ''}">
          <div class="grow">
            <div class="row-title" style="font-family:${f.stack}">${f.name}</div>
            <div class="row-sub" style="font-family:${f.stack}">Plan your money. Find support. 0123456789</div>
          </div>
          ${key === current ? '<span class="badge good">Active</span>' : ''}
        </button>`).join('')}
    </div>
    ${footerLegal()}`;
  $$('[data-font]', root).forEach((b) => b.addEventListener('click', () => {
    db.setSetting('font', b.dataset.font);
    applyAppearance();
    fontSettings(root);
  }));
}

/* ---------------- Household Mode ---------------- */

export function household(root) {
  const u = session.user();
  const hh = u.household_id ? db.raw().households.find((h) => h.id === u.household_id) : null;
  const members = hh ? db.raw().household_members.filter((m) => m.household_id === hh.id && !m.deleted_at) : [];
  const sharedBills = db.mine('bills').filter((b) => b.visibility === 'shared');
  const sharedTotal = sharedBills.reduce((t, b) => t + (Number(b.amount) || 0), 0);

  root.innerHTML = `
    ${pageHead('Household Mode', 'Coordinate shared bills, assignments, and goals — privately.')}
    ${hh ? `
      <div class="card">
        <h3>👪 ${esc(hh.name)}</h3>
        <p class="tiny muted">Household monthly shared bills: <strong>${money(sharedTotal)}</strong></p>
        <div class="section-title"><span>Members</span></div>
        <div class="rowlist">
          ${members.map((m) => `<div class="rowitem">
            <div class="grow"><div class="row-title">${esc(m.name)}</div><div class="row-sub">${esc(m.role)}${m.email ? ` · ${esc(m.email)}` : ''}</div></div>
            ${m.user_id !== u.id ? `<button class="btn small ghost" data-rm="${m.id}">Remove</button>` : '<span class="badge">You</span>'}
          </div>`).join('')}
        </div>
        <div class="btn-row"><button class="btn small" id="addMember">+ Add member</button></div>
        <p class="tiny muted mt1">Invites by email begin working when the backend and Resend connectors are live. For now, members added here can be assigned bills and see items you mark Shared.</p>
      </div>
      <div class="card">
        <h3>Who pays what (shared bills)</h3>
        ${sharedBills.length ? `<div class="rowlist mt1">${sharedBills.map((b) => `
          <div class="rowitem"><div class="grow"><div class="row-title">${esc(b.name)}</div>
          <div class="row-sub">${b.owner ? `Paid by ${esc(b.owner)}` : 'Unassigned'}</div></div>
          <div class="row-amt">${money(b.amount)}</div></div>`).join('')}</div>`
        : '<p class="muted tiny mt1">No shared bills yet. Edit a bill and set its visibility to Shared.</p>'}
        <div class="btn-row"><a class="btn small secondary" href="#/money/bills">Manage bills</a>
        <button class="btn small secondary" id="exportHh">🖨 Household report</button></div>
      </div>`
    : `
      <div class="card center" style="padding:2rem 1rem">
        <div style="font-size:2.5rem" aria-hidden="true">👪</div>
        <h3>Start a household</h3>
        <p class="muted tiny" style="max-width:38ch;margin:.5rem auto 1rem">Share chosen bills and calendar items with a partner or family. Everything stays private unless you mark it Shared. Eyes Only items always need extra confirmation.</p>
        <button class="btn" id="createHh">Create household</button>
      </div>`}
    ${disclaimer('Shared items are visible to household members. Private items are visible only to you. Eyes Only items require an extra confirmation. Family members only ever see what you choose to share.')}
    ${footerLegal()}`;

  const create = $('#createHh', root);
  if (create) create.addEventListener('click', () => {
    formModal({
      title: 'Create household',
      fields: [{ name: 'name', label: 'Household name', type: 'text', required: true, placeholder: 'e.g., The Rivera house' }],
      onSave(d) {
        const hh2 = { id: uid(), name: d.name, created_at: new Date().toISOString(), deleted_at: null };
        db.raw().households.push(hh2);
        db.raw().users.find((x) => x.id === u.id).household_id = hh2.id;
        db.raw().household_members.push({ id: uid(), household_id: hh2.id, user_id: u.id, name: u.name, email: u.email, role: 'Owner', created_at: new Date().toISOString(), deleted_at: null });
        db.audit('household_invite', `Household created: ${d.name}`);
        household(root);
      },
    });
  });

  const add = $('#addMember', root);
  if (add) add.addEventListener('click', () => {
    formModal({
      title: 'Add household member',
      fields: [
        { name: 'name', label: 'Name', type: 'text', required: true },
        { name: 'email', label: 'Email (for later invites)', type: 'email', half: true },
        { name: 'role', label: 'Role', type: 'select', half: true, options: ['Partner', 'Contributor', 'Viewer'] },
      ],
      onSave(d) {
        db.raw().household_members.push({ id: uid(), household_id: hh.id, user_id: null, ...d, created_at: new Date().toISOString(), deleted_at: null });
        db.audit('household_invite', `Member added: ${d.name} (${d.role})`);
        household(root);
      },
    });
  });

  $$('[data-rm]', root).forEach((b) => b.addEventListener('click', () => {
    confirmModal('Remove this member from the household?', () => {
      const m = db.raw().household_members.find((x) => x.id === b.dataset.rm);
      m.deleted_at = new Date().toISOString();
      household(root);
    });
  }));

  const exp = $('#exportHh', root);
  if (exp) exp.addEventListener('click', () => {
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>Household report</title>
      <style>body{font-family:Georgia,serif;max-width:680px;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px;text-align:left;font-size:.9rem}</style></head><body>
      <h1>${esc(hh.name)} — shared bills</h1>
      <table><tr><th>Bill</th><th>Amount</th><th>Paid by</th><th>Due</th></tr>
      ${sharedBills.map((b) => `<tr><td>${esc(b.name)}</td><td>${money(b.amount)}</td><td>${esc(b.owner || '—')}</td><td>${esc(b.due_date || '')}</td></tr>`).join('')}
      <tr><th>Total</th><th>${money(sharedTotal)}</th><th></th><th></th></tr></table>
      <p style="font-size:.75rem;color:#555">Prepared with BudgetBloom. © 2026 Aqila Serenity LLC.</p>
      <script>window.print()<\/script></body></html>`);
    w.document.close();
  });
}

/* ---------------- Privacy Settings ---------------- */

export function privacy(root) {
  const logs = db.raw().audit_logs.filter((l) => l.user_id === session.user().id).slice(-25).reverse();
  root.innerHTML = `
    ${pageHead('Privacy Settings', 'Private by default. You choose every share.')}
    <div class="card">
      <div class="field"><label>Default visibility for new items</label>
        <select id="defVis">
          <option value="private" ${db.setting('default_visibility', 'private') === 'private' ? 'selected' : ''}>🔐 Private — only me</option>
          <option value="shared" ${db.setting('default_visibility') === 'shared' ? 'selected' : ''}>👪 Shared with household</option>
        </select></div>
    </div>
    <div class="card">
      <h3>Our privacy commitments</h3>
      <ul class="tiny mt1" style="padding-left:1.2rem;line-height:1.8">
        <li>Budget data, documents, Workplace File, and Legacy Vault are private by default.</li>
        <li>We do not sell personal budget data, legal intake data, or uploaded document data.</li>
        <li>Employers never see employee legal activity.</li>
        <li>Businesses cannot see user budget data.</li>
        <li>Lawyers and providers only receive what you choose to share.</li>
        <li>Family members only see items you share.</li>
        <li>You can export your data and request deletion at any time.</li>
        <li>Sensitive actions are recorded in your audit log below.</li>
        <li>Sponsored listings are always labeled.</li>
      </ul>
    </div>
    <div class="card">
      <h3>Your audit log (latest 25)</h3>
      ${logs.length ? `<div class="tbl-wrap"><table class="tbl"><tr><th>When</th><th>Action</th><th>Detail</th></tr>
        ${logs.map((l) => `<tr><td class="nowrap">${fmtDate(l.created_at)}</td><td>${esc(l.action)}</td><td>${esc(l.detail)}</td></tr>`).join('')}</table></div>`
      : '<p class="muted tiny mt1">No sensitive actions logged yet.</p>'}
    </div>
    ${footerLegal()}`;
  $('#defVis', root).addEventListener('change', (e) => { db.setSetting('default_visibility', e.target.value); toast('Default saved'); });
}

/* ---------------- Billing ---------------- */

export function billing(root) {
  const u = session.user();
  const trialEnd = new Date(u.created_at);
  trialEnd.setDate(trialEnd.getDate() + 30);
  const free = db.all('free_access_manager').find((f) => f.email === u.email);

  root.innerHTML = `
    ${pageHead('Billing & Plan', 'No charges are active in this version. Payments launch with Paddle after core testing.')}
    <div class="card">
      <div class="card-label">Your plan</div>
      <div class="bignum" style="font-size:1.4rem">${free ? esc(free.plan_type) : '30-day free trial'}</div>
      <p class="subnum">${free ? `Free access${free.expires ? ` until ${fmtDate(free.expires)}` : ' — lifetime'}` : `Trial started ${fmtDate(u.created_at)} · billing would begin ${fmtDate(trialEnd.toISOString())}`}</p>
    </div>
    <div class="card">
      <h3>Pricing when billing launches</h3>
      <div class="rowlist mt1">
        <div class="rowitem"><div class="grow">Monthly</div><div class="row-amt">$29.99/mo + tax</div></div>
        <div class="rowitem"><div class="grow">Annual (40% off, pay in full)</div><div class="row-amt">$215.93/yr</div></div>
        <div class="rowitem"><div class="grow">Free trial</div><div class="row-amt">30 days</div></div>
        <div class="rowitem"><div class="grow">Money-back guarantee</div><div class="row-amt">30 days</div></div>
      </div>
      <p class="tiny muted mt1">Web purchases will be processed by Paddle as Merchant of Record. Invoices, renewal dates, cancellation, and refund requests will appear here. Native iOS/Android apps will follow Apple App Store and Google Play billing rules before in-app purchases are enabled.</p>
      <div class="btn-row">
        <button class="btn" disabled title="Payments not yet active">Subscribe (coming soon)</button>
        <a class="btn secondary" href="#/legalpages/subscription">Subscription Terms</a>
        <a class="btn secondary" href="#/legalpages/refunds">Refund Policy</a>
      </div>
    </div>
    ${footerLegal()}`;
}

/* ---------------- My Support Profile ---------------- */

export function supportProfile(root) {
  const u = session.user();
  const sections = [
    ['Payday schedule', db.mine('paydays').map((p) => `${p.source || 'Payday'} — ${p.date}`)],
    ['Bills', db.mine('bills').map((b) => `${b.name} — ${money(b.amount)}`)],
    ['Subscriptions', db.mine('subscriptions').map((s) => `${s.name} — ${money(s.amount)} (${s.status})`)],
    ['Household members', (u.household_id ? db.raw().household_members.filter((m) => m.household_id === u.household_id && !m.deleted_at) : []).map((m) => `${m.name} (${m.role})`)],
    ['Saved perks', db.mine('saved_perks').map((p) => `${p.name} — ${p.status}`)],
    ['Legal & attorney contacts', db.mine('legacy_contacts').filter((c) => ['Attorney contact', 'Trusted contact'].includes(c.role)).map((c) => `${c.name} (${c.role})`)],
    ['Consultation requests', db.mine('consultation_requests').map((c) => `${c.provider} — ${c.status}`)],
    ['Past outcomes', db.mine('outcome_tracking').slice(-10).map((o) => o.label)],
  ];

  root.innerHTML = `
    ${pageHead('My Support Profile', 'A user-controlled snapshot of your money, household, and support world.')}
    ${sections.map(([title, rows]) => `
      <div class="card"><h3>${title}</h3>
        ${rows.length ? `<ul class="tiny mt1" style="padding-left:1.2rem;line-height:1.7">${rows.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : '<p class="muted tiny mt1">Nothing here yet.</p>'}
      </div>`).join('')}
    <div class="btn-row">
      <a class="btn" href="#/profile/data">Export everything</a>
    </div>
    ${footerLegal()}`;
}

/* ---------------- Data export & deletion ---------------- */

export function dataControls(root) {
  root.innerHTML = `
    ${pageHead('Data Export & Deletion', 'Your data is yours — take it or remove it.')}
    <div class="card">
      <h3>📦 Export my data</h3>
      <p class="tiny muted mt1">Download everything you have entered as a JSON file. Uploaded document files download individually from each document page.</p>
      <div class="btn-row"><button class="btn" id="exportBtn">Download my data (JSON)</button></div>
    </div>
    <div class="card">
      <h3>🗑️ Delete my account data</h3>
      <p class="tiny muted mt1">Removes your account and all records you created from this device. Where the law requires certain records to be retained, retention follows the Privacy Notice and Data Deletion Policy.</p>
      <div class="btn-row"><button class="btn danger" id="deleteBtn">Delete my account & data</button></div>
    </div>
    ${footerLegal()}`;

  $('#exportBtn', root).addEventListener('click', () => {
    const data = db.exportUserData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `budgetbloom-export-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    toast('Export downloaded');
  });

  $('#deleteBtn', root).addEventListener('click', () => {
    confirmModal('Delete your account and all data you created? This cannot be undone on this device.', () => {
      db.deleteUserData();
      toast('Your data has been deleted.');
      location.hash = '#/welcome';
    }, { yesLabel: 'Yes, delete everything' });
  });
}
