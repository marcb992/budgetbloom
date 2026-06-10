/* Home dashboard — understandable in under 5 seconds.
   Find → Warn → Plan → Act → Review. */

import { db, session } from '../db.js';
import { $, esc, money, num, fmtDateShort, daysUntil, todayISO, footerLegal, MAIN_DISCLAIMER } from '../ui.js';
import { nextPayday, billsDueBefore, billStatus, subTotals, openLeaks, feesThisMonth } from './money.js';

/* ---------------- Today's Best Move (one clear action) ---------------- */

export function bestMove() {
  const pd = nextPayday();
  const bills = db.mine('bills');
  const subs = db.mine('subscriptions');
  const leaks = openLeaks();
  const overdue = bills.filter((b) => billStatus(b) === 'overdue');
  const dueToday = bills.filter((b) => billStatus(b) === 'unpaid' && daysUntil(b.due_date) === 0);

  if (bills.length === 0) return { title: 'Add your first bill', why: 'Your bill calendar starts with one bill. Two minutes, big payoff.', href: '#/money/bills', cta: 'Add a bill' };
  if (!pd) return { title: 'Add your next payday', why: 'Knowing payday lets BudgetBloom show what is due before the money arrives.', href: '#/money/payday', cta: 'Add payday' };
  if (dueToday.length) return { title: `Pay or plan: ${dueToday[0].name} is due today`, why: 'Handling it today may avoid a late fee.', href: '#/money/bills', cta: 'Open bills' };
  if (overdue.length) return { title: `Check on ${overdue[0].name}`, why: 'It looks overdue. Contacting the provider may stop late fees from stacking.', href: '#/money/bills', cta: 'Open bills' };
  const trial = subs.find((s) => s.status === 'Trial' && s.trial_end && daysUntil(s.trial_end) <= 5 && daysUntil(s.trial_end) >= -3);
  if (trial) return { title: `Decide on the ${trial.name} trial`, why: 'It may start billing soon. Keep it or cancel it — your call.', href: '#/money/subscriptions', cta: 'Decide now' };
  const review = subs.find((s) => s.status === 'Review');
  if (review) return { title: `Review one subscription: ${review.name}`, why: `About ${money(num(review.amount))}/month. Worth it right now?`, href: '#/money/subscriptions', cta: 'Review it' };
  if (leaks.length) return { title: leaks[0].title, why: leaks[0].action, href: '#/money/leaks', cta: 'Review leak' };
  if (subs.length === 0) return { title: 'Add your subscriptions', why: 'Renewals are the most common quiet leak. List them once and relax.', href: '#/money/subscriptions', cta: 'Add subscriptions' };
  if (db.mine('documents').length === 0) return { title: 'Upload your latest pay stub', why: 'It starts your private document file and helps your paycheck numbers.', href: '#/docs', cta: 'Open documents' };
  const lastReview = db.setting('last_review');
  if (!lastReview || daysUntil(lastReview) <= -7) return { title: 'Do your weekly money review', why: 'Five minutes keeps the whole week calmer.', href: '#/money/review', cta: 'Start review' };
  if (db.mine('saved_perks').length === 0) return { title: 'Save one local support program', why: 'Browse Perks and save anything that may help your household later.', href: '#/perks', cta: 'Browse perks' };
  return { title: 'Update your Legacy Vault', why: 'A few minutes now saves your family hours later.', href: '#/legacy', cta: 'Open vault' };
}

/* ---------------- dashboard ---------------- */

export function render(root) {
  const u = session.user();
  const pd = nextPayday();
  const cash = num(db.setting('cash_on_hand', 0));
  const dueBefore = pd ? billsDueBefore(pd.date) : [];
  const dueBeforeTotal = dueBefore.reduce((t, b) => t + num(b.amount), 0);
  const leftover = cash - dueBeforeTotal;
  const bills = db.mine('bills');
  const dueSoon = bills.filter((b) => { const d = daysUntil(b.due_date); return billStatus(b) !== 'paid' && d !== null && d >= 0 && d <= 7; });
  const overdue = bills.filter((b) => billStatus(b) === 'overdue');
  const subs = subTotals();
  const renewing = db.mine('subscriptions').filter((s) => { const d = daysUntil(s.billing_date); return s.status !== 'Cancelled' && d !== null && d >= 0 && d <= 7; });
  const leaks = openLeaks();
  const docsToReview = db.mine('documents').filter((d) => d.needs_review);
  const move = bestMove();
  const onboarded = db.setting('onboarded');
  const vaultTouched = db.setting('vault_pin_hash');
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  root.innerHTML = `
    <div class="page-head">
      <h2>${greet}, ${esc((u.name || '').split(' ')[0])} 🌿</h2>
      <p>Plan your money. Find support. Connect locally.</p>
    </div>

    ${!onboarded ? `<div class="card" style="border-left:3px solid var(--accent)">
      <strong>Finish your Money Reset</strong>
      <p class="tiny muted">A few quick steps make everything below smarter.</p>
      <div class="btn-row"><a class="btn small" href="#/onboarding">Continue setup</a></div></div>` : ''}

    <div class="bestmove">
      <div class="bm-label">⭐ Today's Best Move</div>
      <h3>${esc(move.title)}</h3>
      <p>${esc(move.why)}</p>
      <a class="btn" href="${move.href}">${esc(move.cta)}</a>
    </div>

    <div class="grid-2">
      <a class="card tappable" href="#/money/payday" style="text-decoration:none;color:inherit">
        <div class="card-label">Money until payday</div>
        <div class="bignum ${leftover >= 0 ? 'good' : 'bad'}">${money(Math.abs(leftover))}</div>
        <div class="subnum">${pd ? (leftover >= 0 ? `may be left · payday ${fmtDateShort(pd.date)}` : `possible shortfall · payday ${fmtDateShort(pd.date)}`) : 'add a payday to estimate'}</div>
      </a>
      <a class="card tappable" href="#/money/bills" style="text-decoration:none;color:inherit">
        <div class="card-label">Bills due soon</div>
        <div class="bignum ${overdue.length ? 'bad' : dueSoon.length ? 'warn' : 'good'}">${dueSoon.length + overdue.length}</div>
        <div class="subnum">${overdue.length ? `${overdue.length} overdue · ` : ''}next 7 days</div>
      </a>
      <a class="card tappable" href="#/money/leaks" style="text-decoration:none;color:inherit">
        <div class="card-label">Possible money leaks</div>
        <div class="bignum ${leaks.length ? 'warn' : 'good'}">${leaks.length}</div>
        <div class="subnum">${leaks.length ? 'worth a look — estimated' : 'none open right now'}</div>
      </a>
      <a class="card tappable" href="#/money/subscriptions" style="text-decoration:none;color:inherit">
        <div class="card-label">Subscriptions</div>
        <div class="bignum">${money(subs.monthly)}</div>
        <div class="subnum">/month${renewing.length ? ` · ${renewing.length} renewing soon` : ''}</div>
      </a>
    </div>

    <div class="section-title"><span>Bills due before payday</span><a href="#/money/bills">All bills</a></div>
    ${pd && dueBefore.length ? `<div class="rowlist">
      ${dueBefore.slice(0, 4).map((b) => `<div class="rowitem"><div class="grow">
        <div class="row-title">${esc(b.name)}</div><div class="row-sub">${fmtDateShort(b.due_date)}</div></div>
        <div class="row-amt">${money(b.amount)}</div></div>`).join('')}
      ${dueBefore.length ? `<div class="rowitem"><div class="grow"><strong>Total before payday</strong></div><div class="row-amt">${money(dueBeforeTotal)}</div></div>` : ''}
    </div>` : `<div class="card"><p class="muted tiny">${pd ? 'No unpaid bills before your next payday. 🎉' : 'Add a payday and bills to see what lands first.'}</p></div>`}

    <div class="section-title"><span>Find support & connect</span></div>
    <div class="grid-2">
      <a class="card tappable" href="#/perks" style="text-decoration:none;color:inherit">
        <div class="card-label">🎁 Perks near you</div>
        <div class="subnum">Discounts, programs & assistance that may help.</div>
      </a>
      <a class="card tappable" href="#/legal" style="text-decoration:none;color:inherit">
        <div class="card-label">⚖️ Legal help nearby</div>
        <div class="subnum">Organize workplace concerns & find resources.</div>
      </a>
      <a class="card tappable" href="#/connect" style="text-decoration:none;color:inherit">
        <div class="card-label">🤝 Local connections</div>
        <div class="subnum">Businesses, lawyers & nonprofits.</div>
      </a>
      <a class="card tappable" href="#/docs" style="text-decoration:none;color:inherit">
        <div class="card-label">📄 Documents${docsToReview.length ? ` <span class="badge warn">${docsToReview.length} to review</span>` : ''}</div>
        <div class="subnum">Private uploads, organized.</div>
      </a>
    </div>

    <div class="grid-2 mt2">
      <a class="card tappable" href="#/money/review" style="text-decoration:none;color:inherit">
        <div class="card-label">🗓️ Weekly money review</div>
        <div class="subnum">${db.setting('last_review') ? `Last done ${fmtDateShort(db.setting('last_review'))}` : 'Five minutes, once a week.'}</div>
      </a>
      <a class="card tappable" href="#/legacy" style="text-decoration:none;color:inherit">
        <div class="card-label">🗝️ Legacy Vault</div>
        <div class="subnum">${vaultTouched ? 'Locked and ready.' : 'Set up your private vault.'}</div>
      </a>
    </div>

    <p class="fineprint mt2">${esc(MAIN_DISCLAIMER)}</p>
    ${footerLegal()}`;
}
