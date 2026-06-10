# BudgetBloom 🌿

**Plan your money. Find support. Connect locally.**
*Find money leaks. Plan your bills. Keep more cash.*

BudgetBloom is a mobile-first, privacy-first PWA by **Aqila Serenity LLC** — a local-first financial support network and household organization platform. It helps users find money leaks, plan bills, track subscriptions, make paychecks easier to manage, find local support, and organize important documents in one trusted system.

> BudgetBloom is a budgeting, resource-finding, document-organization, and connection platform. It is **not** a bank, law firm, legal service, credit repair company, debt settlement company, investment adviser, insurance agency, tax adviser, payroll provider, notary, estate planning law firm, or government agency, and it does not provide legal, financial, tax, payroll, investment, estate planning, or benefit-eligibility advice.

---

## 1. Summary of what was built

A complete ground-up rebuild as a no-build-step, ES-module single-page PWA:

- **Money MVP** — Money Reset onboarding, Payday Planner, Bills with paid/unpaid cycles, Paycheck & Overtime Calculator (hourly + salary), Subscription Tracker with trial warnings and keep/review/cancel decision flow, rule-based Money Leak engine, Fee Tracker, Grocery Budget Planner, Debt Payment Tracker, Money Leak Report, Weekly Review, Today's Best Move engine.
- **Family Money Calendar** — month grid + list views, bills/paydays/reminders/to-dos with cost & expected profit, computed US federal holidays with bank-processing caution, family/private/Eyes-Only visibility, household change notices.
- **Documents** — private-by-default uploads (IndexedDB blobs), categories, tags, search/filter, Document Analyzer with per-type manual entry (pay stub, bank statement, bills, employer letter, insurance, benefit letter), and **user-approved** document-to-action suggestions (creates paydays, bills, subscriptions, fees, Workplace File items, Legacy Vault records, Perk Wallet items).
- **Perks** — local-first catalog of real official programs (SNAP, LIHEAP, Lifeline, 211, Medicaid, FAFSA, VA, SBA…), Support Finder with optional sensitive fields, Perk Wallet with 9 statuses and application checklists.
- **Legal** — 10 plain-language concern categories, private Workplace File with incident timeline and printable export, Legal Help Finder (local-first, sponsored always labeled), consultation requests, official agency links (DOL WHD, EEOC, OSHA, NLRB, IRS…).
- **Connect** — directory of businesses/lawyers/nonprofits with discounts labels, reviews, quote & appointment requests, report-listing flow, provider application → admin moderation.
- **Legacy Vault** — 4-digit PIN lock (hashed), assets/debts/accounts/insurance/contacts/wishes organizers, document records with version history (archived versions can never be overwritten), printable estate organizer, audit-logged access.
- **Action layer** — 12 ready-made Action Plan templates, custom plans, Support Case Builder, 10 Life Event Modes, outcome tracking.
- **Theme Studio** — 11 original themes (incl. Midnight Gold), 4 dark modes, 9 font options, high contrast / reduce motion / simple mode / text size.
- **Platform** — local demo auth, household mode with roles, privacy settings + per-user audit log, Chat-with-Founder inbox, Admin dashboard (moderation, free access manager, source watcher, audit, health), 11 legal pages, data export & deletion, PWA offline support.

## 2. Completed screens (60 in spec → all present)

Welcome · Signup/Login · Password Reset · Money Reset Onboarding · Home Dashboard · Money Dashboard · Bills · Add/Edit Bill · Payday Planner · Paycheck Calculator · Overtime Calculator (same tool, hourly tab) · Subscription Tracker · Fee Tracker · Grocery Budget Planner · Debt Payment Tracker · Money Leak Report · Weekly Review · Family Money Calendar · Documents Dashboard · Document Upload · Document Analyzer Review · Legal Dashboard · Workplace File · Legal Help Finder · Legal Aid Finder (finder tab) · Official Agency Resources · Perks Dashboard · Support Finder · Perk Wallet · Application Checklist (in wallet) · Connect Directory · Business/Lawyer/Nonprofit Profiles · Appointment Request · Quote Request · Reviews · Report Listing · Legacy Vault Lock · Legacy Vault Dashboard · Legacy Asset/Insurance/Contact Organizers · Legacy Document Version History · Printable Estate Organizer · Theme Studio · Font Settings · Chat with Founder · Profile Settings · Privacy Settings · Billing Settings · Data Export · Delete Account · Legal Pages (11) · Admin Dashboard · Founder Message Inbox · Provider Moderation · Free Access Manager · Official Source Watcher · Sponsored Listing Manager.

## 3. Database tables

All collections from spec §53 are declared in `js/db.js` (`COLLECTIONS`) with the required envelope (`id`, `user_id`, `household_id`, `visibility`, `created_at/updated_at`, `created_by/updated_by`, `deleted_at` soft delete). Actively used: users, households, household_members, user_settings, legal_acceptances, audit_logs, income, paydays, paycheck_estimates, bills, subscriptions, fees, debts, savings_goals, grocery_budgets, weekly_reviews, money_leaks, calendar_items, reminders, documents, extracted_items, document_action_suggestions, workplace_files, workplace_incidents, consultation_requests, saved_perks, support_finder_profiles, reviews, report_listing_requests, appointment_requests, quote_requests, perks_catalog, provider_listings, official_links, legacy_* (assets/debts/bank_accounts/insurance/contacts/documents/versions), action_plans, support_cases, outcome_tracking, life_event_modes, founder_messages, provider_approvals, official_source_watcher, free_access_manager. The rest exist as empty, schema-ready collections for the backend migration.

## 4. Working features vs 5. Placeholders

**Working now (no AI, no network needed):** everything in §1 above, on-device.

**Placeholders (clearly labeled in-app):**
- Cloud accounts/sync — auth & data are on-device until Supabase/Lovable Cloud is connected (`js/db.js` is written as a swappable adapter).
- Email delivery (Resend) — reminders, consultation/appointment requests are stored, not emailed.
- Map-based "near me" results (Google Maps Platform) — ZIP is captured; sorting is local-first by coverage level.
- AI extraction/summaries — Document Analyzer is manual-entry-first; AI pre-fill is a marked future enhancement.
- Payments (Paddle) — pricing, trial status, and policies shown; the subscribe button is disabled and no charges occur.
- Biometric vault unlock; SMS; emergency vault release workflow (documented, backend-dependent).
- Sample provider listings are labeled "SAMPLE LISTING" until real providers pass moderation.

## 6. Setup steps

```bash
# any static server works (ES modules require http, not file://)
npx http-server -p 8080        # or: python3 -m http.server 8080
# open http://localhost:8080 — click "View Demo" or create an account
```
First account created becomes Founder/Super Admin. Install as a PWA from the browser menu.

## 7. Environment variables needed (when integrations land)

`SUPABASE_URL`, `SUPABASE_ANON_KEY` · `RESEND_API_KEY` · `GOOGLE_MAPS_API_KEY` · `PADDLE_CLIENT_TOKEN`, `PADDLE_PRICE_ID_MONTHLY`, `PADDLE_PRICE_ID_ANNUAL` · (later) `LOVABLE_AI_KEY`. None are required to run the current build.

## 8. Integrations added / 9. intentionally not added

**Added:** GitHub (version control), PWA service worker. Connector-ready stubs for Supabase, Resend, Google Maps, Paddle, Lovable AI.
**Intentionally not added (per spec):** bank login/Plaid, debt settlement, credit repair, investment, legal-advice integrations, Shopify, Twilio/SMS.

## 10. Privacy & security notes

Private by default everywhere (budget data, documents, Workplace File, Legacy Vault, calendar). Visibility model: private / shared / eyes_only / public / admin_only. Vault PIN stored as SHA-256 hash; failed unlocks audit-logged. Sensitive actions (uploads, deletions, shares, vault access/export, household changes, free-access changes, listing approvals, sponsored updates) are audit-logged. Admin has no UI path to private user content. Demo auth hashes passwords (SHA-256 + salt) but is **device-local only — replace with Supabase Auth + RLS before any cloud launch.** No data leaves the device in this build.

## 11. Legal/compliance areas still needing attorney review

All 11 legal pages are marked "Draft — pending attorney review": Terms, Privacy Notice, Refund Policy, Subscription Terms, Cookie Notice, Legal Disclaimer, Data Deletion Policy, Acceptable Use, Marketplace/Provider Terms, AI Disclaimer, Legacy Vault Disclaimer. Also review: state-by-state marketplace/referral rules for lawyer listings, money-back guarantee wording, data-retention schedule, and app-store billing compliance before native launch.

## 12. Payment setup still needed

Paddle account + MoR contract, product/price creation ($29.99/mo, $215.93/yr annual at 40% off, 30-day trial, 30-day guarantee), checkout overlay integration in Billing, webhook → `billing_status`, invoice surfacing, refund flow, tax configuration. Keep web checkout out of native builds until Apple/Google billing rules are satisfied.

## 13. Suggested next build phase

Phase A: Supabase backend (auth, RLS-mirrored schema from `COLLECTIONS`, private storage buckets) + Resend reminder emails. Phase B: Paddle billing. Phase C: Google Maps local results + real provider onboarding. Phase D: AI-assisted analyzer pre-fill behind the existing review-before-save gate.

## 14. Known limitations

Single-device storage (localStorage ~5 MB for records; uploads capped at 8 MB each in IndexedDB). No real-time household sync (members are records, not linked accounts, until backend). Email/SMS/push reminders not yet delivered. Demo auth is not server-grade. Leak engine is rule-based (by design — works without AI). Sample listings populate the directory pending real providers.

## 15. Testing checklist

Automated smoke tests (Playwright) pass: all 40 routes render with zero console errors; signup → onboarding → home; add/pay/edit/delete bill; subscription decide flow; leak statuses; payday planner safe wording ("you may have / may be short"); paycheck estimate; document upload → analyzer → approved suggestion creates payday; calendar render + add; perk save → wallet status; workplace file + export; vault PIN set/unlock/lock; theme switch incl. Midnight Gold; founder message → admin inbox; free access grant; data export/delete; footer "© 2026 Aqila Serenity LLC. All rights reserved." on every page. Manual: verify print views (estate organizer, workplace report, household report), PWA install on iOS Safari & Android Chrome, dark-mode contrast.

---

## File structure

```
budgetbloom/
├── index.html              # App shell
├── manifest.json           # PWA manifest
├── sw.js                   # Service worker (offline cache)
├── css/app.css             # Design system + theme variables
├── js/
│   ├── main.js             # Router, nav, appearance engine (themes/fonts/modes)
│   ├── db.js               # Data layer (swappable for Supabase), auth, audit, files
│   ├── ui.js               # Shared components: modals, form builder, badges, toasts
│   ├── seed.js             # Perk catalog, agency links, holidays, plan/mode templates
│   └── views/              # auth, home, money, calendar, documents, perks, legal,
│                           # connect, legacy, plans, profile, founder, admin, legalpages
└── icons/                  # PWA icons
```

© 2026 Aqila Serenity LLC. All rights reserved.
