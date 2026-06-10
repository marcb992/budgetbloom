/* ============================================================
   Money module — the MVP core.
   Bills, Payday Planner, Paycheck/Overtime Calculator,
   Subscriptions, Fees, Grocery, Debts, Leaks, Reports, Reviews.
   All outputs are estimates based on what the user entered.
   ============================================================ */

import { db, session } from '../db.js';
import {
  $, $$, esc, money, num, toast, modal, confirmModal, formModal,
  pageHead, sectionTitle, empty, disclaimer, visBadge, statusBadge,
  fmtDate, fmtDateShort, daysUntil, dueLabel, todayISO, footerLegal, VIS_FIELD,
} from '../ui.js';

/* ================= shared money math (exported for Home) ================= */

export function nextPayday() {
  const today = todayISO();
  const upcoming = db.mine('paydays').filter((p) => p.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return upcoming[0] || null;
}

export function monthOf(iso) { return String(iso || '').slice(0, 7); }

export function paidThisCycle(bill) {
  const m = monthOf(todayISO());
  return (bill.payments || []).some((p) => monthOf(p.date) === m);
}

export function billStatus(bill) {
  if (paidThisCycle(bill)) return 'paid';
  if (bill.due_date && bill.due_date < todayISO()) return 'overdue';
  return 'unpaid';
}

export function billsDueBefore(dateISO) {
  return db.mine('bills')
    .filter((b) => billStatus(b) !== 'paid' && b.due_date && b.due_date <= dateISO)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
}

export function subMonthly(s) {
  const amt = num(s.amount);
  if (s.frequency === 'yearly') return amt / 12;
  if (s.frequency === 'weekly') return amt * 52 / 12;
  return amt;
}

export function activeSubs() {
  return db.mine('subscriptions').filter((s) => !['Cancelled'].includes(s.status));
}

export function subTotals() {
  const subs = activeSubs();
  const monthly = subs.reduce((t, s) => t + subMonthly(s), 0);
  return { monthly, yearly: monthly * 12, count: subs.length };
}

export function feesThisMonth() {
  const m = monthOf(todayISO());
  return db.mine('fees').filter((f) => monthOf(f.date) === m).reduce((t, f) => t + num(f.amount), 0);
}

export function feesThisYear() {
  const y = todayISO().slice(0, 4);
  return db.mine('fees').filter((f) => String(f.date || '').startsWith(y)).reduce((t, f) => t + num(f.amount), 0);
}

/* ---------------- leak engine (rule-based, no AI required) ---------------- */

export function computeLeaks() {
  const leaks = [];
  const today = todayISO();

  for (const s of db.mine('subscriptions')) {
    if (s.status === 'Review') {
      leaks.push({ key: `sub_review_${s.id}`, title: `Subscription to review: ${s.name}`, amount: subMonthly(s), per: 'month', why: 'You marked this subscription for review. Deciding now may stop a possible leak.', action: 'Open the Subscription Tracker and choose Keep or Cancel.', href: '#/money/subscriptions' });
    }
    if (s.status === 'Trial' && s.trial_end) {
      const d = daysUntil(s.trial_end);
      if (d !== null && d <= 7) {
        leaks.push({ key: `trial_${s.id}`, title: `Trial ${d < 0 ? 'may have started billing' : 'ending soon'}: ${s.name}`, amount: num(s.amount), per: 'month', why: d < 0 ? 'This free trial date has passed. It may now be billing you.' : `This free trial may end in ${d} day${d === 1 ? '' : 's'}.`, action: 'Decide to keep or cancel before the renewal date.', href: '#/money/subscriptions' });
      }
    }
  }

  const fees = feesThisMonth();
  if (fees > 0) {
    leaks.push({ key: 'fees_month', title: 'Fees charged this month', amount: fees, per: 'month', why: 'Late, overdraft, delivery, and service fees may add up quietly.', action: 'Review the Fee Tracker and see which fees you may be able to avoid.', href: '#/money/fees' });
  }

  const bills = db.mine('bills');
  const names = {};
  for (const b of bills) {
    const k = (b.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    (names[k] = names[k] || []).push(b);
  }
  for (const [k, group] of Object.entries(names)) {
    if (group.length > 1) {
      leaks.push({ key: `dup_${k}`, title: `Possible duplicate bill: ${group[0].name}`, amount: num(group[0].amount), per: 'month', why: `You have ${group.length} bills with this name. One may be a duplicate.`, action: 'Check your Bills list and remove any duplicate.', href: '#/money/bills' });
    }
  }
  for (const b of bills) {
    if (b.prev_amount && num(b.amount) > num(b.prev_amount)) {
      leaks.push({ key: `inc_${b.id}`, title: `Bill increased: ${b.name}`, amount: num(b.amount) - num(b.prev_amount), per: 'month', why: `This bill went from ${money(b.prev_amount)} to ${money(b.amount)} based on what you entered.`, action: 'You may want to ask the provider about the increase or compare options.', href: '#/money/bills' });
    }
  }

  const g = latestGrocery();
  if (g) {
    const spent = num(g.grocery_spent) + num(g.eating_out_spent) + num(g.delivery_spent);
    const target = num(g.weekly_target) + num(g.eating_out_target);
    if (target > 0 && spent > target) {
      leaks.push({ key: 'food_over', title: 'Food spending over target', amount: spent - target, per: 'week', why: 'Groceries, eating out, and delivery together are above the target you set. No judgment — it may just help to look.', action: 'Review the Grocery Budget Planner.', href: '#/money/grocery' });
    }
    if (num(g.delivery_spent) > 0) {
      leaks.push({ key: 'delivery', title: 'Delivery spending', amount: num(g.delivery_spent), per: 'week', why: 'Delivery fees and markups may be a quiet leak.', action: 'You may want to check how much of this you could pick up instead.', href: '#/money/grocery' });
    }
  }

  for (const dbt of db.mine('debts')) {
    if (dbt.interest_rate && dbt.balance) {
      const monthly = num(dbt.balance) * (num(dbt.interest_rate) / 100) / 12;
      if (monthly >= 5) {
        leaks.push({ key: `interest_${dbt.id}`, title: `Estimated interest: ${dbt.name}`, amount: monthly, per: 'month', why: 'Based on the balance and rate you entered, this is the estimated monthly interest. Estimated only — review for accuracy.', action: 'Paying more than the minimum, when possible, may reduce interest.', href: '#/money/debts' });
      }
    }
  }

  // merge persisted statuses
  const saved = db.mine('money_leaks');
  return leaks.map((l) => {
    const s = saved.find((x) => x.key === l.key);
    return { ...l, status: s ? s.status : 'New', _sid: s ? s.id : null };
  }).filter((l) => l.status !== 'Ignored' || true);
}

export function openLeaks() {
  return computeLeaks().filter((l) => !['Fixed', 'Ignored'].includes(l.status));
}

export function latestGrocery() {
  const all = db.mine('grocery_budgets').sort((a, b) => String(b.week_of).localeCompare(String(a.week_of)));
  return all[0] || null;
}

const ESTIMATE_NOTE = 'Amounts shown are estimates based on what you entered, for general budgeting and educational purposes only. Review for accuracy. Not legal, tax, payroll, financial, investment, estate planning, or benefit-eligibility advice.';

/* ================= Money dashboard ================= */

export function dashboard(root) {
  const pd = nextPayday();
  const subs = subTotals();
  const leaks = openLeaks();
  const bills = db.mine('bills');
  const overdue = bills.filter((b) => billStatus(b) === 'overdue');
  const dueSoon = bills.filter((b) => { const d = daysUntil(b.due_date); return billStatus(b) === 'unpaid' && d !== null && d >= 0 && d <= 7; });

  const tiles = [
    ['🧾', 'Bills', `${overdue.length ? `${overdue.length} overdue · ` : ''}${dueSoon.length} due soon`, '#/money/bills'],
    ['📆', 'Payday Planner', pd ? `Next payday ${fmtDateShort(pd.date)}` : 'Add your next payday', '#/money/payday'],
    ['🧮', 'Paycheck & Overtime', 'Estimate your take-home pay', '#/money/paycheck'],
    ['🔁', 'Subscriptions', `${subs.count} active · ${money(subs.monthly)}/mo`, '#/money/subscriptions'],
    ['🔍', 'Money Leaks', leaks.length ? `${leaks.length} possible leak${leaks.length === 1 ? '' : 's'} to review` : 'No open leaks found', '#/money/leaks'],
    ['🏷️', 'Fee Tracker', `${money(feesThisMonth())} in fees this month`, '#/money/fees'],
    ['🛒', 'Grocery Planner', 'Food spending without judgment', '#/money/grocery'],
    ['💳', 'Debt Payments', 'Organize balances & reminders', '#/money/debts'],
    ['📊', 'Money Leak Report', 'Weekly & monthly summary', '#/money/report'],
    ['🗓️', 'Weekly Review', 'Five minutes to check in', '#/money/review'],
  ];

  root.innerHTML = `
    ${pageHead('Money', 'Find leaks, plan bills, and keep more cash.')}
    <div class="rowlist">
      ${tiles.map(([i, t, s, href]) => `
        <a class="rowitem tappable" href="${href}" style="text-decoration:none">
          <span style="font-size:1.4rem" aria-hidden="true">${i}</span>
          <div class="grow"><div class="row-title">${t}</div><div class="row-sub">${s}</div></div>
          <span class="muted">›</span>
        </a>`).join('')}
    </div>
    ${disclaimer(ESTIMATE_NOTE)}
    ${footerLegal()}`;
}

/* ================= Bills ================= */

const BILL_FIELDS = () => [
  { name: 'name', label: 'Bill name', type: 'text', required: true, placeholder: 'e.g., Electric' },
  { name: 'amount', label: 'Amount ($)', type: 'money', required: true, half: true },
  { name: 'due_date', label: 'Due date', type: 'date', required: true, half: true },
  { name: 'category', label: 'Category', type: 'select', half: true, options: ['Housing', 'Utilities', 'Phone/Internet', 'Insurance', 'Transportation', 'Medical', 'Child care', 'Debt payment', 'Other'] },
  { name: 'frequency', label: 'Repeats', type: 'select', half: true, options: [['monthly', 'Monthly'], ['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly'], ['once', 'One time']] },
  { name: 'payment_method', label: 'Payment method', type: 'text', half: true, placeholder: 'e.g., Debit card' },
  { name: 'reminder_date', label: 'Reminder date', type: 'date', half: true, help: 'A calendar reminder before the due date.' },
  { name: 'autopay', label: 'Autopay is on for this bill', type: 'checkbox' },
  { name: 'owner', label: 'Who pays this bill', type: 'text', half: true, placeholder: 'e.g., Me, Alex…' },
  { ...VIS_FIELD, half: true },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

function advanceDate(iso, frequency) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (frequency === 'weekly') dt.setDate(dt.getDate() + 7);
  else if (frequency === 'biweekly') dt.setDate(dt.getDate() + 14);
  else if (frequency === 'quarterly') dt.setMonth(dt.getMonth() + 3);
  else if (frequency === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
  else dt.setMonth(dt.getMonth() + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function markBillPaid(bill) {
  const payments = bill.payments || [];
  payments.push({ date: todayISO(), amount: num(bill.amount) });
  const patch = { payments };
  if (bill.frequency && bill.frequency !== 'once') patch.due_date = advanceDate(bill.due_date, bill.frequency);
  db.update('bills', bill.id, patch);
  db.insert('outcome_tracking', { kind: 'bill_paid', label: `Paid bill: ${bill.name}`, amount: num(bill.amount) });
  toast(`Marked paid: ${bill.name}`);
}

export function bills(root, _, filter = 'upcoming') {
  const all = db.mine('bills').sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
  const m = monthOf(todayISO());
  const thisMonth = all.filter((b) => monthOf(b.due_date) === m || (b.payments || []).some((p) => monthOf(p.date) === m));
  const paidTotal = all.reduce((t, b) => t + (b.payments || []).filter((p) => monthOf(p.date) === m).reduce((x, p) => x + num(p.amount), 0), 0);
  const unpaidMonth = thisMonth.filter((b) => billStatus(b) !== 'paid');
  const overdue = all.filter((b) => billStatus(b) === 'overdue');
  const pd = nextPayday();

  const views = {
    upcoming: all.filter((b) => billStatus(b) !== 'paid'),
    'before payday': pd ? billsDueBefore(pd.date) : [],
    month: thisMonth,
    paid: all.filter((b) => paidThisCycle(b)),
    overdue,
    all,
  };
  const list = views[filter] || views.upcoming;

  root.innerHTML = `
    ${pageHead('Bills', 'Add, track, and mark bills paid.', `<button class="btn" id="addBill">+ Add bill</button>
      <a class="btn secondary" href="#/calendar">Calendar view</a>`)}
    <div class="grid-2">
      <div class="card"><div class="card-label">This month incoming</div>
        <div class="bignum">${money(thisMonth.reduce((t, b) => t + num(b.amount), 0))}</div>
        <div class="subnum">${thisMonth.length} bill${thisMonth.length === 1 ? '' : 's'}</div></div>
      <div class="card"><div class="card-label">Paid this month</div>
        <div class="bignum good">${money(paidTotal)}</div>
        <div class="subnum">${money(unpaidMonth.reduce((t, b) => t + num(b.amount), 0))} still unpaid</div></div>
    </div>
    ${overdue.length ? `<div class="card" style="border-left:3px solid var(--bad)">
      <strong>⚠️ ${overdue.length} bill${overdue.length === 1 ? ' is' : 's are'} overdue.</strong>
      <span class="muted tiny">Marking a plan with the provider may help avoid late fees.</span></div>` : ''}
    <div class="tabs">
      ${Object.keys(views).map((k) => `<button data-f="${k}" class="${k === filter ? 'active' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}
    </div>
    <div class="rowlist">
      ${list.length ? list.map((b) => {
        const st = billStatus(b);
        return `<div class="rowitem tappable" data-id="${b.id}">
          <div class="grow">
            <div class="row-title">${esc(b.name)} ${b.autopay ? '<span class="badge gray">Autopay</span>' : ''} ${visBadge(b.visibility)}</div>
            <div class="row-sub">${esc(dueLabel(b.due_date))} · ${fmtDateShort(b.due_date)}${b.owner ? ` · ${esc(b.owner)}` : ''}</div>
          </div>
          <div class="right"><div class="row-amt">${money(b.amount)}</div>${statusBadge(st)}</div>
        </div>`;
      }).join('') : empty('🧾', 'No bills here', filter === 'upcoming' ? 'Add your first bill to start your bill calendar.' : 'Nothing matches this view right now.', filter === 'upcoming' ? '' : '')}
    </div>
    ${disclaimer(ESTIMATE_NOTE)}
    ${footerLegal()}`;

  $('#addBill', root).addEventListener('click', () => {
    formModal({
      title: 'Add bill', fields: BILL_FIELDS(),
      initial: { visibility: db.setting('default_visibility', 'private') },
      onSave(d) {
        db.insert('bills', { ...d, payments: [] });
        toast('Bill added');
        bills(root, _, filter);
      },
    });
  });

  $$('[data-f]', root).forEach((b) => b.addEventListener('click', () => bills(root, _, b.dataset.f)));

  $$('[data-id]', root).forEach((row) => row.addEventListener('click', () => {
    const bill = db.get('bills', row.dataset.id);
    if (!bill) return;
    const st = billStatus(bill);
    modal({
      title: bill.name,
      body: `
        <div class="bignum">${money(bill.amount)}</div>
        <p class="muted">${esc(dueLabel(bill.due_date))} · ${fmtDate(bill.due_date)} · ${esc(bill.category || '')} ${statusBadge(st)}</p>
        ${bill.notes ? `<p class="mt1 tiny">${esc(bill.notes)}</p>` : ''}
        <div class="btn-row">
          ${st !== 'paid' ? '<button class="btn" data-paid>Mark paid</button>' : '<button class="btn secondary" data-unpaid>Undo paid</button>'}
          <button class="btn secondary" data-edit>Edit</button>
          <button class="btn danger" data-del>Delete</button>
        </div>`,
      onMount(body, close) {
        const paidBtn = body.querySelector('[data-paid]');
        if (paidBtn) paidBtn.addEventListener('click', () => { markBillPaid(bill); close(); bills(root, _, filter); });
        const unpaidBtn = body.querySelector('[data-unpaid]');
        if (unpaidBtn) unpaidBtn.addEventListener('click', () => {
          const mNow = monthOf(todayISO());
          db.update('bills', bill.id, { payments: (bill.payments || []).filter((p) => monthOf(p.date) !== mNow) });
          close(); bills(root, _, filter);
        });
        body.querySelector('[data-edit]').addEventListener('click', () => {
          close();
          formModal({
            title: 'Edit bill', fields: BILL_FIELDS(), initial: bill,
            onSave(d) {
              if (num(d.amount) > num(bill.amount)) d.prev_amount = num(bill.amount);
              db.update('bills', bill.id, d);
              toast('Bill updated');
              bills(root, _, filter);
            },
          });
        });
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal(`Delete the bill "${bill.name}"? This removes it from your lists and calendar.`, () => {
            db.remove('bills', bill.id); toast('Bill deleted'); bills(root, _, filter);
          });
        });
      },
    });
  }));
}

/* ================= Payday Planner ================= */

export function paydayPlanner(root) {
  const plan = db.setting('payday_plan', {});
  const pd = nextPayday();
  const dueBefore = pd ? billsDueBefore(pd.date) : [];
  const billsTotal = dueBefore.reduce((t, b) => t + num(b.amount), 0);

  const cash = num(plan.cash ?? db.setting('cash_on_hand', ''));
  const food = num(plan.food); const gas = num(plan.gas);
  const savings = num(plan.savings); const other = num(plan.other);
  const needed = billsTotal + food + gas + savings + other;
  const cushion = cash - needed;
  const hasInput = plan.cash !== undefined || db.setting('cash_on_hand') !== null;

  root.innerHTML = `
    ${pageHead('Payday Planner', 'See whether you may have enough until your next paycheck.')}
    ${pd
      ? `<div class="card"><div class="card-label">Next payday</div>
          <div class="bignum">${fmtDateShort(pd.date)}</div>
          <div class="subnum">${pd.amount ? `${money(pd.amount)} expected · ` : ''}${daysUntil(pd.date)} day${daysUntil(pd.date) === 1 ? '' : 's'} away</div>
          <div class="btn-row"><button class="btn small secondary" id="editPd">Change payday</button></div></div>`
      : `<div class="card"><strong>Add your next payday first.</strong>
          <div class="btn-row"><button class="btn" id="editPd">+ Add payday</button></div></div>`}
    <div class="card">
      <h3>What you have and expect to spend</h3>
      <form class="form-grid mt1" id="planForm">
        ${[
          { name: 'cash', label: 'Money available now ($)', type: 'money', half: true, value: plan.cash ?? db.setting('cash_on_hand', '') },
          { name: 'food', label: 'Food until payday ($)', type: 'money', half: true, value: plan.food ?? '' },
          { name: 'gas', label: 'Gas / transportation ($)', type: 'money', half: true, value: plan.gas ?? '' },
          { name: 'savings', label: 'Planned savings ($)', type: 'money', half: true, value: plan.savings ?? '' },
          { name: 'other', label: 'Other planned expenses ($)', type: 'money', half: true, value: plan.other ?? '' },
        ].map((f) => `<div class="field ${f.half ? '' : 'span2'}"><label>${f.label}</label>
          <input type="number" step="0.01" inputmode="decimal" min="0" name="${f.name}" value="${esc(f.value)}"></div>`).join('')}
        <div class="span2"><button class="btn block" type="submit">Update plan</button></div>
      </form>
    </div>
    ${hasInput && pd ? `
      <div class="card">
        <div class="card-label">Estimated cushion before payday</div>
        <div class="bignum ${cushion >= 0 ? 'good' : 'bad'}">${money(Math.abs(cushion))}</div>
        <p class="subnum mt1">${cushion >= 0
          ? `Based on what you entered, you may have about ${money(cushion)} left before payday.`
          : `Based on what you entered, you may be short by about ${money(Math.abs(cushion))} before payday.`}</p>
        ${cushion < 0 ? `<div class="btn-row">
          <a class="btn small" href="#/plans?start=short_before_payday">Make a plan for this</a>
          <a class="btn small secondary" href="#/perks">Check local support</a></div>` : ''}
      </div>` : ''}
    <div class="card">
      <h3>Bills due before payday ${pd ? `(${money(billsTotal)})` : ''}</h3>
      ${dueBefore.length ? `<div class="rowlist mt1">${dueBefore.map((b) => `
        <div class="rowitem"><div class="grow"><div class="row-title">${esc(b.name)}</div>
        <div class="row-sub">${esc(dueLabel(b.due_date))}</div></div><div class="row-amt">${money(b.amount)}</div></div>`).join('')}</div>`
        : `<p class="muted tiny mt1">${pd ? 'No unpaid bills before your next payday. Nice.' : 'Add a payday to see which bills land before it.'}</p>`}
    </div>
    ${disclaimer('Payday Planner results are estimates based on what you entered, for general budgeting and educational purposes only. Review for accuracy. BudgetBloom never guarantees amounts or outcomes.')}
    ${footerLegal()}`;

  $('#editPd', root).addEventListener('click', () => {
    formModal({
      title: pd ? 'Change payday' : 'Add payday',
      fields: [
        { name: 'date', label: 'Payday date', type: 'date', required: true, half: true },
        { name: 'amount', label: 'Expected amount ($)', type: 'money', half: true },
        { name: 'source', label: 'From', type: 'text' },
        { name: 'frequency', label: 'Repeats', type: 'select', options: [['none', 'Just this once'], ['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly']] },
      ],
      initial: pd || {},
      onSave(d) {
        if (pd) db.update('paydays', pd.id, d); else db.insert('paydays', d);
        toast('Payday saved'); paydayPlanner(root);
      },
    });
  });

  $('#planForm', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const next = {};
    for (const k of ['cash', 'food', 'gas', 'savings', 'other']) next[k] = f[k].value === '' ? undefined : num(f[k].value);
    db.setSetting('payday_plan', next);
    db.setSetting('cash_on_hand', next.cash ?? 0);
    paydayPlanner(root);
    toast('Plan updated');
  });
}

/* ================= Paycheck & Overtime Calculator ================= */

const PERIODS = [['weekly', 'Weekly (52/yr)', 52], ['biweekly', 'Every 2 weeks (26/yr)', 26], ['semimonthly', 'Twice a month (24/yr)', 24], ['monthly', 'Monthly (12/yr)', 12]];

export function paycheckCalc(root, _, tab = 'hourly') {
  const saved = db.setting(`paycheck_${tab}`, {});
  const isHourly = tab === 'hourly';

  const fields = isHourly ? [
    ['rate', 'Hourly rate ($)'], ['hours', 'Regular hours this period'], ['ot_hours', 'Overtime hours'],
    ['ot_mult', 'Overtime multiplier (e.g., 1.5)'], ['bonus', 'Bonus / extra pay ($)'],
    ['fed', 'Estimated federal tax withholding ($)'], ['state', 'Estimated state tax withholding ($)'],
    ['ss', 'Social Security ($)'], ['medicare', 'Medicare ($)'],
    ['benefits', 'Benefits deductions ($)'], ['retirement', 'Retirement deductions ($)'], ['other_ded', 'Other deductions ($)'],
  ] : [
    ['salary', 'Annual salary ($)'],
    ['fed', 'Estimated federal tax withholding ($)'], ['state', 'Estimated state tax withholding ($)'],
    ['ss', 'Social Security ($)'], ['medicare', 'Medicare ($)'],
    ['benefits', 'Benefits deductions ($)'], ['retirement', 'Retirement deductions ($)'], ['other_ded', 'Other deductions ($)'],
  ];

  const v = (k) => saved[k] ?? '';
  const period = saved.period || 'biweekly';
  const checksPerYear = (PERIODS.find((p) => p[0] === period) || PERIODS[1])[2];

  let regular = 0; let overtime = 0; let gross = 0;
  if (isHourly) {
    regular = num(saved.rate) * num(saved.hours);
    overtime = num(saved.rate) * (num(saved.ot_mult) || 1.5) * num(saved.ot_hours);
    gross = regular + overtime + num(saved.bonus);
  } else {
    gross = num(saved.salary) / checksPerYear;
    regular = gross;
  }
  const deductions = ['fed', 'state', 'ss', 'medicare', 'benefits', 'retirement', 'other_ded'].reduce((t, k) => t + num(saved[k]), 0);
  const net = gross - deductions;
  const totalHours = num(saved.hours) + num(saved.ot_hours);
  const effective = isHourly && totalHours > 0 ? net / totalHours : null;
  const hasInput = isHourly ? num(saved.rate) > 0 : num(saved.salary) > 0;

  root.innerHTML = `
    ${pageHead('Paycheck & Overtime', 'Estimate gross, deductions, and take-home pay.')}
    <div class="tabs">
      <button data-t="hourly" class="${isHourly ? 'active' : ''}">Hourly + overtime</button>
      <button data-t="salary" class="${!isHourly ? 'active' : ''}">Salary</button>
    </div>
    <div class="card">
      <form class="form-grid" id="pcForm">
        <div class="field"><label>Pay period</label>
          <select name="period">${PERIODS.map(([k, l]) => `<option value="${k}" ${k === period ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        ${fields.map(([k, l]) => `<div class="field"><label>${l}</label>
          <input type="number" step="0.01" inputmode="decimal" min="0" name="${k}" value="${esc(v(k))}"></div>`).join('')}
        <div class="span2"><button class="btn block" type="submit">Calculate estimate</button></div>
      </form>
    </div>
    ${hasInput ? `
      <div class="card">
        <div class="card-label">Estimated net (take-home) pay</div>
        <div class="bignum ${net >= 0 ? 'good' : 'bad'}">${money(net)}</div>
        <div class="rowlist mt2">
          ${[
            ['Estimated gross pay', gross],
            ...(isHourly ? [['Estimated regular pay', regular], ['Estimated overtime pay', overtime]] : []),
            ['Estimated total deductions', -deductions],
          ].map(([l, a]) => `<div class="rowitem"><div class="grow">${l}</div><div class="row-amt">${money(a)}</div></div>`).join('')}
          ${effective !== null ? `<div class="rowitem"><div class="grow">Estimated effective hourly rate (after deductions)</div><div class="row-amt">${money(effective)}/hr</div></div>` : ''}
        </div>
        <h3 class="mt2">Tax withholding summary (estimated)</h3>
        <div class="rowlist mt1">
          ${[['Federal tax withheld', saved.fed], ['State tax withheld', saved.state], ['Social Security', saved.ss], ['Medicare', saved.medicare], ['Benefits deductions', saved.benefits], ['Retirement deductions', saved.retirement]]
            .map(([l, a]) => `<div class="rowitem"><div class="grow">${l}</div><div class="row-amt">${money(num(a))}</div></div>`).join('')}
        </div>
        <div class="btn-row">
          <button class="btn" id="savePc">Save as paycheck estimate</button>
          <a class="btn secondary" href="https://www.irs.gov/individuals/tax-withholding-estimator" target="_blank" rel="noopener">IRS withholding tool</a>
        </div>
      </div>` : ''}
    ${disclaimer('Paycheck and overtime results are estimates based on information entered. Overtime rules vary by jurisdiction, employer policy, and employment classification. BudgetBloom is not a tax adviser, payroll provider, legal adviser, or financial adviser. Review pay, tax, and overtime questions with qualified professionals or official sources.')}
    ${footerLegal()}`;

  $$('[data-t]', root).forEach((b) => b.addEventListener('click', () => paycheckCalc(root, _, b.dataset.t)));

  $('#pcForm', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target; const next = { period: f.period.value };
    for (const [k] of fields) next[k] = f[k].value === '' ? undefined : num(f[k].value);
    db.setSetting(`paycheck_${tab}`, next);
    paycheckCalc(root, _, tab);
  });

  const saveBtn = $('#savePc', root);
  if (saveBtn) saveBtn.addEventListener('click', () => {
    db.insert('paycheck_estimates', { kind: tab, gross, net, deductions, overtime, period, created: todayISO() });
    toast('Estimate saved');
  });
}

/* ================= Subscriptions ================= */

const SUB_FIELDS = () => [
  { name: 'name', label: 'Subscription name', type: 'text', required: true },
  { name: 'amount', label: 'Amount ($)', type: 'money', required: true, half: true },
  { name: 'frequency', label: 'Billed', type: 'select', half: true, options: [['monthly', 'Monthly'], ['yearly', 'Yearly'], ['weekly', 'Weekly']] },
  { name: 'billing_date', label: 'Next billing date', type: 'date', half: true },
  { name: 'category', label: 'Category', type: 'select', half: true, options: ['Entertainment', 'Music', 'Tools', 'Health', 'News', 'Gaming', 'Shopping', 'Kids', 'Other'] },
  { name: 'status', label: 'Status', type: 'select', half: true, options: ['Keep', 'Review', 'Trial', 'Paused', 'Cancelled'] },
  { name: 'trial_end', label: 'Free trial ends', type: 'date', half: true, help: 'Only for trials.' },
  { name: 'cancel_link', label: 'Cancel link (optional)', type: 'url', placeholder: 'https://…' },
  { name: 'notes', label: 'Cancellation / decision notes', type: 'textarea' },
];

export function subscriptions(root) {
  const subs = db.mine('subscriptions').sort((a, b) => String(a.billing_date || '9').localeCompare(String(b.billing_date || '9')));
  const t = subTotals();
  const renewing = subs.filter((s) => { const d = daysUntil(s.billing_date); return s.status !== 'Cancelled' && d !== null && d >= 0 && d <= 7; });
  const trials = subs.filter((s) => s.status === 'Trial' && s.trial_end && daysUntil(s.trial_end) <= 7);

  root.innerHTML = `
    ${pageHead('Subscriptions', 'Track renewals, trials, and what to keep or cut.', '<button class="btn" id="addSub">+ Add subscription</button>')}
    <div class="grid-2">
      <div class="card"><div class="card-label">Monthly total</div><div class="bignum">${money(t.monthly)}</div></div>
      <div class="card"><div class="card-label">Yearly total</div><div class="bignum warn">${money(t.yearly)}</div></div>
    </div>
    ${trials.length ? `<div class="card" style="border-left:3px solid var(--warn)"><strong>⏳ Trial ending soon:</strong> ${trials.map((s) => esc(s.name)).join(', ')}. Decide before it may start billing.</div>` : ''}
    ${renewing.length ? `<div class="card"><strong>🔁 Renewing within 7 days:</strong> ${renewing.map((s) => `${esc(s.name)} (${fmtDateShort(s.billing_date)})`).join(', ')}</div>` : ''}
    <div class="rowlist">
      ${subs.length ? subs.map((s) => `
        <div class="rowitem tappable" data-id="${s.id}">
          <div class="grow"><div class="row-title">${esc(s.name)}</div>
            <div class="row-sub">${s.billing_date ? `Renews ${fmtDateShort(s.billing_date)} · ` : ''}${esc(s.category || '')}</div></div>
          <div class="right"><div class="row-amt">${money(s.amount)}<span class="tiny muted">/${(s.frequency || 'monthly').slice(0, 2)}</span></div>${statusBadge(s.status || 'Keep')}</div>
        </div>`).join('')
      : empty('🔁', 'No subscriptions yet', 'Add streaming, apps, memberships, and trials so renewals never surprise you.')}
    </div>
    ${disclaimer('BudgetBloom helps you track and decide on subscriptions. BudgetBloom does not cancel subscriptions for you — use the provider’s own cancellation process, and save the link here if helpful.')}
    ${footerLegal()}`;

  $('#addSub', root).addEventListener('click', () => {
    formModal({ title: 'Add subscription', fields: SUB_FIELDS(), onSave(d) { db.insert('subscriptions', d); toast('Subscription added'); subscriptions(root); } });
  });

  $$('[data-id]', root).forEach((row) => row.addEventListener('click', () => {
    const s = db.get('subscriptions', row.dataset.id);
    modal({
      title: s.name,
      body: `<div class="bignum">${money(s.amount)}<span class="subnum">/${s.frequency || 'monthly'}</span></div>
        <p class="muted">${s.billing_date ? `Renews ${fmtDate(s.billing_date)} · ` : ''}${statusBadge(s.status || 'Keep')}</p>
        ${s.notes ? `<p class="tiny mt1">${esc(s.notes)}</p>` : ''}
        <div class="btn-row">
          ${s.status !== 'Cancelled' ? '<button class="btn" data-decide>Keep or cancel?</button>' : ''}
          ${s.cancel_link ? `<a class="btn secondary" href="${esc(s.cancel_link)}" target="_blank" rel="noopener">Open cancel page</a>` : ''}
          <button class="btn secondary" data-edit>Edit</button>
          <button class="btn danger" data-del>Delete</button>
        </div>`,
      onMount(body, close) {
        const decideBtn = body.querySelector('[data-decide]');
        if (decideBtn) decideBtn.addEventListener('click', () => {
          close();
          modal({
            title: `Decide: ${s.name}`,
            body: `<p>This costs about <strong>${money(subMonthly(s))}/month</strong> (${money(subMonthly(s) * 12)}/year). Worth it to you right now?</p>
              <div class="btn-row">
                <button class="btn" data-keep>✅ Keep it</button>
                <button class="btn secondary" data-review>🤔 Review later</button>
                <button class="btn danger" data-cancel2>✂️ I cancelled it</button>
              </div>`,
            onMount(b2, c2) {
              b2.querySelector('[data-keep]').addEventListener('click', () => { db.update('subscriptions', s.id, { status: 'Keep' }); db.insert('outcome_tracking', { kind: 'subscription_reviewed', label: `Kept: ${s.name}` }); c2(); subscriptions(root); });
              b2.querySelector('[data-review]').addEventListener('click', () => { db.update('subscriptions', s.id, { status: 'Review' }); c2(); subscriptions(root); });
              b2.querySelector('[data-cancel2]').addEventListener('click', () => { db.update('subscriptions', s.id, { status: 'Cancelled' }); db.insert('outcome_tracking', { kind: 'subscription_cancelled', label: `Cancelled: ${s.name}`, amount: subMonthly(s) }); toast(`That may keep about ${money(subMonthly(s))}/month in your pocket.`); c2(); subscriptions(root); });
            },
          });
        });
        body.querySelector('[data-edit]').addEventListener('click', () => {
          close();
          formModal({ title: 'Edit subscription', fields: SUB_FIELDS(), initial: s, onSave(d) { db.update('subscriptions', s.id, d); subscriptions(root); } });
        });
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal(`Delete "${s.name}" from your tracker?`, () => { db.remove('subscriptions', s.id); subscriptions(root); });
        });
      },
    });
  }));
}

/* ================= Fee Tracker ================= */

const FEE_CATS = ['Late fee', 'Overdraft fee', 'ATM fee', 'Delivery fee', 'Service fee', 'Interest charge', 'Reconnection fee', 'Missed payment fee', 'Other fee'];

export function fees(root) {
  const all = db.mine('fees').sort((a, b) => String(b.date).localeCompare(String(a.date)));
  root.innerHTML = `
    ${pageHead('Fee Tracker', 'Fees are some of the quietest money leaks.', '<button class="btn" id="addFee">+ Add fee</button>')}
    <div class="grid-2">
      <div class="card"><div class="card-label">Fees this month</div><div class="bignum bad">${money(feesThisMonth())}</div></div>
      <div class="card"><div class="card-label">Fees this year</div><div class="bignum warn">${money(feesThisYear())}</div></div>
    </div>
    <div class="rowlist">
      ${all.length ? all.map((f) => `
        <div class="rowitem tappable" data-id="${f.id}">
          <div class="grow"><div class="row-title">${esc(f.name || f.category)}</div>
          <div class="row-sub">${esc(f.category || '')} · ${fmtDateShort(f.date)}</div></div>
          <div class="row-amt">${money(f.amount)}</div>
        </div>`).join('')
      : empty('🏷️', 'No fees logged', 'Each time a fee hits — late, overdraft, ATM, delivery — log it here. Seeing the total is the first step to shrinking it.')}
    </div>
    ${footerLegal()}`;

  const FEE_FIELDS = [
    { name: 'category', label: 'Fee type', type: 'select', options: FEE_CATS, required: true },
    { name: 'name', label: 'Short label', type: 'text', placeholder: 'e.g., Bank overdraft', half: true },
    { name: 'amount', label: 'Amount ($)', type: 'money', required: true, half: true },
    { name: 'date', label: 'Date charged', type: 'date', required: true, value: todayISO() },
  ];
  $('#addFee', root).addEventListener('click', () => {
    formModal({ title: 'Add fee', fields: FEE_FIELDS, onSave(d) { db.insert('fees', d); fees(root); } });
  });
  $$('[data-id]', root).forEach((r) => r.addEventListener('click', () => {
    const f = db.get('fees', r.dataset.id);
    confirmModal(`Delete this ${money(f.amount)} ${f.category || 'fee'} entry?`, () => { db.remove('fees', f.id); fees(root); }, { yesLabel: 'Delete entry' });
  }));
}

/* ================= Grocery Budget Planner ================= */

export function grocery(root) {
  const g = latestGrocery();
  const spent = g ? num(g.grocery_spent) + num(g.eating_out_spent) + num(g.delivery_spent) : 0;
  const target = g ? num(g.weekly_target) + num(g.eating_out_target) : 0;
  const pct = target > 0 ? Math.min(100, Math.round(spent / target * 100)) : 0;

  root.innerHTML = `
    ${pageHead('Grocery Budget Planner', 'See food spending clearly — no shame, no judgment.', `<button class="btn" id="editG">${g ? 'Update this week' : '+ Set up'}</button>`)}
    ${g ? `
      <div class="card">
        <div class="card-label">This week's food spending</div>
        <div class="bignum ${spent > target && target > 0 ? 'warn' : ''}">${money(spent)}</div>
        <div class="subnum">of a ${money(target)} weekly target${g.household_size ? ` · household of ${g.household_size}` : ''}</div>
        <div class="meter mt1"><div class="${pct >= 100 ? 'bad' : pct >= 85 ? 'warn' : ''}" style="width:${pct}%"></div></div>
        <div class="rowlist mt2">
          ${[['🛒 Groceries', g.grocery_spent, g.weekly_target], ['🍔 Eating out', g.eating_out_spent, g.eating_out_target], ['🛵 Delivery', g.delivery_spent, null]]
            .map(([l, a, tg]) => `<div class="rowitem"><div class="grow">${l}${tg ? `<div class="row-sub">target ${money(tg)}</div>` : ''}</div><div class="row-amt">${money(num(a))}</div></div>`).join('')}
        </div>
        ${g.notes ? `<p class="tiny muted mt1">${esc(g.notes)}</p>` : ''}
        ${spent > target && target > 0 ? `<p class="tiny mt1">You're about ${money(spent - target)} over target this week. That's information, not a verdict — small swaps may help next week.</p>` : ''}
      </div>`
    : empty('🛒', 'Set a food target', 'Pick a weekly grocery and eating-out target. Then log what you actually spend — that gap is where leaks hide.')}
    ${footerLegal()}`;

  $('#editG', root).addEventListener('click', () => {
    formModal({
      title: 'Grocery week',
      fields: [
        { name: 'weekly_target', label: 'Weekly grocery target ($)', type: 'money', half: true, required: true },
        { name: 'household_size', label: 'Household size', type: 'number', half: true },
        { name: 'eating_out_target', label: 'Eating-out target ($)', type: 'money', half: true },
        { name: 'grocery_spent', label: 'Groceries spent so far ($)', type: 'money', half: true },
        { name: 'eating_out_spent', label: 'Eating out spent ($)', type: 'money', half: true },
        { name: 'delivery_spent', label: 'Delivery spent ($)', type: 'money', half: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ],
      initial: g || {},
      onSave(d) {
        if (g) db.update('grocery_budgets', g.id, d);
        else db.insert('grocery_budgets', { ...d, week_of: todayISO() });
        grocery(root);
      },
    });
  });
}

/* ================= Debt Payment Tracker ================= */

const DEBT_FIELDS = () => [
  { name: 'name', label: 'Debt name', type: 'text', required: true, placeholder: 'e.g., Credit card' },
  { name: 'balance', label: 'Current balance ($)', type: 'money', required: true, half: true },
  { name: 'min_payment', label: 'Minimum payment ($)', type: 'money', half: true },
  { name: 'due_date', label: 'Next payment due', type: 'date', half: true },
  { name: 'interest_rate', label: 'Interest rate % (optional)', type: 'number', step: '0.1', half: true },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

export function debts(root) {
  const all = db.mine('debts');
  const totalBal = all.reduce((t, d) => t + num(d.balance), 0);
  root.innerHTML = `
    ${pageHead('Debt Payment Tracker', 'Organize balances, due dates, and payment reminders.', '<button class="btn" id="addDebt">+ Add debt</button>')}
    ${all.length ? `<div class="card"><div class="card-label">Total balance entered</div><div class="bignum">${money(totalBal)}</div></div>` : ''}
    <div class="rowlist">
      ${all.length ? all.map((d) => {
        const paidPct = d.start_balance ? Math.max(0, Math.round((1 - num(d.balance) / num(d.start_balance)) * 100)) : null;
        return `<div class="rowitem tappable" data-id="${d.id}">
          <div class="grow"><div class="row-title">${esc(d.name)}</div>
            <div class="row-sub">${d.min_payment ? `Min ${money(d.min_payment)} · ` : ''}${d.due_date ? esc(dueLabel(d.due_date)) : ''}${d.interest_rate ? ` · ${d.interest_rate}% rate` : ''}</div>
            ${paidPct !== null ? `<div class="meter"><div style="width:${paidPct}%"></div></div>` : ''}</div>
          <div class="row-amt">${money(d.balance)}</div>
        </div>`;
      }).join('')
      : empty('💳', 'No debts tracked', 'Add balances and minimum payments to keep due dates organized in one place.')}
    </div>
    ${disclaimer('This tracker only helps you organize debt information and payment reminders. BudgetBloom does not repair credit, settle debt, negotiate with creditors, remove credit history, or guarantee any financial outcome.')}
    ${footerLegal()}`;

  $('#addDebt', root).addEventListener('click', () => {
    formModal({ title: 'Add debt', fields: DEBT_FIELDS(), onSave(d) { db.insert('debts', { ...d, start_balance: d.balance }); debts(root); } });
  });

  $$('[data-id]', root).forEach((row) => row.addEventListener('click', () => {
    const d = db.get('debts', row.dataset.id);
    modal({
      title: d.name,
      body: `<div class="bignum">${money(d.balance)}</div>
        <p class="muted tiny">${d.min_payment ? `Minimum payment ${money(d.min_payment)} · ` : ''}${d.due_date ? `due ${fmtDate(d.due_date)}` : ''}</p>
        <div class="btn-row">
          <button class="btn" data-pay>Log a payment</button>
          <button class="btn secondary" data-edit>Edit</button>
          <button class="btn danger" data-del>Delete</button>
        </div>`,
      onMount(body, close) {
        body.querySelector('[data-pay]').addEventListener('click', () => {
          close();
          formModal({
            title: `Payment on ${d.name}`,
            fields: [{ name: 'amount', label: 'Payment amount ($)', type: 'money', required: true }],
            onSave(p) {
              const newBal = Math.max(0, num(d.balance) - num(p.amount));
              db.update('debts', d.id, { balance: newBal, due_date: d.due_date && d.due_date <= todayISO() ? advanceDate(d.due_date, 'monthly') : d.due_date });
              db.insert('outcome_tracking', { kind: 'debt_payment', label: `Paid ${money(p.amount)} on ${d.name}`, amount: num(p.amount) });
              toast('Payment logged'); debts(root);
            },
          });
        });
        body.querySelector('[data-edit]').addEventListener('click', () => {
          close();
          formModal({ title: 'Edit debt', fields: DEBT_FIELDS(), initial: d, onSave(p) { db.update('debts', d.id, p); debts(root); } });
        });
        body.querySelector('[data-del]').addEventListener('click', () => {
          close();
          confirmModal(`Delete "${d.name}"?`, () => { db.remove('debts', d.id); debts(root); });
        });
      },
    });
  }));
}

/* ================= Leaks screen ================= */

const LEAK_STATUSES = ['New', 'Reviewing', 'Fixed', 'Ignored', 'Needs more info'];

export function leaks(root, _, show = 'open') {
  const all = computeLeaks();
  const list = show === 'open' ? all.filter((l) => !['Fixed', 'Ignored'].includes(l.status)) : all;
  const monthlyTotal = list.reduce((t, l) => t + (l.per === 'week' ? l.amount * 52 / 12 : l.amount), 0);

  root.innerHTML = `
    ${pageHead('Possible Money Leaks', 'Estimated, based on information you entered. Review each one — you decide what counts.')}
    <div class="card"><div class="card-label">Possible leak total</div>
      <div class="bignum warn">${money(monthlyTotal)}<span class="subnum">/month est.</span></div>
      <div class="subnum">${list.length} item${list.length === 1 ? '' : 's'} to review</div></div>
    <div class="tabs">
      <button data-s="open" class="${show === 'open' ? 'active' : ''}">Open</button>
      <button data-s="all" class="${show === 'all' ? 'active' : ''}">All</button>
    </div>
    ${list.length ? list.map((l) => `
      <div class="card">
        <div class="spread"><h3>${esc(l.title)}</h3>${statusBadge(l.status)}</div>
        <div class="bignum warn" style="font-size:1.4rem">${money(l.amount)}<span class="subnum">/${l.per} est.</span></div>
        <p class="tiny mt1">${esc(l.why)}</p>
        <p class="tiny muted">Suggested: ${esc(l.action)}</p>
        <div class="btn-row">
          <a class="btn small" href="${l.href}">Review this</a>
          <select class="btn small secondary" data-status="${esc(l.key)}" aria-label="Leak status" style="appearance:auto">
            ${LEAK_STATUSES.map((s) => `<option ${s === l.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>`).join('')
    : empty('🔍', 'No open leaks found', 'Based on what you’ve entered so far, nothing needs review. Add bills, subscriptions, and fees to find more.')}
    ${disclaimer('Leak amounts are estimates based on information entered. You may want to check each one — BudgetBloom never decides for you and never guarantees savings.')}
    ${footerLegal()}`;

  $$('[data-s]', root).forEach((b) => b.addEventListener('click', () => leaks(root, _, b.dataset.s)));
  $$('select[data-status]', root).forEach((sel) => sel.addEventListener('change', () => {
    const key = sel.dataset.status;
    const existing = db.mine('money_leaks').find((x) => x.key === key);
    if (existing) db.update('money_leaks', existing.id, { status: sel.value });
    else db.insert('money_leaks', { key, status: sel.value });
    if (sel.value === 'Fixed') db.insert('outcome_tracking', { kind: 'leak_fixed', label: `Leak marked fixed: ${key}` });
    leaks(root, _, show);
  }));
}

/* ================= Money Leak Report ================= */

export function leakReport(root) {
  const subs = subTotals();
  const leaksList = openLeaks();
  const g = latestGrocery();
  const m = monthOf(todayISO());
  const feeRows = db.mine('fees').filter((f) => monthOf(f.date) === m);
  const byCat = {};
  for (const f of feeRows) byCat[f.category || 'Other fee'] = (byCat[f.category || 'Other fee'] || 0) + num(f.amount);
  const increased = db.mine('bills').filter((b) => b.prev_amount && num(b.amount) > num(b.prev_amount));
  const interest = db.mine('debts').reduce((t, d) => t + (d.interest_rate ? num(d.balance) * num(d.interest_rate) / 100 / 12 : 0), 0);

  const topMove = leaksList[0];

  root.innerHTML = `
    ${pageHead('Money Leak Report', `For ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} — estimated, based on what you entered.`)}
    <div class="grid-2">
      <div class="card"><div class="card-label">Subscriptions</div><div class="bignum">${money(subs.monthly)}</div><div class="subnum">/month · ${money(subs.yearly)}/yr</div></div>
      <div class="card"><div class="card-label">Fees this month</div><div class="bignum bad">${money(feesThisMonth())}</div></div>
    </div>
    <div class="card">
      <h3>Fees by type</h3>
      ${Object.keys(byCat).length ? `<div class="rowlist mt1">${Object.entries(byCat).map(([c, a]) => `
        <div class="rowitem"><div class="grow">${esc(c)}</div><div class="row-amt">${money(a)}</div></div>`).join('')}</div>`
      : '<p class="muted tiny mt1">No fees logged this month.</p>'}
    </div>
    ${g ? `<div class="card"><h3>Food spending this week</h3>
      <div class="rowlist mt1">
        ${[['Groceries', g.grocery_spent], ['Eating out', g.eating_out_spent], ['Delivery', g.delivery_spent]].map(([l, a]) => `<div class="rowitem"><div class="grow">${l}</div><div class="row-amt">${money(num(a))}</div></div>`).join('')}
      </div></div>` : ''}
    ${increased.length ? `<div class="card"><h3>Bills that increased</h3>
      <div class="rowlist mt1">${increased.map((b) => `<div class="rowitem"><div class="grow">${esc(b.name)}</div><div class="row-amt">${money(b.prev_amount)} → ${money(b.amount)}</div></div>`).join('')}</div></div>` : ''}
    ${interest > 0 ? `<div class="card"><h3>Estimated debt interest</h3><div class="bignum warn" style="font-size:1.4rem">${money(interest)}<span class="subnum">/month est.</span></div></div>` : ''}
    ${topMove ? `<div class="bestmove">
      <div class="bm-label">One recommended money move</div>
      <h3>${esc(topMove.title)}</h3>
      <p>${esc(topMove.action)}</p>
      <a class="btn" href="${topMove.href}">Do it now</a>
    </div>` : ''}
    ${disclaimer(ESTIMATE_NOTE)}
    ${footerLegal()}`;
}

/* ================= Weekly Review ================= */

export function weeklyReview(root) {
  const pd = nextPayday();
  const leaksList = openLeaks();
  const outcomes = db.mine('outcome_tracking').slice(-8).reverse();
  const dueSoon = db.mine('bills').filter((b) => { const d = daysUntil(b.due_date); return billStatus(b) !== 'paid' && d !== null && d >= 0 && d <= 7; });

  const QUESTIONS = [
    'Did any bill surprise you this week?',
    'Is there one subscription you did not use?',
    'Did any fee hit this week? Log it.',
    'Is your next payday on the calendar?',
    'Pick one small money move for next week.',
  ];
  const checked = new Set(db.setting('weekly_checks', []));

  root.innerHTML = `
    ${pageHead('Weekly Review', 'Five quiet minutes to stay ahead of the week.')}
    <div class="card">
      <h3>This week at a glance</h3>
      <div class="rowlist mt1">
        <div class="rowitem"><div class="grow">Bills due in the next 7 days</div><div class="row-amt">${dueSoon.length}</div></div>
        <div class="rowitem"><div class="grow">Open possible leaks</div><div class="row-amt">${leaksList.length}</div></div>
        <div class="rowitem"><div class="grow">Next payday</div><div class="row-amt">${pd ? fmtDateShort(pd.date) : '—'}</div></div>
        <div class="rowitem"><div class="grow">Fees this month</div><div class="row-amt">${money(feesThisMonth())}</div></div>
      </div>
    </div>
    <div class="card">
      <h3>Check-in</h3>
      ${QUESTIONS.map((q, i) => `<div class="checkline">
        <input type="checkbox" id="wq${i}" data-q="${i}" ${checked.has(i) ? 'checked' : ''}>
        <label for="wq${i}">${q}</label></div>`).join('')}
      <div class="btn-row"><button class="btn" id="saveReview">Save this week's review</button></div>
    </div>
    ${outcomes.length ? `<div class="card"><h3>Recent wins & actions</h3>
      <div class="rowlist mt1">${outcomes.map((o) => `<div class="rowitem"><div class="grow"><div class="row-title" style="font-weight:600">${esc(o.label)}</div>
        <div class="row-sub">${fmtDateShort(o.created_at)}</div></div></div>`).join('')}</div></div>` : ''}
    ${footerLegal()}`;

  $$('input[data-q]', root).forEach((c) => c.addEventListener('change', () => {
    const set = new Set(db.setting('weekly_checks', []));
    c.checked ? set.add(Number(c.dataset.q)) : set.delete(Number(c.dataset.q));
    db.setSetting('weekly_checks', [...set]);
  }));
  $('#saveReview', root).addEventListener('click', () => {
    db.insert('weekly_reviews', { week_of: todayISO(), leaks_open: leaksList.length, fees: feesThisMonth(), checks: db.setting('weekly_checks', []) });
    db.setSetting('weekly_checks', []);
    db.setSetting('last_review', todayISO());
    toast('Weekly review saved — nice habit.');
    weeklyReview(root);
  });
}
