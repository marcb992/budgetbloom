/* Family Money Calendar — bills, paydays, reminders, to-dos,
   federal holidays, paid/unpaid status, family/private visibility. */

import { db, session } from '../db.js';
import {
  $, $$, esc, money, num, toast, modal, formModal, confirmModal,
  pageHead, fmtDate, fmtDateShort, todayISO, footerLegal, disclaimer, visBadge, VIS_FIELD, statusBadge,
} from '../ui.js';
import { federalHolidays } from '../seed.js';
import { billStatus, markBillPaid } from './money.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function eventsForMonth(year, month, view) {
  const events = [];
  const inMonth = (dateStr) => dateStr && Number(dateStr.slice(0, 4)) === year && Number(dateStr.slice(5, 7)) === month + 1;

  for (const b of db.mine('bills')) {
    if (inMonth(b.due_date)) events.push({ date: b.due_date, kind: 'bill', label: b.name, amount: -num(b.amount), rec: b, status: billStatus(b), vis: b.visibility, owner: b.owner });
    for (const p of (b.payments || [])) if (inMonth(p.date)) events.push({ date: p.date, kind: 'bill', label: `${b.name} (paid)`, amount: -num(p.amount), rec: b, status: 'paid', vis: b.visibility });
    if (inMonth(b.reminder_date)) events.push({ date: b.reminder_date, kind: 'task', label: `Reminder: ${b.name}`, rec: b, vis: b.visibility });
  }
  for (const p of db.mine('paydays')) {
    if (inMonth(p.date)) events.push({ date: p.date, kind: 'pay', label: p.source ? `Payday — ${p.source}` : 'Payday', amount: num(p.amount), rec: p });
  }
  for (const c of db.mine('calendar_items')) {
    if (inMonth(c.date)) events.push({ date: c.date, kind: c.kind || 'task', label: c.title, amount: c.cost ? -num(c.cost) : (c.profit ? num(c.profit) : null), rec: c, custom: true, vis: c.visibility, owner: c.assigned_to, status: c.done ? 'done' : null });
  }
  for (const h of federalHolidays(year)) {
    if (Number(h.date.slice(5, 7)) === month + 1) events.push({ date: h.date, kind: 'holiday', label: h.name });
  }

  let list = events;
  if (view === 'bills') list = events.filter((e) => e.kind === 'bill');
  if (view === 'paychecks') list = events.filter((e) => e.kind === 'pay');
  if (view === 'family') list = events.filter((e) => e.vis === 'shared');
  if (view === 'private') list = events.filter((e) => e.vis === 'private' || e.vis === 'eyes_only');
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export function render(root, _, state = {}) {
  const today = new Date();
  const year = state.year ?? today.getFullYear();
  const month = state.month ?? today.getMonth();
  const view = state.view || 'all';
  const layout = state.layout || 'month';
  const selected = state.selected || null;

  const events = eventsForMonth(year, month, view);
  const first = new Date(year, month, 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = todayISO();
  const monthName = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const holidaysThisMonth = events.filter((e) => e.kind === 'holiday');

  const cells = [];
  for (let i = 0; i < startDow; i++) {
    const d = new Date(year, month, i - startDow + 1);
    cells.push({ date: iso(d), other: true, day: d.getDate() });
  }
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d });
  while (cells.length % 7) {
    const last = cells[cells.length - 1];
    const d = new Date(last.date.slice(0, 4), Number(last.date.slice(5, 7)) - 1, Number(last.date.slice(8, 10)) + 1);
    cells.push({ date: iso(d), other: true, day: d.getDate() });
  }

  const dayEvents = (date) => events.filter((e) => e.date === date);

  root.innerHTML = `
    ${pageHead('Family Money Calendar', 'Bills, paydays, reminders, and to-dos in one shared view.', '<button class="btn" id="addItem">+ Add</button>')}
    <div class="tabs">
      ${[['all', 'All'], ['bills', 'Bills'], ['paychecks', 'Paychecks'], ['family', 'Family shared'], ['private', 'Private']].map(([k, l]) => `<button data-view="${k}" class="${view === k ? 'active' : ''}">${l}</button>`).join('')}
      <button data-layout="${layout === 'month' ? 'list' : 'month'}">${layout === 'month' ? '☰ List' : '▦ Grid'}</button>
    </div>
    <div class="cal-head">
      <button class="icon-btn" id="prevM" aria-label="Previous month">‹</button>
      <h3>${monthName}</h3>
      <button class="icon-btn" id="nextM" aria-label="Next month">›</button>
    </div>
    ${layout === 'month' ? `
      <div class="cal-grid" role="grid">
        ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="cal-dow">${d}</div>`).join('')}
        ${cells.map((c) => {
          const evs = c.other ? [] : dayEvents(c.date);
          return `<button class="cal-day ${c.other ? 'other' : ''} ${c.date === todayStr ? 'today' : ''} ${c.date === selected ? 'selected' : ''}" data-date="${c.date}" ${c.other ? 'disabled' : ''}>
            <span class="dnum">${c.day}</span>
            ${evs.slice(0, 3).map((e) => `<span class="cal-dot ${e.kind} ${e.status === 'paid' ? 'paid' : ''}">${esc(e.label)}</span>`).join('')}
            ${evs.length > 3 ? `<span class="tiny muted">+${evs.length - 3}</span>` : ''}
          </button>`;
        }).join('')}
      </div>
      ${selected ? dayPanel(selected, dayEvents(selected)) : '<p class="tiny muted mt1">Tap a day to see details.</p>'}`
    : `
      <div class="rowlist">
        ${events.length ? events.map((e, i) => eventRow(e, i)).join('') : '<div class="card"><p class="muted tiny">Nothing on the calendar this month for this view.</p></div>'}
      </div>`}
    ${holidaysThisMonth.length ? `<div class="card mt2"><h3>Federal holidays this month</h3>
      <div class="rowlist mt1">${holidaysThisMonth.map((h) => `<div class="rowitem"><div class="grow"><div class="row-title" style="font-weight:600">${esc(h.label)}</div><div class="row-sub">${fmtDate(h.date)}</div></div></div>`).join('')}</div>
      <p class="tiny muted mt1">Banks, agencies, and pay schedules may be affected on federal holidays. Exact processing times vary by institution — BudgetBloom cannot guarantee them.</p></div>` : ''}
    ${footerLegal()}`;

  function eventRow(e, i) {
    const amt = e.amount != null ? `<div class="row-amt ${e.amount >= 0 ? 'good' : ''}" style="${e.amount >= 0 ? 'color:var(--good)' : ''}">${e.amount >= 0 ? '+' : ''}${money(e.amount)}</div>` : '';
    const icon = { bill: '🧾', pay: '💵', holiday: '🇺🇸', task: '📌' }[e.kind] || '📌';
    return `<div class="rowitem ${e.rec ? 'tappable' : ''}" data-ev="${i}">
      <span aria-hidden="true">${icon}</span>
      <div class="grow"><div class="row-title">${esc(e.label)} ${e.vis ? visBadge(e.vis) : ''} ${e.status ? statusBadge(e.status) : ''}</div>
        <div class="row-sub">${fmtDateShort(e.date)}${e.owner ? ` · ${esc(e.owner)}` : ''}</div></div>
      ${amt}</div>`;
  }

  function dayPanel(date, evs) {
    return `<div class="card mt2"><h3>${fmtDate(date)}</h3>
      ${evs.length ? `<div class="rowlist mt1">${evs.map((e, i) => eventRow(e, `d${i}`)).join('')}</div>` : '<p class="muted tiny mt1">Nothing scheduled. Tap + Add to put something here.</p>'}
    </div>`;
  }

  const rerender = (patch) => render(root, _, { year, month, view, layout, selected, ...patch });

  $('#prevM', root).addEventListener('click', () => rerender(month === 0 ? { year: year - 1, month: 11, selected: null } : { month: month - 1, selected: null }));
  $('#nextM', root).addEventListener('click', () => rerender(month === 11 ? { year: year + 1, month: 0, selected: null } : { month: month + 1, selected: null }));
  $$('[data-view]', root).forEach((b) => b.addEventListener('click', () => rerender({ view: b.dataset.view })));
  const lb = root.querySelector('[data-layout]');
  if (lb) lb.addEventListener('click', () => rerender({ layout: lb.dataset.layout }));
  $$('.cal-day[data-date]', root).forEach((c) => c.addEventListener('click', () => rerender({ selected: c.dataset.date })));

  const allEvents = events;
  $$('[data-ev]', root).forEach((row) => row.addEventListener('click', () => {
    const key = row.dataset.ev;
    const e = String(key).startsWith('d')
      ? allEvents.filter((x) => x.date === selected)[Number(key.slice(1))]
      : allEvents[Number(key)];
    if (!e || !e.rec) return;
    openEvent(e, rerender);
  }));

  $('#addItem', root).addEventListener('click', () => {
    formModal({
      title: 'Add to calendar',
      fields: [
        { name: 'kind', label: 'Type', type: 'select', options: [['task', 'Reminder / to-do'], ['bill', 'Bill'], ['pay', 'Paycheck']], half: true },
        { name: 'date', label: 'Date', type: 'date', required: true, half: true, value: selected || todayISO() },
        { name: 'title', label: 'Title', type: 'text', required: true },
        { name: 'cost', label: 'Cost if any ($)', type: 'money', half: true, help: 'For tasks that cost money.' },
        { name: 'profit', label: 'Expected profit ($)', type: 'money', half: true, help: 'For tasks that earn money.' },
        { name: 'assigned_to', label: 'Assigned to', type: 'text', half: true, placeholder: 'e.g., Me, Alex' },
        { ...VIS_FIELD, half: true },
      ],
      initial: { visibility: db.setting('default_visibility', 'private') },
      onSave(d) {
        if (d.kind === 'bill') {
          db.insert('bills', { name: d.title, amount: d.cost || 0, due_date: d.date, frequency: 'once', visibility: d.visibility, owner: d.assigned_to, payments: [] });
        } else if (d.kind === 'pay') {
          db.insert('paydays', { date: d.date, amount: d.profit || d.cost || 0, source: d.title });
        } else {
          db.insert('calendar_items', d);
        }
        notifyHousehold(`added "${d.title}" to the calendar`, d.visibility);
        toast('Added to calendar');
        rerender({ selected: d.date });
      },
    });
  });
}

function notifyHousehold(what, visibility) {
  if (visibility !== 'shared') return;
  const u = session.user();
  if (!u.household_id) return;
  db.insert('reminders', {
    household_id: u.household_id, visibility: 'shared',
    title: `${u.name} ${what}`, date: todayISO(), kind: 'household_notice',
  });
}

function openEvent(e, rerender) {
  if (e.kind === 'bill' && !e.custom) {
    const b = e.rec;
    modal({
      title: b.name,
      body: `<div class="bignum">${money(b.amount)}</div>
        <p class="muted tiny">Due ${fmtDate(b.due_date)} ${b.owner ? `· ${esc(b.owner)}` : ''}</p>
        <div class="btn-row">
          ${billStatus(b) !== 'paid' ? '<button class="btn" data-paid>Mark paid</button>' : ''}
          <a class="btn secondary" href="#/money/bills">Open in Bills</a>
        </div>`,
      onMount(body, close) {
        const p = body.querySelector('[data-paid]');
        if (p) p.addEventListener('click', () => {
          markBillPaid(b);
          notifyHousehold(`marked "${b.name}" as paid`, b.visibility);
          close(); rerender({});
        });
      },
    });
  } else if (e.custom) {
    const c = e.rec;
    modal({
      title: c.title,
      body: `<p class="muted tiny">${fmtDate(c.date)}${c.assigned_to ? ` · ${esc(c.assigned_to)}` : ''} ${visBadge(c.visibility)}</p>
        ${c.cost ? `<p>Cost: <strong>${money(c.cost)}</strong></p>` : ''}
        ${c.profit ? `<p>Expected profit: <strong>${money(c.profit)}</strong></p>` : ''}
        <div class="btn-row">
          <button class="btn" data-done>${c.done ? 'Mark not done' : 'Mark done'}</button>
          <button class="btn danger" data-del>Delete</button>
        </div>`,
      onMount(body, close) {
        body.querySelector('[data-done]').addEventListener('click', () => {
          db.update('calendar_items', c.id, { done: !c.done });
          notifyHousehold(`updated "${c.title}"`, c.visibility);
          close(); rerender({});
        });
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal(`Delete "${c.title}" from the calendar?`, () => { db.remove('calendar_items', c.id); rerender({}); });
        });
      },
    });
  } else if (e.kind === 'pay') {
    const p = e.rec;
    modal({
      title: e.label,
      body: `<div class="bignum good">${money(p.amount)}</div>
        <p class="muted tiny">${fmtDate(p.date)}</p>
        <div class="btn-row">
          <a class="btn secondary" href="#/money/payday">Open Payday Planner</a>
          <button class="btn danger" data-del>Delete</button>
        </div>`,
      onMount(body, close) {
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal('Delete this payday entry?', () => { db.remove('paydays', p.id); rerender({}); });
        });
      },
    });
  }
}
