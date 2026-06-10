/* Chat with Founder — support inbox / contact form.
   Messages are stored in the database; email notifications begin
   when the Resend connector is live. */

import { db, session, files } from '../db.js';
import {
  $, esc, toast, pageHead, fmtDate, footerLegal, fieldHTML, readForm, statusBadge,
} from '../ui.js';

const CATEGORIES = ['Tip', 'Suggestion', 'Bug Report', 'Feature Request', 'Feedback', 'General Message'];

export function render(root) {
  const u = session.user();
  const fields = [
    { name: 'name', label: 'Your name', type: 'text', required: true, value: u.name, half: true },
    { name: 'email', label: 'Email', type: 'email', required: true, value: u.email, half: true },
    { name: 'category', label: 'Category', type: 'select', options: CATEGORIES, half: true },
    { name: 'subject', label: 'Subject', type: 'text', required: true, half: true },
    { name: 'message', label: 'Message', type: 'textarea', required: true },
  ];
  const mine = db.mine('founder_messages').sort((a, b) => b.created_at.localeCompare(a.created_at));

  root.innerHTML = `
    ${pageHead('Message the Founder', 'Tips, suggestions, bugs, feature requests — it all gets read.')}
    <div class="card">
      <form class="form-grid" id="fmForm">
        ${fields.map((f) => fieldHTML(f)).join('')}
        <div class="field span2"><label for="shot">Screenshot (optional)</label>
          <input type="file" id="shot" accept="image/*"></div>
        <div class="span2"><button class="btn block" type="submit">Send message</button></div>
      </form>
    </div>
    ${mine.length ? `
      <div class="section-title"><span>Your messages</span></div>
      <div class="rowlist">
        ${mine.map((m) => `<div class="rowitem">
          <div class="grow"><div class="row-title">${esc(m.subject)}</div>
            <div class="row-sub">${esc(m.category)} · ${fmtDate(m.created_at)}${m.admin_notes ? ` · reply: ${esc(m.admin_notes)}` : ''}</div></div>
          ${statusBadge(m.status)}</div>`).join('')}
      </div>` : ''}
    ${footerLegal()}`;

  $('#fmForm', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = readForm(e.target, fields);
    if (!d.subject || !d.message) { toast('Add a subject and message'); return; }
    const rec = db.insert('founder_messages', { ...d, status: 'New', visibility: 'admin_only' });
    const shot = $('#shot', root).files[0];
    if (shot && shot.size <= 4 * 1024 * 1024) {
      await files.save(`fm_${rec.id}`, shot);
      db.update('founder_messages', rec.id, { has_screenshot: true, screenshot_name: shot.name });
    }
    toast('Sent — thank you! 💌');
    render(root);
  });
}
