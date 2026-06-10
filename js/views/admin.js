/* Admin / Founder dashboard — founder inbox, provider moderation,
   sponsored listing manager, free access manager, official source
   watcher, audit logs, app health. Admin has NO access to users'
   private documents, Workplace Files, or Legacy Vault content. */

import { db, session } from '../db.js';
import {
  $, $$, esc, toast, formModal, confirmModal, modal,
  pageHead, disclaimer, fmtDate, footerLegal, statusBadge,
} from '../ui.js';

const TRUST_LABELS = ['Basic Listing', 'Claimed', 'Contact Checked', 'License Link Added', 'Locally Reviewed', 'Sponsored', 'Updated Recently'];
const MSG_STATUSES = ['New', 'Reviewing', 'Planned', 'Fixed', 'Closed'];
const PLAN_TYPES = ['Free Trial', 'Free Access', 'Founder Gift', 'Partner Access', 'Family Access', 'Lifetime Access', 'Staff Access', 'Testing Account'];

export function render(root, _, tab = 'inbox') {
  if (!session.isAdmin()) {
    root.innerHTML = `${pageHead('Admin', '')}<div class="card"><p>This area is for admins only.</p></div>${footerLegal()}`;
    return;
  }
  const tabs = [['inbox', '💬 Founder inbox'], ['providers', '🤝 Providers'], ['reports', '🚩 Reports'], ['free', '🎟️ Free access'], ['watcher', '🔭 Source watcher'], ['audit', '📋 Audit log'], ['health', '📈 Health']];

  root.innerHTML = `
    ${pageHead('Admin Dashboard', `Signed in as ${esc(session.user().name)} (${esc(session.role())}).`)}
    <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'active' : ''}">${l}</button>`).join('')}</div>
    <div id="adminBody"></div>
    ${disclaimer('Admins do not have normal access to users’ private documents, Workplace Files, or Legacy Vault content. Emergency vault access requires a user-approved workflow or legal process and is fully audit-logged.')}
    ${footerLegal()}`;

  $$('[data-tab]', root).forEach((b) => b.addEventListener('click', () => render(root, _, b.dataset.tab)));
  const body = $('#adminBody', root);
  ({ inbox, providers, reports, free, watcher, audit, health })[tab](body, () => render(root, _, tab));
}

/* ---------------- founder inbox ---------------- */

function inbox(body, refresh) {
  const msgs = db.all('founder_messages').sort((a, b) => b.created_at.localeCompare(a.created_at));
  body.innerHTML = msgs.length ? msgs.map((m) => `
    <div class="card">
      <div class="spread"><h3>${esc(m.subject)}</h3>${statusBadge(m.status)}</div>
      <p class="tiny muted">${esc(m.category)} · ${esc(m.name)} &lt;${esc(m.email)}&gt; · ${fmtDate(m.created_at)}${m.has_screenshot ? ' · 📎 screenshot' : ''}</p>
      <p class="tiny mt1">${esc(m.message)}</p>
      ${m.admin_notes ? `<p class="tiny mt1"><strong>Admin notes:</strong> ${esc(m.admin_notes)}</p>` : ''}
      <div class="btn-row">
        <select class="btn small secondary" data-st="${m.id}" style="appearance:auto" aria-label="Message status">
          ${MSG_STATUSES.map((s) => `<option ${s === m.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <button class="btn small secondary" data-note="${m.id}">Add note</button>
      </div>
    </div>`).join('') : '<div class="card"><p class="muted tiny">No founder messages yet.</p></div>';

  $$('select[data-st]', body).forEach((s) => s.addEventListener('change', () => { db.update('founder_messages', s.dataset.st, { status: s.value }); refresh(); }));
  $$('[data-note]', body).forEach((b) => b.addEventListener('click', () => {
    const m = db.get('founder_messages', b.dataset.note);
    formModal({
      title: 'Admin note / reply',
      fields: [{ name: 'admin_notes', label: 'Note (visible to the user)', type: 'textarea', required: true }],
      initial: m,
      onSave(d) { db.update('founder_messages', m.id, d); refresh(); },
    });
  }));
}

/* ---------------- providers (approvals + live listing management) ---------------- */

function providers(body, refresh) {
  const pending = db.all('provider_approvals').filter((p) => p.status === 'Pending review');
  const live = db.all('provider_listings');
  body.innerHTML = `
    <div class="section-title"><span>Pending applications (${pending.length})</span></div>
    ${pending.length ? pending.map((p) => `
      <div class="card">
        <h3>${esc(p.name)}</h3>
        <p class="tiny muted">${esc(p.kind)} · ${esc(p.category)} · ${esc(p.city || '')} · ${esc(p.contact || '')}</p>
        <p class="tiny mt1">${esc(p.desc)}</p>
        <div class="btn-row">
          <button class="btn small" data-approve="${p.id}">Approve & publish</button>
          <button class="btn small danger" data-reject="${p.id}">Reject</button>
        </div>
      </div>`).join('') : '<div class="card"><p class="muted tiny">No pending applications.</p></div>'}
    <div class="section-title"><span>Live listings (${live.length})</span></div>
    ${live.map((p) => `
      <div class="card">
        <div class="spread"><h3>${esc(p.name)}</h3>
          <span>${p.sponsored ? '<span class="badge sponsored">Sponsored</span>' : ''}</span></div>
        <p class="tiny muted">${esc(p.kind)} · ${esc(p.category)} · ${(p.trust || []).map((t) => `<span class="badge gray">${esc(t)}</span>`).join(' ')}</p>
        <div class="btn-row">
          <button class="btn small secondary" data-labels="${p.id}">Trust labels</button>
          <button class="btn small secondary" data-sponsor="${p.id}">${p.sponsored ? 'Remove sponsored' : 'Mark sponsored'}</button>
          <button class="btn small danger" data-unlist="${p.id}">Unlist</button>
        </div>
      </div>`).join('')}`;

  $$('[data-approve]', body).forEach((b) => b.addEventListener('click', () => {
    const a = db.get('provider_approvals', b.dataset.approve);
    db.insert('provider_listings', {
      kind: a.kind, name: a.name, category: a.category, area: a.area, city: a.city,
      service_area: a.service_area, languages: a.languages, website: a.website, pricing: a.pricing,
      license_url: a.license_url, discounts: a.discounts || [], desc: a.desc,
      free_consult: false, remote: false, sponsored: false,
      trust: ['Basic Listing', 'Claimed'], status: 'approved', visibility: 'public',
    });
    db.update('provider_approvals', a.id, { status: 'Approved' });
    db.audit('provider_listing_approval', `Approved: ${a.name}`);
    toast('Listing published');
    refresh();
  }));
  $$('[data-reject]', body).forEach((b) => b.addEventListener('click', () => {
    db.update('provider_approvals', b.dataset.reject, { status: 'Rejected' });
    refresh();
  }));
  $$('[data-labels]', body).forEach((b) => b.addEventListener('click', () => {
    const p = db.get('provider_listings', b.dataset.labels);
    modal({
      title: `Trust labels — ${p.name}`,
      body: TRUST_LABELS.map((t, i) => `<div class="checkline">
        <input type="checkbox" id="tl${i}" data-l="${esc(t)}" ${(p.trust || []).includes(t) ? 'checked' : ''}>
        <label for="tl${i}">${t}</label></div>`).join('') + '<div class="btn-row"><button class="btn" data-save>Save labels</button></div>',
      onMount(mb, close) {
        mb.querySelector('[data-save]').addEventListener('click', () => {
          const trust = $$('input[data-l]', mb).filter((c) => c.checked).map((c) => c.dataset.l);
          db.update('provider_listings', p.id, { trust, sponsored: trust.includes('Sponsored') });
          db.audit('sponsored_listing_update', `${p.name}: ${trust.join(', ')}`);
          close(); refresh();
        });
      },
    });
  }));
  $$('[data-sponsor]', body).forEach((b) => b.addEventListener('click', () => {
    const p = db.get('provider_listings', b.dataset.sponsor);
    const sponsored = !p.sponsored;
    const trust = new Set(p.trust || []);
    sponsored ? trust.add('Sponsored') : trust.delete('Sponsored');
    db.update('provider_listings', p.id, { sponsored, trust: [...trust] });
    db.audit('sponsored_listing_update', `${p.name}: sponsored=${sponsored}`);
    refresh();
  }));
  $$('[data-unlist]', body).forEach((b) => b.addEventListener('click', () => {
    confirmModal('Unlist this provider? It disappears from Connect and the Legal finder.', () => {
      db.remove('provider_listings', b.dataset.unlist);
      db.audit('listing_moderation', `Unlisted ${b.dataset.unlist}`);
      refresh();
    });
  }));
}

/* ---------------- reported listings ---------------- */

function reports(body, refresh) {
  const list = db.all('report_listing_requests').sort((a, b) => b.created_at.localeCompare(a.created_at));
  body.innerHTML = list.length ? list.map((r) => `
    <div class="card">
      <div class="spread"><h3>${esc(r.provider)}</h3>${statusBadge(r.status)}</div>
      <p class="tiny muted">${esc(r.reason)} · ${fmtDate(r.created_at)}</p>
      ${r.detail ? `<p class="tiny mt1">${esc(r.detail)}</p>` : ''}
      <div class="btn-row">
        <button class="btn small secondary" data-resolve="${r.id}">Mark resolved</button>
        <button class="btn small danger" data-unlist2="${r.listing_id}">Unlist provider</button>
      </div>
    </div>`).join('') : '<div class="card"><p class="muted tiny">No reported listings.</p></div>';

  $$('[data-resolve]', body).forEach((b) => b.addEventListener('click', () => { db.update('report_listing_requests', b.dataset.resolve, { status: 'Closed' }); refresh(); }));
  $$('[data-unlist2]', body).forEach((b) => b.addEventListener('click', () => {
    confirmModal('Unlist the reported provider?', () => { db.remove('provider_listings', b.dataset.unlist2); db.audit('listing_moderation', `Unlisted after report`); refresh(); });
  }));
}

/* ---------------- free access manager ---------------- */

function free(body, refresh) {
  const rows = db.all('free_access_manager');
  body.innerHTML = `
    <div class="btn-row" style="margin-top:0"><button class="btn" id="addFree">+ Grant free access</button></div>
    ${rows.length ? `<div class="card"><div class="tbl-wrap"><table class="tbl">
      <tr><th>Name</th><th>Email</th><th>Plan</th><th>Reason</th><th>Expires</th><th></th></tr>
      ${rows.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.email)}</td><td>${esc(r.plan_type)}</td><td>${esc(r.reason || '')}</td>
        <td>${r.expires ? fmtDate(r.expires) : 'Lifetime'}</td>
        <td><button class="btn small ghost" data-rmfree="${r.id}">Revoke</button></td></tr>`).join('')}
    </table></div></div>` : '<div class="card"><p class="muted tiny">No free access grants yet. All changes are audit-logged.</p></div>'}`;

  $('#addFree', body).addEventListener('click', () => {
    formModal({
      title: 'Grant free access',
      fields: [
        { name: 'name', label: 'Name', type: 'text', required: true, half: true },
        { name: 'email', label: 'Email', type: 'email', required: true, half: true },
        { name: 'plan_type', label: 'Plan type', type: 'select', options: PLAN_TYPES, half: true },
        { name: 'expires', label: 'Expiration (blank = lifetime)', type: 'date', half: true },
        { name: 'reason', label: 'Reason', type: 'text' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ],
      onSave(d) {
        db.insert('free_access_manager', { ...d, email: d.email.toLowerCase(), granted_by: session.user().email });
        db.audit('free_access_change', `Granted ${d.plan_type} to ${d.email}`);
        refresh();
      },
    });
  });
  $$('[data-rmfree]', body).forEach((b) => b.addEventListener('click', () => {
    confirmModal('Revoke this free access grant?', () => {
      const r = db.get('free_access_manager', b.dataset.rmfree);
      db.remove('free_access_manager', r.id);
      db.audit('free_access_change', `Revoked free access for ${r.email}`);
      refresh();
    });
  }));
}

/* ---------------- official source watcher ---------------- */

function watcher(body, refresh) {
  const items = db.all('official_source_watcher');
  const links = db.all('official_links');
  const perks = db.all('perks_catalog');
  body.innerHTML = `
    <div class="card">
      <h3>Sources under watch</h3>
      <p class="tiny muted mt1">Federal holidays are computed automatically. Benefit programs (${perks.length}) and agency links (${links.length}) below are published; log a review when you re-verify a source. AI may assist with monitoring later, but nothing publishes without admin review.</p>
      <div class="btn-row"><button class="btn small" id="logCheck">+ Log a source review</button></div>
    </div>
    ${items.length ? `<div class="card"><div class="tbl-wrap"><table class="tbl">
      <tr><th>Date</th><th>Source</th><th>Finding</th><th>Action</th></tr>
      ${items.slice().reverse().map((i) => `<tr><td class="nowrap">${fmtDate(i.created_at)}</td><td>${esc(i.source)}</td><td>${esc(i.finding)}</td><td>${esc(i.action)}</td></tr>`).join('')}
    </table></div></div>` : ''}`;

  $('#logCheck', body).addEventListener('click', () => {
    formModal({
      title: 'Log source review',
      fields: [
        { name: 'source', label: 'Source checked', type: 'text', required: true, placeholder: 'e.g., LIHEAP program page' },
        { name: 'finding', label: 'Finding', type: 'select', options: ['Still accurate', 'Needs update', 'Link broken', 'Program expired'] },
        { name: 'action', label: 'Action taken', type: 'text', placeholder: 'e.g., Updated link after review' },
      ],
      onSave(d) { db.insert('official_source_watcher', d); refresh(); },
    });
  });
}

/* ---------------- audit + health ---------------- */

function audit(body) {
  const logs = db.raw().audit_logs.slice(-100).reverse();
  body.innerHTML = `<div class="card"><div class="tbl-wrap"><table class="tbl">
    <tr><th>When</th><th>User</th><th>Action</th><th>Detail</th></tr>
    ${logs.map((l) => {
      const u = db.raw().users.find((x) => x.id === l.user_id);
      return `<tr><td class="nowrap">${fmtDate(l.created_at)}</td><td>${esc(u ? u.email : '—')}</td><td>${esc(l.action)}</td><td>${esc(l.detail)}</td></tr>`;
    }).join('')}
  </table></div></div>`;
}

function health(body) {
  const s = db.raw();
  const counts = [
    ['Users', s.users.filter((u) => !u.deleted_at).length],
    ['Bills', s.bills.filter((r) => !r.deleted_at).length],
    ['Subscriptions', s.subscriptions.filter((r) => !r.deleted_at).length],
    ['Documents', s.documents.filter((r) => !r.deleted_at).length],
    ['Saved perks', s.saved_perks.filter((r) => !r.deleted_at).length],
    ['Action plans', s.action_plans.filter((r) => !r.deleted_at).length],
    ['Provider listings', s.provider_listings.filter((r) => !r.deleted_at).length],
    ['Founder messages', s.founder_messages.filter((r) => !r.deleted_at).length],
    ['Consultation requests', s.consultation_requests.filter((r) => !r.deleted_at).length],
    ['Audit log entries', s.audit_logs.length],
  ];
  body.innerHTML = `<div class="grid-2">
    ${counts.map(([l, n]) => `<div class="card"><div class="card-label">${l}</div><div class="bignum" style="font-size:1.6rem">${n}</div></div>`).join('')}
  </div>
  <p class="tiny muted mt2">Counts reflect this device's local database. Fleet-wide metrics arrive with the backend.</p>`;
}
