/* Connect module — local service directory: businesses, lawyers,
   nonprofits. Sponsored placements are always labeled. Listings are
   independent third parties; quality is never guaranteed. */

import { db, session } from '../db.js';
import {
  $, $$, esc, toast, formModal, pageHead, empty, disclaimer,
  fmtDateShort, footerLegal, statusBadge,
} from '../ui.js';
import { consultForm, reportListing } from './legal.js';

const CONNECT_DISCLAIMER = 'Business listings may include paid placements. Sponsored listings are always labeled. BudgetBloom does not guarantee the quality, pricing, availability, or results of third-party services. Verify qualifications, licensing, pricing, and terms before using any service.';

export const BUSINESS_CATEGORIES = [
  'Legal', 'Legal aid', 'Worker rights', 'Tax preparation', 'Budget coaching', 'Bookkeeping',
  'Home services', 'Auto services', 'Child care', 'Tutoring', 'Elder support',
  'Health support', 'Career services', 'Business services', 'Marketing',
  'Web design', 'AI automation', 'Food and meal prep',
];

const AREA_ORDER = { Local: 0, County: 1, Regional: 2, State: 3, Nationwide: 4 };

export function directory(root, _, state = {}) {
  const cat = state.cat || 'all';
  const kind = state.kind || 'all';
  const q = state.q || '';
  let listings = db.all('provider_listings').filter((p) => p.status === 'approved');
  if (kind !== 'all') listings = listings.filter((p) => p.kind === kind);
  if (cat !== 'all') listings = listings.filter((p) => p.category === cat);
  if (q) listings = listings.filter((p) => `${p.name} ${p.category} ${p.area} ${p.desc}`.toLowerCase().includes(q.toLowerCase()));
  listings.sort((a, b) => (AREA_ORDER[a.service_area] ?? 9) - (AREA_ORDER[b.service_area] ?? 9));

  root.innerHTML = `
    ${pageHead('Connect', 'Local businesses, lawyers, and nonprofits — with discounts that may help your household.',
      '<button class="btn secondary" id="joinBtn">List my business / practice</button>')}
    <div class="field"><input type="search" id="connQ" value="${esc(q)}" placeholder="Search the directory…" aria-label="Search directory"></div>
    <div class="tabs">
      ${[['all', 'All'], ['business', 'Businesses'], ['lawyer', 'Lawyers'], ['nonprofit', 'Nonprofits']].map(([k, l]) => `<button data-kind="${k}" class="${kind === k ? 'active' : ''}">${l}</button>`).join('')}
    </div>
    <div class="tabs">
      <button data-cat="all" class="${cat === 'all' ? 'active' : ''}">All categories</button>
      ${BUSINESS_CATEGORIES.map((c) => `<button data-cat="${esc(c)}" class="${cat === c ? 'active' : ''}">${esc(c)}</button>`).join('')}
    </div>
    ${listings.length ? listings.map((p) => {
      const reviews = db.all('reviews').filter((r) => r.listing_id === p.id);
      const avg = reviews.length ? (reviews.reduce((t, r) => t + Number(r.rating), 0) / reviews.length).toFixed(1) : null;
      return `<div class="card tappable" data-open="${p.id}">
        <div class="spread"><h3>${esc(p.name)}</h3>
          <span>${p.sponsored ? '<span class="badge sponsored">Sponsored</span>' : ''} <span class="badge gray">${esc(p.service_area)}</span></span></div>
        <p class="tiny muted">${esc(p.category)} · ${esc(p.city)}${avg ? ` · ★ ${avg} (${reviews.length})` : ''}</p>
        <p class="tiny mt1">${esc(p.desc)}</p>
        ${(p.discounts || []).length ? `<p class="tiny mt1">${p.discounts.map((dd) => `<span class="badge good">${esc(dd)}</span>`).join(' ')}</p>` : ''}
      </div>`;
    }).join('') : empty('🤝', 'No listings match', 'Try a different filter — and check back as local providers join.')}
    ${disclaimer(CONNECT_DISCLAIMER)}
    ${footerLegal()}`;

  $('#connQ', root).addEventListener('change', (e) => directory(root, _, { ...state, q: e.target.value }));
  $$('[data-kind]', root).forEach((b) => b.addEventListener('click', () => directory(root, _, { ...state, kind: b.dataset.kind })));
  $$('[data-cat]', root).forEach((b) => b.addEventListener('click', () => directory(root, _, { ...state, cat: b.dataset.cat })));
  $$('[data-open]', root).forEach((c) => c.addEventListener('click', () => { location.hash = `#/connect/view/${c.dataset.open}`; }));

  $('#joinBtn', root).addEventListener('click', () => {
    formModal({
      title: 'Apply to list your organization',
      fields: [
        { name: 'kind', label: 'Listing type', type: 'select', options: [['business', 'Business'], ['lawyer', 'Lawyer / legal provider'], ['nonprofit', 'Nonprofit / resource provider']], half: true },
        { name: 'category', label: 'Category', type: 'select', options: BUSINESS_CATEGORIES, half: true },
        { name: 'name', label: 'Business / firm / organization name', type: 'text', required: true },
        { name: 'area', label: 'Services offered', type: 'text', required: true },
        { name: 'city', label: 'Location', type: 'text', half: true },
        { name: 'service_area', label: 'Service area', type: 'select', half: true, options: ['Local', 'County', 'Regional', 'State', 'Nationwide'] },
        { name: 'website', label: 'Website', type: 'url', half: true },
        { name: 'contact', label: 'Contact email or phone', type: 'text', half: true, required: true },
        { name: 'pricing', label: 'Pricing range', type: 'text', half: true, placeholder: 'e.g., $50–$150' },
        { name: 'languages', label: 'Languages', type: 'text', half: true },
        { name: 'license_url', label: 'License / bar verification link (lawyers)', type: 'url' },
        { name: 'discount_low', label: 'We offer a low-income discount', type: 'checkbox' },
        { name: 'discount_senior', label: 'We offer a senior discount', type: 'checkbox' },
        { name: 'discount_student', label: 'We offer a student discount', type: 'checkbox' },
        { name: 'discount_veteran', label: 'We offer a veteran discount', type: 'checkbox' },
        { name: 'b2b', label: 'Open to business-to-business partnerships', type: 'checkbox' },
        { name: 'desc', label: 'Short description', type: 'textarea', required: true },
      ],
      footnote: 'Listings go live only after admin review. Marketplace / Provider Terms apply. Sponsored placement is separate and always labeled.',
      onSave(d) {
        const discounts = [];
        if (d.discount_low) discounts.push('Low-income discount');
        if (d.discount_senior) discounts.push('Senior discount');
        if (d.discount_student) discounts.push('Student discount');
        if (d.discount_veteran) discounts.push('Veteran discount');
        db.insert('provider_approvals', { ...d, discounts, status: 'Pending review' });
        toast('Application submitted — an admin will review it.');
      },
    });
  });
}

/* ---------------- provider profile ---------------- */

export function profile(root, id) {
  const p = db.get('provider_listings', id);
  if (!p) { location.hash = '#/connect'; return; }
  const reviews = db.all('reviews').filter((r) => r.listing_id === p.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const avg = reviews.length ? (reviews.reduce((t, r) => t + Number(r.rating), 0) / reviews.length).toFixed(1) : null;

  root.innerHTML = `
    ${pageHead(p.name, `${p.category} · ${p.city}`)}
    <div class="card">
      <p>${p.sponsored ? '<span class="badge sponsored">Sponsored</span> ' : ''}
        <span class="badge gray">${esc(p.service_area)}</span>
        ${(p.trust || []).map((t) => `<span class="badge gray">${esc(t)}</span>`).join(' ')}</p>
      <p class="mt1">${esc(p.desc)}</p>
      <div class="rowlist mt2">
        ${[['Services', p.area], ['Languages', p.languages], ['Pricing range', p.pricing], ['Free consultation', p.free_consult ? 'Yes' : p.kind === 'lawyer' ? 'No' : null], ['Remote available', p.remote ? 'Yes' : null], ['Website', p.website]]
          .filter(([, v]) => v).map(([l, v]) => `<div class="rowitem"><div class="grow row-sub" style="color:var(--text)"><strong>${l}:</strong> ${esc(v)}</div></div>`).join('')}
        ${p.license_url ? `<div class="rowitem"><div class="grow row-sub"><strong>License verification:</strong> <a href="${esc(p.license_url)}" target="_blank" rel="noopener">official link ↗</a></div></div>` : ''}
        ${(p.discounts || []).length ? `<div class="rowitem"><div class="grow">${p.discounts.map((d) => `<span class="badge good">${esc(d)}</span>`).join(' ')}</div></div>` : ''}
      </div>
      <div class="btn-row">
        ${p.kind === 'lawyer' || p.kind === 'nonprofit' ? `<button class="btn" id="consultBtn">Request consultation</button>` : ''}
        <button class="btn ${p.kind === 'business' ? '' : 'secondary'}" id="apptBtn">Request appointment</button>
        <button class="btn secondary" id="quoteBtn">Request quote</button>
        <button class="btn ghost" id="reportBtn">Report listing</button>
      </div>
    </div>
    <div class="card">
      <div class="spread"><h3>Reviews ${avg ? `· ★ ${avg}` : ''}</h3><button class="btn small secondary" id="addReview">Write review</button></div>
      ${reviews.length ? reviews.map((r) => `
        <div class="mt1" style="border-top:1px solid var(--line);padding-top:.6rem">
          <strong class="tiny">${'★'.repeat(Number(r.rating))}${'☆'.repeat(5 - Number(r.rating))}</strong>
          <span class="tiny muted"> · ${esc(r.author)} · ${fmtDateShort(r.created_at)}</span>
          <p class="tiny mt1">${esc(r.text)}</p>
        </div>`).join('') : '<p class="muted tiny mt1">No reviews yet.</p>'}
    </div>
    ${disclaimer(CONNECT_DISCLAIMER)}
    ${footerLegal()}`;

  const cb = $('#consultBtn', root);
  if (cb) cb.addEventListener('click', () => consultForm(p.id));
  $('#reportBtn', root).addEventListener('click', () => reportListing(p.id));

  $('#apptBtn', root).addEventListener('click', () => {
    formModal({
      title: `Request appointment — ${p.name}`,
      fields: [
        { name: 'name', label: 'Your name', type: 'text', required: true, value: session.user().name },
        { name: 'contact', label: 'Email or phone', type: 'text', required: true, value: session.user().email },
        { name: 'preferred', label: 'Preferred date', type: 'date', half: true },
        { name: 'message', label: 'What do you need?', type: 'textarea' },
      ],
      footnote: 'This sends a request only — the provider decides whether and when to respond.',
      onSave(d) {
        db.insert('appointment_requests', { listing_id: p.id, provider: p.name, ...d, status: 'New' });
        db.insert('outcome_tracking', { kind: 'business_contacted', label: `Appointment requested: ${p.name}` });
        toast('Request saved. Email delivery starts when the Resend connector is live.');
      },
    });
  });

  $('#quoteBtn', root).addEventListener('click', () => {
    formModal({
      title: `Request quote — ${p.name}`,
      fields: [
        { name: 'name', label: 'Your name', type: 'text', required: true, value: session.user().name },
        { name: 'contact', label: 'Email or phone', type: 'text', required: true, value: session.user().email },
        { name: 'message', label: 'Describe the job or service', type: 'textarea', required: true },
      ],
      onSave(d) {
        db.insert('quote_requests', { listing_id: p.id, provider: p.name, ...d, status: 'New' });
        db.insert('outcome_tracking', { kind: 'business_contacted', label: `Quote requested: ${p.name}` });
        toast('Quote request saved.');
      },
    });
  });

  $('#addReview', root).addEventListener('click', () => {
    formModal({
      title: `Review ${p.name}`,
      fields: [
        { name: 'rating', label: 'Rating', type: 'select', options: [['5', '★★★★★'], ['4', '★★★★'], ['3', '★★★'], ['2', '★★'], ['1', '★']], half: true },
        { name: 'text', label: 'Your experience', type: 'textarea', required: true },
      ],
      footnote: 'Reviews should be honest and based on real experience. Abusive or fake reviews are removed.',
      onSave(d) {
        db.insert('reviews', { listing_id: p.id, author: session.user().name, ...d, visibility: 'public' });
        toast('Review posted');
        profile(root, id);
      },
    });
  });
}
