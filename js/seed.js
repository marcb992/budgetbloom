/* ============================================================
   BudgetBloom seed catalog data.
   Perks/programs and official links point to real official
   sources. Provider listings are SAMPLE entries (clearly
   labeled) until real providers onboard through the admin
   moderation flow.
   ============================================================ */

import { db, uid } from './db.js';

/* ---------------- federal US holidays (computed) ---------------- */

function nthWeekday(year, month, weekday, n) {
  const first = new Date(year, month, 1);
  let day = 1 + ((7 + weekday - first.getDay()) % 7) + (n - 1) * 7;
  return new Date(year, month, day);
}
function lastWeekday(year, month, weekday) {
  const last = new Date(year, month + 1, 0);
  return new Date(year, month, last.getDate() - ((7 + last.getDay() - weekday) % 7));
}
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function federalHolidays(year) {
  return [
    { date: `${year}-01-01`, name: "New Year's Day" },
    { date: iso(nthWeekday(year, 0, 1, 3)), name: 'Martin Luther King Jr. Day' },
    { date: iso(nthWeekday(year, 1, 1, 3)), name: "Washington's Birthday" },
    { date: iso(lastWeekday(year, 4, 1)), name: 'Memorial Day' },
    { date: `${year}-06-19`, name: 'Juneteenth' },
    { date: `${year}-07-04`, name: 'Independence Day' },
    { date: iso(nthWeekday(year, 8, 1, 1)), name: 'Labor Day' },
    { date: iso(nthWeekday(year, 9, 1, 2)), name: 'Columbus Day' },
    { date: `${year}-11-11`, name: 'Veterans Day' },
    { date: iso(nthWeekday(year, 10, 4, 4)), name: 'Thanksgiving Day' },
    { date: `${year}-12-25`, name: 'Christmas Day' },
  ];
}

/* ---------------- perk / support program catalog ---------------- */

const PERKS = [
  { name: 'SNAP (food benefits)', category: 'Food assistance', level: 'Nationwide', desc: 'The Supplemental Nutrition Assistance Program may help eligible households buy groceries. Each state runs its own application.', url: 'https://www.fns.usda.gov/snap', docs: 'ID, proof of income, household info' },
  { name: 'WIC (women, infants & children)', category: 'Food assistance', level: 'Nationwide', desc: 'Nutrition support that may help eligible pregnant women, new parents, and young children.', url: 'https://www.fns.usda.gov/wic', docs: 'ID, proof of income, proof of residency' },
  { name: 'Local food banks (Feeding America)', category: 'Food assistance', level: 'Local', desc: 'Find food banks and pantries near you. Many do not require paperwork.', url: 'https://www.feedingamerica.org/find-your-local-foodbank', docs: 'Usually none' },
  { name: 'LIHEAP (energy bill help)', category: 'Utility assistance', level: 'State', desc: 'The Low Income Home Energy Assistance Program may help eligible households with heating and cooling bills.', url: 'https://www.acf.hhs.gov/ocs/programs/liheap', docs: 'ID, utility bill, proof of income' },
  { name: 'Lifeline (phone & internet discount)', category: 'Utility assistance', level: 'Nationwide', desc: 'A federal program that may lower monthly phone or internet costs for eligible households.', url: 'https://www.lifelinesupport.org', docs: 'Proof of program participation or income' },
  { name: '211 Helpline', category: 'Emergency help', level: 'Local', desc: 'Call 211 or search online to find local help with food, housing, bills, and more.', url: 'https://www.211.org', docs: 'None to search' },
  { name: 'Emergency Rental Assistance lookup', category: 'Housing assistance', level: 'State', desc: 'Find state and local rental assistance programs that may help with rent or utilities.', url: 'https://www.consumerfinance.gov/coronavirus/mortgage-and-housing-assistance/renter-protections/find-help-with-rent-and-utilities/', docs: 'Lease, ID, proof of hardship' },
  { name: 'HUD housing counseling', category: 'Housing assistance', level: 'Nationwide', desc: 'HUD-approved counselors may help with renting, buying, or avoiding foreclosure — often free.', url: 'https://www.hud.gov/findacounselor', docs: 'Varies' },
  { name: 'Medicaid & CHIP', category: 'Health coverage', level: 'State', desc: 'Health coverage that may be available for eligible adults and children. Eligibility varies by state.', url: 'https://www.medicaid.gov', docs: 'ID, proof of income, household info' },
  { name: 'HealthCare.gov marketplace', category: 'Health coverage', level: 'Nationwide', desc: 'Compare health plans and check if you may qualify for savings.', url: 'https://www.healthcare.gov', docs: 'Income estimate, household info' },
  { name: 'Child Care assistance finder', category: 'Child care support', level: 'State', desc: 'Each state has child care assistance programs that may lower child care costs for eligible families.', url: 'https://childcare.gov/state-resources', docs: 'Proof of income, work/school schedule' },
  { name: 'Head Start programs', category: 'Child care support', level: 'Local', desc: 'Free early learning programs that may be available for eligible young children.', url: 'https://eclkc.ohs.acf.hhs.gov/center-locator', docs: 'Child age proof, income proof' },
  { name: 'LSC legal aid finder', category: 'Legal aid', level: 'Local', desc: 'Find free or low-cost civil legal aid offices funded by the Legal Services Corporation.', url: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help', docs: 'Varies by office' },
  { name: 'American Job Centers', category: 'Job support', level: 'Local', desc: 'Free local centers with job search help, training programs, and career coaching.', url: 'https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx', docs: 'None to visit' },
  { name: 'Unemployment benefits (state)', category: 'Job support', level: 'State', desc: 'If you lost your job, you may be able to apply for state unemployment benefits.', url: 'https://www.dol.gov/general/topic/unemployment-insurance', docs: 'Work history, ID' },
  { name: 'FAFSA (student aid)', category: 'Education and training', level: 'Nationwide', desc: 'Apply for federal grants, work-study, and loans for college or career school.', url: 'https://studentaid.gov', docs: 'Tax info, ID' },
  { name: 'Pell Grants info', category: 'Education and training', level: 'Nationwide', desc: 'Federal grants for eligible undergraduate students that do not need to be repaid.', url: 'https://studentaid.gov/understand-aid/types/grants/pell', docs: 'FAFSA' },
  { name: 'Eldercare Locator', category: 'Senior support', level: 'Local', desc: 'A public service that connects older adults and caregivers with local support services.', url: 'https://eldercare.acl.gov', docs: 'None to search' },
  { name: 'Benefits for older adults (BenefitsCheckUp)', category: 'Senior support', level: 'Nationwide', desc: 'Screening tool from NCOA that may help older adults find benefit programs.', url: 'https://benefitscheckup.org', docs: 'None to screen' },
  { name: 'SSI / SSDI information', category: 'Disability support', level: 'Nationwide', desc: 'Official Social Security information about disability benefit programs.', url: 'https://www.ssa.gov/benefits/disability/', docs: 'Medical records, work history' },
  { name: 'VA benefits', category: 'Veteran support', level: 'Nationwide', desc: 'Official information about veteran benefits, health care, and local VA offices.', url: 'https://www.va.gov', docs: 'Service records' },
  { name: 'Student discount roundups', category: 'Student discounts', level: 'Nationwide', desc: 'Many stores, software companies, and transit systems offer student discounts. Keep your student ID handy and ask before you pay.', url: '', docs: 'Student ID' },
  { name: 'Benefits.gov screener', category: 'Emergency help', level: 'Nationwide', desc: 'Official federal benefit finder that may help you discover programs you can apply for.', url: 'https://www.benefits.gov', docs: 'None to screen' },
  { name: 'SBA small business help', category: 'Small-business resources', level: 'Nationwide', desc: 'Free counseling, training, and loan program info for small businesses from the Small Business Administration.', url: 'https://www.sba.gov/local-assistance', docs: 'Varies' },
  { name: 'SCORE business mentoring', category: 'Small-business resources', level: 'Local', desc: 'Free mentoring for small business owners from experienced volunteers.', url: 'https://www.score.org', docs: 'None' },
  { name: 'Local transit reduced fare programs', category: 'Transportation help', level: 'Local', desc: 'Many transit systems offer reduced fares for students, seniors, and riders with lower incomes. Check your local transit website.', url: '', docs: 'ID, sometimes proof of income' },
];

/* ---------------- official agency links (legal module) ---------------- */

const OFFICIAL_LINKS = [
  { name: 'U.S. Department of Labor — Wage and Hour Division', topic: 'Unpaid wages & overtime', url: 'https://www.dol.gov/agencies/whd', desc: 'Official federal resource for minimum wage, overtime, and how to file a wage complaint.' },
  { name: 'EEOC — Equal Employment Opportunity Commission', topic: 'Discrimination, harassment & retaliation', url: 'https://www.eeoc.gov', desc: 'Official federal agency for workplace discrimination and harassment complaints.' },
  { name: 'OSHA — Occupational Safety and Health Administration', topic: 'Unsafe workplace', url: 'https://www.osha.gov/workers', desc: 'Official federal resource for workplace safety rights and complaints.' },
  { name: 'NLRB — National Labor Relations Board', topic: 'Pay discussion punishment & organizing', url: 'https://www.nlrb.gov', desc: 'Official federal agency covering rights to discuss pay and working conditions.' },
  { name: 'DOL — Misclassification resources', topic: 'Misclassification concerns', url: 'https://www.dol.gov/agencies/whd/flsa/misclassification', desc: 'Official information about employee vs. independent contractor classification.' },
  { name: 'DOL — Family and Medical Leave Act (FMLA)', topic: 'Denied leave or accommodation', url: 'https://www.dol.gov/agencies/whd/fmla', desc: 'Official information about federal family and medical leave rights.' },
  { name: 'State labor offices directory', topic: 'State wage & labor questions', url: 'https://www.dol.gov/agencies/whd/state/contacts', desc: 'Find your state labor office for state-specific wage rules.' },
  { name: 'IRS — Tax withholding estimator', topic: 'Paycheck tax questions', url: 'https://www.irs.gov/individuals/tax-withholding-estimator', desc: 'Official IRS tool to review paycheck tax withholding.' },
];

/* ---------------- sample provider listings (Connect) ---------------- */

const PROVIDERS = [
  { kind: 'lawyer', name: 'Sample: Rivera Employment Law', category: 'Legal', area: 'Employment law — wages, overtime, retaliation', city: 'Your city', service_area: 'Local', languages: 'English, Spanish', free_consult: true, remote: true, license_url: '', sponsored: false, trust: ['Basic Listing'], desc: 'SAMPLE LISTING for demonstration. Real lawyer profiles appear here after providers join and pass admin review.' },
  { kind: 'lawyer', name: 'Sample: Hartwell & Cho Workplace Attorneys', category: 'Legal', area: 'Employment law — discrimination, termination', city: 'Your region', service_area: 'Regional', languages: 'English', free_consult: false, remote: true, license_url: '', sponsored: true, trust: ['Basic Listing', 'Sponsored'], desc: 'SAMPLE LISTING for demonstration. Sponsored placements are always labeled.' },
  { kind: 'nonprofit', name: 'Sample: Neighborhood Legal Aid Center', category: 'Legal aid', area: 'Free civil legal help for eligible residents', city: 'Your county', service_area: 'County', languages: 'English, Spanish', free_consult: true, remote: false, license_url: '', sponsored: false, trust: ['Basic Listing'], desc: 'SAMPLE LISTING. Legal aid organizations may help eligible users at no cost.' },
  { kind: 'nonprofit', name: 'Sample: Worker Rights Project', category: 'Worker rights', area: 'Education and support on workplace rights', city: 'Statewide', service_area: 'State', languages: 'English', free_consult: true, remote: true, license_url: '', sponsored: false, trust: ['Basic Listing'], desc: 'SAMPLE LISTING. Worker-rights nonprofits may offer guidance and referrals.' },
  { kind: 'business', name: 'Sample: Fresh Start Tax Prep', category: 'Tax preparation', area: 'Personal and small-business tax preparation', city: 'Your city', service_area: 'Local', languages: 'English', free_consult: false, remote: true, license_url: '', sponsored: false, trust: ['Basic Listing'], desc: 'SAMPLE LISTING. Offers a low-income discount. Verify pricing and credentials before booking.', discounts: ['Low-income discount'] },
  { kind: 'business', name: 'Sample: Brightside Budget Coaching', category: 'Budget coaching', area: 'One-on-one budgeting sessions (educational only)', city: 'Your city', service_area: 'Local', languages: 'English, Spanish', free_consult: true, remote: true, license_url: '', sponsored: false, trust: ['Basic Listing'], desc: 'SAMPLE LISTING. Budget coaching is educational and is not financial, investment, or legal advice.', discounts: ['Student discount'] },
  { kind: 'business', name: 'Sample: HandyHome Repairs', category: 'Home services', area: 'Small home repairs and maintenance', city: 'Your city', service_area: 'Local', languages: 'English', free_consult: false, remote: false, license_url: '', sponsored: true, trust: ['Basic Listing', 'Sponsored'], desc: 'SAMPLE LISTING. Sponsored placements are always labeled.', discounts: ['Senior discount', 'Veteran discount'] },
  { kind: 'business', name: 'Sample: Little Sprouts Child Care', category: 'Child care', area: 'Licensed in-home child care', city: 'Your city', service_area: 'Local', languages: 'English', free_consult: false, remote: false, license_url: '', sponsored: false, trust: ['Basic Listing'], desc: 'SAMPLE LISTING. Verify licensing and availability directly with the provider.', discounts: ['Low-income discount'] },
];

/* ---------------- legal categories ---------------- */

export const LEGAL_CATEGORIES = [
  { id: 'unpaid_wages', name: 'Unpaid wages', blurb: 'If you believe you were not paid for hours you worked, it may help to gather pay stubs, time records, and schedules.' },
  { id: 'overtime', name: 'Overtime concerns', blurb: 'Overtime rules vary by jurisdiction and job type. Collecting time sheets and pay stubs may help you organize your question.' },
  { id: 'retaliation', name: 'Retaliation concerns', blurb: 'If something changed at work after you raised a concern, a dated timeline of events may help you explain it.' },
  { id: 'discrimination', name: 'Discrimination concerns', blurb: 'Writing down what happened, when, and who was present may help you organize your concern.' },
  { id: 'harassment', name: 'Harassment concerns', blurb: 'Saving messages and noting dates and witnesses may help you describe the situation.' },
  { id: 'unsafe', name: 'Unsafe workplace concerns', blurb: 'Photos and dates of unsafe conditions may help you describe a safety concern.' },
  { id: 'termination', name: 'Wrongful termination concerns', blurb: 'Keeping your termination letter, handbook, and reviews may help you organize your question.' },
  { id: 'leave', name: 'Denied leave or accommodation', blurb: 'Saving your written requests and responses may help you explain what was requested and denied.' },
  { id: 'pay_discussion', name: 'Pay discussion punishment', blurb: 'Many workers have rights to discuss pay. Notes on what happened and when may help.' },
  { id: 'misclassification', name: 'Misclassification concerns', blurb: 'How you are paid and scheduled may matter. Contracts and pay records may help you organize your question.' },
];

/* ---------------- life event mode templates ---------------- */

export const LIFE_EVENT_MODES = [
  { id: 'new_job', name: 'New Job Mode', ico: '💼', steps: ['Add your new income and pay frequency', 'Add your first payday to the calendar', 'Upload your first pay stub when it arrives', 'Review benefits and retirement deductions', 'Update your Payday Planner'] },
  { id: 'lost_job', name: 'Lost Job Mode', ico: '🧭', steps: ['List bills due in the next 30 days', 'Check unemployment benefits in your state (see Perks)', 'Look for utility and food assistance in Perks', 'Pause or review subscriptions', 'Set a temporary grocery target'] },
  { id: 'new_baby', name: 'New Baby Mode', ico: '🍼', steps: ['Check WIC and child care assistance in Perks', 'Add new recurring costs to your budget', 'Review health coverage options', 'Start a documents folder for the baby', 'Update your Legacy Vault contacts'] },
  { id: 'moving', name: 'Moving Mode', ico: '📦', steps: ['List moving costs and deposits', 'Add utility setup dates to the calendar', 'Update your address on bills', 'Check renter assistance programs in Perks', 'Upload your new lease to Documents'] },
  { id: 'caregiver', name: 'Caregiver Mode', ico: '🤝', steps: ['Check senior support programs in Perks', 'Organize the care recipient\'s key documents', 'Add care costs to your budget', 'Add trusted contacts to the Legacy Vault', 'Set medication or appointment reminders'] },
  { id: 'workplace_issue', name: 'Workplace Issue Mode', ico: '📋', steps: ['Start a Workplace File', 'Build a dated incident timeline', 'Upload pay stubs and schedules', 'Review official agency resources', 'Search legal help near you'] },
  { id: 'debt_pressure', name: 'Debt Pressure Mode', ico: '🧮', steps: ['List every debt with its minimum payment', 'Mark bills due before your next payday', 'Run the Money Leak Report', 'Track fees for one month', 'Pick one debt to focus on'] },
  { id: 'small_business', name: 'Small Business Mode', ico: '🏪', steps: ['Separate business and personal bills', 'Check SBA and SCORE resources in Perks', 'Track business subscriptions separately', 'Create a business documents folder', 'List business services you need in Connect'] },
  { id: 'emergency', name: 'Emergency Mode', ico: '🚨', steps: ['Call or search 211 for immediate local help', 'Check food and utility assistance in Perks', 'List bills you can delay and contact those providers', 'Mark must-pay bills', 'Create a support case to track everything'] },
  { id: 'legacy', name: 'Legacy Planning Mode', ico: '🗝️', steps: ['Set up your Legacy Vault lock', 'List assets, debts, and accounts', 'Add insurance policies', 'Name a trusted contact and attorney contact', 'Print the estate organizer and review it with a qualified professional'] },
];

/* ---------------- action plan templates ---------------- */

export const PLAN_TEMPLATES = [
  { id: 'short_before_payday', name: 'Money short before payday', steps: ['List bills due before payday', 'Mark which bills can move — call providers to ask about due-date changes', 'Pause one subscription this month', 'Check Perks for utility or food help', 'Set a spending pause until payday'] },
  { id: 'bills_overdue', name: 'Bills overdue', steps: ['List overdue bills, smallest to largest', 'Contact each provider and ask about payment plans', 'Check Perks for assistance programs', 'Set reminders 3 days before each due date', 'Mark each bill as handled'] },
  { id: 'subscription_leaks', name: 'Possible subscription leaks', steps: ['Open the Subscription Tracker', 'Mark each subscription Keep, Review, or Cancel', 'Cancel or pause at least one', 'Set renewal reminders for the rest', 'Re-check the monthly total'] },
  { id: 'paystub_review', name: 'Uploaded pay stub review', steps: ['Upload your latest pay stub', 'Enter gross pay, net pay, and deductions', 'Compare hours to your own records', 'Check the withholding summary', 'Save the paycheck to your calendar'] },
  { id: 'bank_statement_review', name: 'Uploaded bank statement review', steps: ['Upload your statement', 'List recurring charges you find', 'Mark possible subscriptions and fees', 'Add any missing bills', 'Run the Money Leak Report'] },
  { id: 'overtime_review', name: 'Possible unpaid overtime review', steps: ['Gather pay stubs and time records', 'Note weeks where hours look higher than pay', 'Build a dated timeline in your Workplace File', 'Review official wage resources', 'Consider contacting legal help — your choice'] },
  { id: 'legal_prep', name: 'Legal help preparation', steps: ['Create or update your Workplace File', 'Upload related documents', 'Write your incident timeline with dates', 'Write down your desired outcome', 'Search legal help and request a consultation if you choose'] },
  { id: 'perk_application', name: 'Benefit or perk application', steps: ['Save the program to your Perk Wallet', 'Read the eligibility notes', 'Gather the documents listed', 'Submit the application', 'Set a follow-up reminder'] },
  { id: 'utility_assistance', name: 'Utility assistance', steps: ['Find utility help in Perks (like LIHEAP)', 'Gather your utility bill and proof of income', 'Contact the program or apply online', 'Ask your utility about payment plans', 'Track the result in your Perk Wallet'] },
  { id: 'family_bills', name: 'Family bill assignment', steps: ['Turn on Household Mode in Profile', 'Add household members', 'Mark which bills are shared', 'Assign who pays what', 'Review the household total together'] },
  { id: 'small_business_setup', name: 'Small business setup', steps: ['Check SBA resources in Perks', 'Separate business bills from personal', 'Set up a business documents folder', 'List services you need in Connect', 'Track startup costs'] },
  { id: 'legacy_update', name: 'Legacy Vault update', steps: ['Unlock your Legacy Vault', 'Review assets, debts, and accounts', 'Update insurance and contacts', 'Print a fresh estate organizer', 'Review it with a qualified professional'] },
];

/* ---------------- seeding ---------------- */

export function seedCatalogs() {
  const s = db.raw();
  if (s.perks_catalog.length === 0) {
    for (const p of PERKS) {
      s.perks_catalog.push({ id: uid(), ...p, visibility: 'public', user_id: null, created_at: new Date().toISOString(), deleted_at: null });
    }
  }
  if (s.official_links.length === 0) {
    for (const l of OFFICIAL_LINKS) {
      s.official_links.push({ id: uid(), ...l, visibility: 'public', user_id: null, created_at: new Date().toISOString(), deleted_at: null });
    }
  }
  if (s.provider_listings.length === 0) {
    for (const p of PROVIDERS) {
      s.provider_listings.push({ id: uid(), ...p, status: 'approved', visibility: 'public', user_id: null, created_at: new Date().toISOString(), deleted_at: null });
    }
  }
  try { localStorage.setItem('budgetbloom.v2', JSON.stringify(s)); } catch (e) {}
}

/* ---------------- demo user data ---------------- */

export function loadDemoData() {
  const today = new Date();
  const d = (offset) => {
    const x = new Date(today); x.setDate(x.getDate() + offset);
    return iso(x);
  };
  db.insert('income', { name: 'Main job', amount: 1240, frequency: 'biweekly', type: 'hourly', rate: 19.5, hours: 72 });
  db.insert('paydays', { date: d(9), amount: 1240, source: 'Main job', frequency: 'biweekly' });
  db.insert('bills', { name: 'Rent', amount: 1150, due_date: d(4), category: 'Housing', frequency: 'monthly', autopay: false, status: 'unpaid', owner: 'Me' });
  db.insert('bills', { name: 'Electric', amount: 96, due_date: d(6), category: 'Utilities', frequency: 'monthly', autopay: false, status: 'unpaid', owner: 'Me' });
  db.insert('bills', { name: 'Phone', amount: 65, due_date: d(14), category: 'Utilities', frequency: 'monthly', autopay: true, status: 'unpaid', owner: 'Me' });
  db.insert('bills', { name: 'Car insurance', amount: 138, due_date: d(-2), category: 'Insurance', frequency: 'monthly', autopay: false, status: 'unpaid', owner: 'Me' });
  db.insert('subscriptions', { name: 'Streaming TV', amount: 15.99, billing_date: d(3), category: 'Entertainment', status: 'Keep' });
  db.insert('subscriptions', { name: 'Music', amount: 10.99, billing_date: d(11), category: 'Entertainment', status: 'Review' });
  db.insert('subscriptions', { name: 'Cloud storage', amount: 2.99, billing_date: d(17), category: 'Tools', status: 'Keep' });
  db.insert('subscriptions', { name: 'Fitness app trial', amount: 9.99, billing_date: d(5), category: 'Health', status: 'Trial', trial_end: d(5) });
  db.insert('fees', { name: 'Overdraft fee', amount: 35, date: d(-8), category: 'Overdraft fee' });
  db.insert('fees', { name: 'Food delivery fees', amount: 12.47, date: d(-3), category: 'Delivery fee' });
  db.insert('debts', { name: 'Credit card', balance: 1840, min_payment: 55, due_date: d(12), interest_rate: 24.9 });
  db.insert('grocery_budgets', { weekly_target: 160, household_size: 3, eating_out_target: 40, week_of: d(0), grocery_spent: 118, eating_out_spent: 52, delivery_spent: 24 });
  db.insert('savings_goals', { name: 'Emergency cushion', target: 500, saved: 80 });
  db.setSetting('cash_on_hand', 412);
  db.setSetting('demo_loaded', true);
}
