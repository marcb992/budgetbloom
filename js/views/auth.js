/* Welcome, signup/login, password reset, and Money Reset onboarding. */

import { db, session } from '../db.js';
import { $, $$, esc, toast, fieldHTML, readForm, footerLegal, MAIN_DISCLAIMER, formModal, money, todayISO } from '../ui.js';
import { loadDemoData } from '../seed.js';
import { applyAppearance, THEMES, FONTS } from '../main.js';

export function welcome(root) {
  root.innerHTML = `
    <div class="hero">
      <div class="hero-logo" aria-hidden="true">🌿</div>
      <h1>BudgetBloom</h1>
      <p class="tagline">Find money leaks. Plan your bills. Keep more cash.</p>
      <p class="tagline2">Plan your money. Find support. Connect locally.</p>
      <div class="hero-ctas">
        <a class="btn block" href="#/auth?mode=signup">Start Money Reset</a>
        <button class="btn secondary block" id="demoBtn">View Demo</button>
        <a class="btn ghost block" href="#/auth?mode=login">I already have an account</a>
      </div>
    </div>
    <div class="card">
      <h3>What BudgetBloom helps you do</h3>
      <div class="rowlist mt1">
        ${[
          ['💵', 'Plan your money', 'See what is left before payday and which bills come first.'],
          ['🔍', 'Find money leaks', 'Spot subscriptions, fees, and creeping bills worth a second look.'],
          ['📅', 'Track bills & paydays', 'One family calendar for bills, paychecks, and reminders.'],
          ['📄', 'Organize documents', 'Pay stubs, statements, and bills in one private place.'],
          ['🎁', 'Find local support', 'Discounts, assistance programs, and resources near you.'],
          ['⚖️', 'Get organized for legal help', 'Put workplace concerns in order before contacting a professional.'],
          ['🗝️', 'Protect what matters', 'A locked Legacy Vault for important life documents.'],
        ].map(([i, t, s]) => `
          <div class="rowitem"><span style="font-size:1.4rem" aria-hidden="true">${i}</span>
            <div class="grow"><div class="row-title">${t}</div><div class="row-sub">${s}</div></div>
          </div>`).join('')}
      </div>
    </div>
    <div class="disclaimer">${esc(MAIN_DISCLAIMER)}</div>
    ${footerLegal()}`;

  $('#demoBtn', root).addEventListener('click', async () => {
    let u = db.raw().users.find((x) => x.email === 'demo@budgetbloom.app' && !x.deleted_at);
    if (!u) {
      u = await session.signup({ name: 'Demo User', email: 'demo@budgetbloom.app', password: 'demo-pass-1234' });
      loadDemoData();
      db.setSetting('onboarded', true);
    } else {
      db.raw().session = u.id;
    }
    applyAppearance();
    toast('Demo data loaded — explore freely');
    location.hash = '#/home';
  });
}

export function authScreen(root, param) {
  const mode = (location.hash.includes('mode=login')) ? 'login'
    : (location.hash.includes('mode=reset')) ? 'reset' : 'signup';

  const fields = mode === 'signup'
    ? [
        { name: 'name', label: 'Your name', type: 'text', required: true, placeholder: 'First name is fine' },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'password', label: 'Password', type: 'password', required: true, help: 'At least 8 characters.' },
      ]
    : mode === 'reset'
      ? [
          { name: 'email', label: 'Email', type: 'email', required: true },
          { name: 'password', label: 'New password', type: 'password', required: true, help: 'At least 8 characters.' },
        ]
      : [
          { name: 'email', label: 'Email', type: 'email', required: true },
          { name: 'password', label: 'Password', type: 'password', required: true },
        ];

  const titles = { signup: 'Create your account', login: 'Welcome back', reset: 'Reset your password' };
  root.innerHTML = `
    <div class="hero" style="padding-bottom:.5rem">
      <div class="hero-logo" aria-hidden="true">🌿</div>
      <h1 style="font-size:1.5rem">${titles[mode]}</h1>
    </div>
    <div class="card" style="max-width:420px;margin:0 auto">
      <form novalidate>
        ${fields.map((f) => fieldHTML(f)).join('')}
        ${mode === 'signup' ? `<div class="field-check">
          <input type="checkbox" id="agree"><label for="agree">I agree to the <a href="#/legalpages/terms">Terms</a> and <a href="#/legalpages/privacy">Privacy Notice</a>.</label>
        </div>` : ''}
        <button class="btn block" type="submit">${mode === 'signup' ? 'Create account & start Money Reset' : mode === 'reset' ? 'Reset password' : 'Log in'}</button>
      </form>
      <div class="center mt2">
        ${mode === 'login' ? `<a class="tiny" href="#/auth?mode=reset">Forgot password?</a><br><a class="tiny" href="#/auth?mode=signup">New here? Create an account</a>` : ''}
        ${mode === 'signup' ? `<a class="tiny" href="#/auth?mode=login">Already have an account? Log in</a>` : ''}
        ${mode === 'reset' ? `<a class="tiny" href="#/auth?mode=login">Back to log in</a>` : ''}
      </div>
    </div>
    <p class="fineprint center mt2" style="max-width:420px;margin:1rem auto">
      Accounts in this version are stored privately on this device. Cloud accounts arrive when the secure backend (Supabase) is connected.
    </p>
    ${footerLegal()}`;

  root.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = readForm(root, fields);
    try {
      if (mode === 'signup') {
        if (!root.querySelector('#agree').checked) { toast('Please agree to the Terms and Privacy Notice first.'); return; }
        if ((data.password || '').length < 8) { toast('Password needs at least 8 characters.'); return; }
        await session.signup(data);
        db.insert('legal_acceptances', { doc: 'terms+privacy', accepted_at: new Date().toISOString() });
        applyAppearance();
        location.hash = '#/onboarding';
      } else if (mode === 'reset') {
        if ((data.password || '').length < 8) { toast('Password needs at least 8 characters.'); return; }
        await session.resetPassword(data.email, data.password);
        toast('Password updated. You can log in now.');
        location.hash = '#/auth?mode=login';
      } else {
        await session.login(data.email, data.password);
        applyAppearance();
        location.hash = db.setting('onboarded') ? '#/home' : '#/onboarding';
      }
    } catch (err) {
      toast(err.message);
    }
  });
}

/* ---------------- Money Reset onboarding ---------------- */

const STEPS = [
  { id: 'income', label: 'Add income', ico: '💼' },
  { id: 'payday', label: 'Add your next payday', ico: '📆' },
  { id: 'bills', label: 'Add bills', ico: '🧾' },
  { id: 'subs', label: 'Add subscriptions', ico: '🔁' },
  { id: 'debts', label: 'Add debts (optional)', ico: '💳' },
  { id: 'grocery', label: 'Set a grocery target', ico: '🛒' },
  { id: 'savings', label: 'Set a savings goal', ico: '🌱' },
  { id: 'leaks', label: 'Review possible leaks', ico: '🔍' },
  { id: 'theme', label: 'Pick a theme & font', ico: '🎨' },
  { id: 'privacy', label: 'Set your privacy preference', ico: '🔐' },
];

export function onboarding(root) {
  const doneSet = new Set(db.setting('reset_steps', []));
  const u = session.user();

  function stepRow(s) {
    const done = doneSet.has(s.id);
    return `<button class="rowitem tappable ${done ? 'done' : ''}" data-step="${s.id}" style="width:100%;text-align:left">
      <span style="font-size:1.3rem" aria-hidden="true">${done ? '✅' : s.ico}</span>
      <div class="grow"><div class="row-title">${esc(s.label)}</div></div>
      <span class="muted">›</span>
    </button>`;
  }

  root.innerHTML = `
    <div class="page-head">
      <h2>Money Reset</h2>
      <p>Welcome, ${esc(u.name)}. Work through these steps in any order. You can skip anything and come back later.</p>
    </div>
    <div class="meter"><div style="width:${Math.round(doneSet.size / STEPS.length * 100)}%"></div></div>
    <p class="tiny muted mb0">${doneSet.size} of ${STEPS.length} steps done</p>
    <div class="rowlist mt2">${STEPS.map(stepRow).join('')}</div>
    <div class="btn-row">
      <button class="btn" id="finishBtn">${doneSet.size >= 3 ? 'Finish Money Reset' : 'Skip for now — go to Home'}</button>
    </div>
    ${footerLegal()}`;

  function markDone(id) {
    doneSet.add(id);
    db.setSetting('reset_steps', [...doneSet]);
    onboarding(root);
  }

  $$('[data-step]', root).forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.step;
    const handlers = {
      income() {
        formModal({
          title: 'Add income', submitLabel: 'Save income',
          fields: [
            { name: 'name', label: 'Income source', type: 'text', required: true, placeholder: 'e.g., Main job' },
            { name: 'type', label: 'Pay type', type: 'select', options: [['hourly', 'Hourly'], ['salary', 'Salary'], ['other', 'Other']], half: true },
            { name: 'frequency', label: 'How often you are paid', type: 'select', options: [['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly'], ['irregular', 'Irregular']], half: true },
            { name: 'amount', label: 'Typical take-home pay per check ($)', type: 'money', required: true },
          ],
          onSave(d) { db.insert('income', d); toast('Income saved'); markDone('income'); },
        });
      },
      payday() {
        formModal({
          title: 'Add your next payday', submitLabel: 'Save payday',
          fields: [
            { name: 'date', label: 'Next payday', type: 'date', required: true, half: true },
            { name: 'amount', label: 'Expected amount ($)', type: 'money', half: true },
            { name: 'source', label: 'From', type: 'text', placeholder: 'e.g., Main job' },
            { name: 'frequency', label: 'Repeats', type: 'select', options: [['none', 'Just this once'], ['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly']] },
          ],
          onSave(d) { db.insert('paydays', d); toast('Payday saved'); markDone('payday'); },
        });
      },
      bills() { db.setSetting('return_to', '#/onboarding'); markDone('bills'); location.hash = '#/money/bills'; },
      subs() { db.setSetting('return_to', '#/onboarding'); markDone('subs'); location.hash = '#/money/subscriptions'; },
      debts() { db.setSetting('return_to', '#/onboarding'); markDone('debts'); location.hash = '#/money/debts'; },
      grocery() {
        formModal({
          title: 'Grocery target', submitLabel: 'Save target',
          fields: [
            { name: 'weekly_target', label: 'Weekly grocery target ($)', type: 'money', required: true, half: true },
            { name: 'household_size', label: 'People in household', type: 'number', half: true, value: 1 },
            { name: 'eating_out_target', label: 'Weekly eating-out target ($)', type: 'money', half: true },
          ],
          onSave(d) { db.insert('grocery_budgets', { ...d, week_of: todayISO() }); toast('Grocery target saved'); markDone('grocery'); },
        });
      },
      savings() {
        formModal({
          title: 'Savings goal', submitLabel: 'Save goal',
          fields: [
            { name: 'name', label: 'Goal name', type: 'text', required: true, placeholder: 'e.g., Emergency cushion' },
            { name: 'target', label: 'Target amount ($)', type: 'money', required: true, half: true },
            { name: 'saved', label: 'Saved so far ($)', type: 'money', half: true, value: 0 },
          ],
          onSave(d) { db.insert('savings_goals', d); toast('Savings goal saved'); markDone('savings'); },
        });
      },
      leaks() { markDone('leaks'); location.hash = '#/money/leaks'; },
      theme() { db.setSetting('return_to', '#/onboarding'); markDone('theme'); location.hash = '#/profile/theme'; },
      privacy() {
        formModal({
          title: 'Privacy preference', submitLabel: 'Save preference',
          fields: [{
            name: 'default_visibility', label: 'When I add new items, make them…', type: 'select',
            options: [['private', '🔐 Private — only me (recommended)'], ['shared', '👪 Shared with my household']],
            value: db.setting('default_visibility', 'private'),
          }],
          footnote: 'Your budget data, documents, Workplace File, and Legacy Vault are private by default. You choose what to share, every time.',
          onSave(d) { db.setSetting('default_visibility', d.default_visibility); toast('Privacy preference saved'); markDone('privacy'); },
        });
      },
    };
    handlers[id]();
  }));

  $('#finishBtn', root).addEventListener('click', () => {
    db.setSetting('onboarded', true);
    toast('Money Reset saved — welcome to BudgetBloom');
    location.hash = '#/home';
  });
}
