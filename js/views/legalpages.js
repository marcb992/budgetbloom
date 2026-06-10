/* Legal pages — drafts for attorney review. Aqila Serenity LLC is the
   seller and data controller; Paddle is Merchant of Record for web
   purchases. */

import { $$, esc, pageHead, footerLegal, MAIN_DISCLAIMER } from '../ui.js';

const EFFECTIVE = 'Draft — pending attorney review. Last updated June 2026.';

const PAGES = {
  terms: {
    title: 'Terms & Conditions',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>These Terms & Conditions ("Terms") govern your use of BudgetBloom, operated by <strong>Aqila Serenity LLC</strong> ("we," "us"). By creating an account or using BudgetBloom you agree to these Terms.</p>
<h3>1. What BudgetBloom is — and is not</h3>
<p>${MAIN_DISCLAIMER}</p>
<h3>2. Your account</h3>
<p>You are responsible for keeping your login and vault PIN confidential. You must provide accurate information and be at least 18 years old (or the age of majority in your state).</p>
<h3>3. Estimates and information</h3>
<p>All calculations — payday cushions, paycheck and overtime estimates, leak amounts, withholding summaries — are estimates based on information you enter or upload. Review everything for accuracy. We never guarantee savings, amounts, eligibility, approvals, or outcomes.</p>
<h3>4. Third-party providers</h3>
<p>Lawyers, businesses, nonprofits, agencies, and programs listed in BudgetBloom are independent third parties. We do not endorse, employ, or control them and do not guarantee their quality, pricing, availability, licensing, or results. Sponsored listings are labeled. Verify qualifications and terms before using any service.</p>
<h3>5. Acceptable use</h3>
<p>See the Acceptable Use Policy, which is part of these Terms.</p>
<h3>6. Subscriptions and billing</h3>
<p>See the Subscription Terms and Refund Policy. Web purchases are processed by Paddle as Merchant of Record.</p>
<h3>7. Disclaimers and limitation of liability</h3>
<p>BudgetBloom is provided "as is" and "as available." To the fullest extent permitted by law, Aqila Serenity LLC disclaims all warranties and is not liable for indirect, incidental, or consequential damages arising from use of the app, third-party services, or reliance on estimates or listings.</p>
<h3>8. Changes</h3>
<p>We may update these Terms; material changes will be announced in the app. Continued use means acceptance.</p>
<h3>9. Contact</h3>
<p>Aqila Serenity LLC — via the "Message the Founder" form in the app.</p>`,
  },
  privacy: {
    title: 'Privacy Notice',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p><strong>Aqila Serenity LLC</strong> is the data controller for BudgetBloom.</p>
<h3>What we collect</h3>
<p>Account details (name, email), information you enter (bills, subscriptions, paydays, debts, perks, plans, household members), documents you upload, and support messages you send. Sensitive fields in the Support Finder (such as disability or veteran status) are optional and used only to filter the resources you see.</p>
<h3>How information is used</h3>
<p>To provide the app's features, send service emails (when email is enabled), and improve the product. <strong>We do not sell personal budget data, legal intake data, or uploaded document data.</strong></p>
<h3>Privacy defaults</h3>
<p>Budget data, uploaded documents, your Workplace File, your Legacy Vault, and calendar items are private by default. Household members, lawyers, and providers only receive what you explicitly choose to share. Employers never see employee legal activity. Businesses cannot see user budget data. Admins do not have normal access to private documents, Workplace Files, or Legacy Vault content; sensitive actions are audit-logged.</p>
<h3>Storage</h3>
<p>In the current version, your data is stored on your own device. When cloud accounts launch, data will be stored with our backend provider under access controls (Row Level Security) described here in an updated notice.</p>
<h3>Payments</h3>
<p>Web purchases are processed by Paddle as Merchant of Record; Paddle handles payment data under its own privacy policy.</p>
<h3>Your rights</h3>
<p>You can view, edit, export, and delete your data from Profile → Data Export & Deletion, subject to legally required retention. Depending on your state, you may have additional rights (access, correction, deletion, portability); contact us via Message the Founder to exercise them.</p>`,
  },
  refunds: {
    title: 'Refund Policy',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>BudgetBloom subscriptions include a <strong>30-day money-back guarantee</strong>. If you are not satisfied within 30 days of your first charge, request a refund from Billing & Plan or via Message the Founder and you will receive a full refund of that charge.</p>
<p>Web purchases are processed by Paddle as Merchant of Record; refunds are issued through Paddle to your original payment method. After the guarantee window, you can cancel anytime to stop future charges; partial-period refunds are not provided unless required by law. Purchases made through the Apple App Store or Google Play follow those stores' refund processes.</p>`,
  },
  subscription: {
    title: 'Subscription Terms',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<ul>
<li>30-day free trial; billing begins on day 31 unless you cancel first.</li>
<li>Monthly plan: <strong>$29.99/month</strong> plus applicable taxes.</li>
<li>Annual plan: pay in full with a 40% discount — <strong>$215.93/year</strong> unless changed by admin (current pricing always shown at checkout).</li>
<li>30-day money-back guarantee (see Refund Policy).</li>
<li>Subscriptions renew automatically until cancelled. Cancel anytime from Billing & Plan; access continues through the paid period.</li>
<li>Web purchases are processed by <strong>Paddle</strong> as Merchant of Record. Invoices and billing history are available from Billing & Plan.</li>
<li>In-app purchases in native iOS and Android apps, when offered, follow Apple App Store and Google Play billing rules.</li>
</ul>
<p>No real charges are active in the current pre-launch version.</p>`,
  },
  cookies: {
    title: 'Cookie Notice',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>BudgetBloom currently uses only on-device storage (localStorage and IndexedDB) that is strictly necessary to run the app — your data, settings, and session. We do not use advertising cookies or cross-site trackers. If analytics or payment cookies are added later (for example by Paddle at checkout), this notice will be updated and consent requested where required.</p>`,
  },
  disclaimer: {
    title: 'Legal Disclaimer',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>${MAIN_DISCLAIMER}</p>
<p>All numbers shown in BudgetBloom — including payday cushions, paycheck and overtime estimates, money leak amounts, tax withholding summaries, and report totals — are <strong>estimates based on information entered or uploaded by you</strong>, provided for general budgeting and educational purposes only. Review everything for accuracy and verify important questions with qualified professionals or official sources.</p>
<p>Information in the Legal section is for general education and organization only. It is not legal advice and does not create an attorney-client relationship. Only a licensed attorney can give legal advice about a specific situation.</p>
<p>Perks and assistance programs have their own eligibility rules. BudgetBloom may help users find possible resources, but BudgetBloom does not decide eligibility or guarantee approval.</p>`,
  },
  deletion: {
    title: 'Data Deletion Policy',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>You can delete your account and data at any time from Profile → Data Export & Deletion. Deletion removes your records and uploaded files from active storage. Audit log entries and records we are legally required to keep (for example, billing records once payments launch) are retained only as long as the law requires, then removed. Backups, once cloud storage launches, are purged on a rolling schedule disclosed in the Privacy Notice. Legacy Vault archived versions are included in account deletion.</p>`,
  },
  aup: {
    title: 'Acceptable Use Policy',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>You agree not to use BudgetBloom to:</p>
<ul>
<li>Break the law or infringe others' rights.</li>
<li>Post false, deceptive, or abusive listings, reviews, or messages.</li>
<li>Impersonate a lawyer, nonprofit, business, or government agency.</li>
<li>Harvest other users' data or attempt to access accounts, vaults, or files that are not yours.</li>
<li>Upload malicious files or attempt to disrupt the service.</li>
<li>Use the directory to spam users or send unsolicited solicitations outside requested contacts.</li>
</ul>
<p>We may suspend accounts and remove listings or content that violate this policy. Users can report suspicious or abusive listings from any listing page.</p>`,
  },
  provider: {
    title: 'Marketplace / Provider Terms',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>These terms apply to businesses, lawyers, and nonprofits ("Providers") listed in BudgetBloom.</p>
<ul>
<li>Listings go live only after admin review and may be removed for policy violations or user reports.</li>
<li>Providers are independent third parties — not employees, agents, or partners of Aqila Serenity LLC. BudgetBloom is a connection platform only and is not a party to any transaction between users and Providers.</li>
<li>Providers must keep listing information accurate (services, pricing range, licensing, discounts) and update it promptly.</li>
<li>Lawyers must hold an active license in the states they serve and are encouraged to provide a bar verification link. BudgetBloom does not verify licensure beyond labeled checks and never guarantees Provider quality or outcomes.</li>
<li>Paid placement ("Sponsored") affects placement labeling only and is always clearly labeled to users. Sponsorship never changes user data privacy: Providers receive only the information users explicitly send them.</li>
<li>Providers may not use the platform to request sensitive user data beyond what is needed to respond to a user-initiated request.</li>
</ul>`,
  },
  ai: {
    title: 'AI Disclaimer',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>AI-assisted features may produce incomplete or inaccurate results. Users should review all AI-generated summaries, estimates, extracted data, and suggestions before relying on them. BudgetBloom does not provide legal, financial, tax, payroll, investment, estate planning, or benefit-eligibility advice.</p>
<p>BudgetBloom works without AI: bills, calendars, subscriptions, the payday planner, reminders, perks, the legal directory, the Legacy Vault, documents, and action plans never require AI. Where AI assists (summaries, categorization, extraction, matching, plain-language explanations, translation), every AI suggestion requires your review and approval before it is saved, and AI never publishes changes to legal, benefit, provider, or government information without admin review.</p>`,
  },
  vault: {
    title: 'Legacy Vault Disclaimer',
    body: `
<p><strong>${EFFECTIVE}</strong></p>
<p>The Legacy Vault organizes information and uploaded documents. BudgetBloom does not create legally valid wills, trusts, powers of attorney, healthcare directives, notarized documents, or estate plans. BudgetBloom is not a law firm, notary, estate planning service, or legal adviser. Review important documents with qualified professionals.</p>
<p>The printable estate organizer is a personal record-keeping aid intended for review with an attorney or notary. The vault is private by default; admins have no normal access. Emergency access requires a user-approved trusted contact or attorney contact workflow, or legal process, and is fully audit-logged. Archived document versions cannot be overwritten; deletion and retention follow the Privacy Notice and applicable law.</p>`,
  },
};

const ORDER = ['terms', 'privacy', 'refunds', 'subscription', 'cookies', 'disclaimer', 'deletion', 'aup', 'provider', 'ai', 'vault'];

export function render(root, slug) {
  slug = (slug || '').replace(/^\//, '');
  if (slug && PAGES[slug]) {
    const p = PAGES[slug];
    root.innerHTML = `
      ${pageHead(p.title, 'BudgetBloom is operated by Aqila Serenity LLC.')}
      <div class="card" style="line-height:1.7">${p.body}</div>
      <a class="btn secondary" href="#/legalpages">← All legal pages</a>
      ${footerLegal()}`;
    return;
  }
  root.innerHTML = `
    ${pageHead('Legal Pages', 'Plain-English drafts naming Aqila Serenity LLC — pending attorney review before launch.')}
    <div class="rowlist">
      ${ORDER.map((k) => `
        <a class="rowitem tappable" href="#/legalpages/${k}" style="text-decoration:none">
          <span aria-hidden="true">📜</span>
          <div class="grow"><div class="row-title">${esc(PAGES[k].title)}</div></div>
          <span class="muted">›</span></a>`).join('')}
    </div>
    ${footerLegal()}`;
}
