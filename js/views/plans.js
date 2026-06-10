/* Action Plans, Support Cases, Life Event Modes, and outcome tracking.
   BudgetBloom doesn't just display information — it helps users
   complete real-world steps. */

import { db } from '../db.js';
import {
  $, $$, esc, toast, modal, formModal, confirmModal,
  pageHead, empty, disclaimer, fmtDate, fmtDateShort, todayISO, footerLegal, statusBadge, VIS_FIELD, visBadge,
} from '../ui.js';
import { PLAN_TEMPLATES, LIFE_EVENT_MODES } from '../seed.js';

const PLAN_STATUSES = ['Not started', 'Started', 'Waiting', 'Done', 'Blocked', 'Cancelled'];

export function dashboard(root) {
  const plans = db.mine('action_plans').sort((a, b) => b.created_at.localeCompare(a.created_at));
  const startParam = new URLSearchParams(location.hash.split('?')[1] || '').get('start');
  if (startParam && PLAN_TEMPLATES.some((t) => t.id === startParam)) {
    location.hash = '#/plans';
    startPlan(startParam, root);
    return;
  }

  root.innerHTML = `
    ${pageHead('Action Plans', 'Turn a stressful situation into a short list of doable steps.',
      `<button class="btn" id="newPlan">+ New plan</button>
       <a class="btn secondary" href="#/plans/cases">Support cases</a>
       <a class="btn secondary" href="#/plans/modes">Life event modes</a>`)}
    ${plans.length ? `<div class="rowlist">${plans.map((p) => {
      const total = (p.steps || []).length;
      const done = (p.steps || []).filter((s) => s.done).length;
      return `<div class="rowitem tappable" data-plan="${p.id}">
        <div class="grow"><div class="row-title">${esc(p.name)} ${visBadge(p.visibility)}</div>
          <div class="row-sub">${done}/${total} steps${p.deadline ? ` · deadline ${fmtDateShort(p.deadline)}` : ''}${p.assigned_to ? ` · ${esc(p.assigned_to)}` : ''}</div>
          <div class="meter"><div style="width:${total ? Math.round(done / total * 100) : 0}%"></div></div></div>
        ${statusBadge(p.status || 'Not started')}</div>`;
    }).join('')}</div>`
    : empty('✅', 'No action plans yet', 'Pick a ready-made plan — money short before payday, bills overdue, benefit application — or build your own.')}
    <div class="section-title"><span>Ready-made plans</span></div>
    <div class="rowlist">
      ${PLAN_TEMPLATES.map((t) => `<button class="rowitem tappable" data-tmpl="${t.id}" style="width:100%;text-align:left">
        <div class="grow"><div class="row-title">${esc(t.name)}</div><div class="row-sub">${t.steps.length} steps</div></div>
        <span class="muted">＋</span></button>`).join('')}
    </div>
    ${footerLegal()}`;

  $('#newPlan', root).addEventListener('click', () => {
    formModal({
      title: 'New action plan',
      fields: [
        { name: 'name', label: 'Plan name', type: 'text', required: true },
        { name: 'deadline', label: 'Deadline', type: 'date', half: true },
        { name: 'assigned_to', label: 'Assigned to', type: 'text', half: true },
        { ...VIS_FIELD },
        { name: 'steps_text', label: 'Steps (one per line)', type: 'textarea', required: true },
      ],
      onSave(d) {
        const steps = d.steps_text.split('\n').map((t) => t.trim()).filter(Boolean).map((text) => ({ text, done: false }));
        const rec = db.insert('action_plans', { name: d.name, deadline: d.deadline, assigned_to: d.assigned_to, visibility: d.visibility, steps, status: 'Not started' });
        location.hash = `#/plans/view/${rec.id}`;
      },
    });
  });

  $$('[data-tmpl]', root).forEach((b) => b.addEventListener('click', () => startPlan(b.dataset.tmpl, root)));
  $$('[data-plan]', root).forEach((r) => r.addEventListener('click', () => { location.hash = `#/plans/view/${r.dataset.plan}`; }));
}

function startPlan(templateId, root) {
  const t = PLAN_TEMPLATES.find((x) => x.id === templateId);
  const rec = db.insert('action_plans', {
    name: t.name, template: t.id,
    steps: t.steps.map((text) => ({ text, done: false })),
    status: 'Started',
  });
  toast('Plan started — one step at a time');
  location.hash = `#/plans/view/${rec.id}`;
}

export function planDetail(root, id) {
  const p = db.get('action_plans', id);
  if (!p) { location.hash = '#/plans'; return; }
  const steps = p.steps || [];
  const done = steps.filter((s) => s.done).length;

  root.innerHTML = `
    ${pageHead(p.name, `${done}/${steps.length} steps done${p.deadline ? ` · deadline ${fmtDate(p.deadline)}` : ''}`)}
    <div class="card">
      <div class="meter"><div style="width:${steps.length ? Math.round(done / steps.length * 100) : 0}%"></div></div>
      ${steps.map((s, i) => `<div class="checkline">
        <input type="checkbox" id="st${i}" data-i="${i}" ${s.done ? 'checked' : ''}>
        <label for="st${i}">${esc(s.text)}</label></div>`).join('')}
      <div class="btn-row">
        <button class="btn small secondary" id="addStep">+ Add step</button>
        <select class="btn small secondary" id="statusSel" style="appearance:auto" aria-label="Plan status">
          ${PLAN_STATUSES.map((s) => `<option ${s === (p.status || 'Not started') ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="card">
      <h3>Outcome notes</h3>
      <textarea id="outcome" style="width:100%;min-height:70px;border:1px solid var(--line);border-radius:10px;background:var(--bg-raised);color:var(--text);padding:.6rem;margin-top:.5rem" placeholder="What happened? What worked?">${esc(p.outcome || '')}</textarea>
      <div class="btn-row">
        <button class="btn small" id="saveOutcome">Save notes</button>
        <button class="btn small secondary" id="exportPlan">🖨 Export report</button>
        <button class="btn small danger" id="delPlan">Delete plan</button>
      </div>
    </div>
    ${footerLegal()}`;

  $$('input[data-i]', root).forEach((c) => c.addEventListener('change', () => {
    steps[Number(c.dataset.i)].done = c.checked;
    const allDone = steps.every((s) => s.done);
    db.update('action_plans', p.id, { steps, status: allDone ? 'Done' : (p.status === 'Not started' ? 'Started' : p.status) });
    if (allDone) {
      db.insert('outcome_tracking', { kind: 'plan_done', label: `Completed plan: ${p.name}` });
      toast('Plan complete — well done 🎉');
    }
    planDetail(root, id);
  }));

  $('#addStep', root).addEventListener('click', () => {
    formModal({
      title: 'Add step',
      fields: [{ name: 'text', label: 'Step', type: 'text', required: true }],
      onSave(d) { steps.push({ text: d.text, done: false }); db.update('action_plans', p.id, { steps }); planDetail(root, id); },
    });
  });

  $('#statusSel', root).addEventListener('change', (e) => { db.update('action_plans', p.id, { status: e.target.value }); planDetail(root, id); });
  $('#saveOutcome', root).addEventListener('click', () => { db.update('action_plans', p.id, { outcome: $('#outcome', root).value }); toast('Notes saved'); });
  $('#delPlan', root).addEventListener('click', () => confirmModal('Delete this plan?', () => { db.remove('action_plans', p.id); location.hash = '#/plans'; }));

  $('#exportPlan', root).addEventListener('click', () => {
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>${esc(p.name)} — Action Plan</title>
      <style>body{font-family:Georgia,serif;max-width:680px;margin:2rem auto;padding:0 1rem}h1{font-size:1.3rem}li{margin:.4rem 0}p.fine{font-size:.75rem;color:#555}</style></head><body>
      <h1>Action plan: ${esc(p.name)}</h1>
      <p>Status: ${esc(p.status || 'Not started')}${p.deadline ? ` · Deadline: ${fmtDate(p.deadline)}` : ''}</p>
      <ol>${steps.map((s) => `<li>${s.done ? '☑' : '☐'} ${esc(s.text)}</li>`).join('')}</ol>
      ${p.outcome ? `<p><strong>Outcome notes:</strong> ${esc(p.outcome)}</p>` : ''}
      <p class="fine">Prepared with BudgetBloom on ${fmtDate(todayISO())}. © 2026 Aqila Serenity LLC.</p>
      <script>window.print()<\/script></body></html>`);
    w.document.close();
  });
}

/* ---------------- Support cases ---------------- */

const CASE_TYPES = ['Money pressure', 'Employer issue', 'Utility help', 'Rent help', 'Food help', 'Child care help', 'Legal help', 'Elder care', 'Business support', 'Legacy planning'];
const CASE_STATUSES = ['Open', 'Waiting', 'Done', 'Blocked', 'Closed'];

export function cases(root) {
  const list = db.mine('support_cases').sort((a, b) => b.created_at.localeCompare(a.created_at));
  root.innerHTML = `
    ${pageHead('Support Cases', 'Everything about one situation — timeline, documents, contacts, next steps — in one folder.',
      '<button class="btn" id="newCase">+ New support case</button>')}
    ${list.length ? list.map((c) => `
      <div class="card">
        <div class="spread"><h3>${esc(c.title)}</h3>${statusBadge(c.status || 'Open')}</div>
        <p class="tiny muted">${esc(c.issue_type)}${c.deadline ? ` · deadline ${fmtDateShort(c.deadline)}` : ''}</p>
        ${c.timeline ? `<p class="tiny mt1">${esc(c.timeline)}</p>` : ''}
        ${c.next_steps ? `<p class="tiny mt1"><strong>Next steps:</strong> ${esc(c.next_steps)}</p>` : ''}
        ${c.contacts ? `<p class="tiny mt1"><strong>Contacts:</strong> ${esc(c.contacts)}</p>` : ''}
        ${c.outcome ? `<p class="tiny mt1"><strong>Outcome:</strong> ${esc(c.outcome)}</p>` : ''}
        <div class="btn-row">
          <button class="btn small secondary" data-edit="${c.id}">Update</button>
          <select class="btn small secondary" data-status="${c.id}" style="appearance:auto" aria-label="Case status">
            ${CASE_STATUSES.map((s) => `<option ${s === (c.status || 'Open') ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <button class="btn small danger" data-del="${c.id}">Delete</button>
        </div>
      </div>`).join('')
    : empty('🗂️', 'No support cases', 'Open a case when a situation has many moving parts — rent help, an employer issue, elder care.')}
    ${footerLegal()}`;

  const CASE_FIELDS = [
    { name: 'title', label: 'Case title', type: 'text', required: true },
    { name: 'issue_type', label: 'Issue type', type: 'select', options: CASE_TYPES, half: true },
    { name: 'deadline', label: 'Deadline', type: 'date', half: true },
    { name: 'timeline', label: 'Timeline so far', type: 'textarea' },
    { name: 'contacts', label: 'Contacts (people, programs, providers)', type: 'textarea' },
    { name: 'next_steps', label: 'Next steps', type: 'textarea' },
    { name: 'outcome', label: 'Outcome notes', type: 'textarea' },
  ];

  $('#newCase', root).addEventListener('click', () => {
    formModal({ title: 'New support case', fields: CASE_FIELDS, onSave(d) { db.insert('support_cases', { ...d, status: 'Open' }); cases(root); } });
  });
  $$('[data-edit]', root).forEach((b) => b.addEventListener('click', () => {
    const c = db.get('support_cases', b.dataset.edit);
    formModal({ title: 'Update case', fields: CASE_FIELDS, initial: c, onSave(d) { db.update('support_cases', c.id, d); cases(root); } });
  }));
  $$('select[data-status]', root).forEach((s) => s.addEventListener('change', () => { db.update('support_cases', s.dataset.status, { status: s.value }); cases(root); }));
  $$('[data-del]', root).forEach((b) => b.addEventListener('click', () => confirmModal('Delete this case?', () => { db.remove('support_cases', b.dataset.del); cases(root); })));
}

/* ---------------- Life event modes ---------------- */

export function modes(root) {
  const active = db.mine('life_event_modes');
  root.innerHTML = `
    ${pageHead('Life Event Modes', 'Big life moments come with checklists. Start a mode and BudgetBloom lays out the steps.')}
    ${LIFE_EVENT_MODES.map((m) => {
      const started = active.find((a) => a.mode_id === m.id);
      return `<div class="card">
        <div class="spread"><h3>${m.ico} ${esc(m.name)}</h3>${started ? '<span class="badge good">Active</span>' : ''}</div>
        <p class="tiny muted mt1">${m.steps.slice(0, 2).map(esc).join(' · ')}…</p>
        <div class="btn-row">
          ${started ? `<a class="btn small" href="#/plans/view/${started.plan_id}">Open checklist</a>` : `<button class="btn small" data-start="${m.id}">Start this mode</button>`}
        </div>
      </div>`;
    }).join('')}
    ${footerLegal()}`;

  $$('[data-start]', root).forEach((b) => b.addEventListener('click', () => {
    const m = LIFE_EVENT_MODES.find((x) => x.id === b.dataset.start);
    const plan = db.insert('action_plans', { name: m.name, template: `mode_${m.id}`, steps: m.steps.map((text) => ({ text, done: false })), status: 'Started' });
    db.insert('life_event_modes', { mode_id: m.id, plan_id: plan.id, started: todayISO() });
    toast(`${m.name} started`);
    location.hash = `#/plans/view/${plan.id}`;
  }));
}
