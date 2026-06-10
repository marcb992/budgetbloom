/* ============================================================
   BudgetBloom data layer.

   Local-first storage adapter (localStorage for records,
   IndexedDB for uploaded file blobs). The API below mirrors the
   server schema in section 53 of the product spec so a Supabase
   adapter (with Row Level Security) can replace this module
   without changing any view code.

   Every sensitive record carries:
   id, user_id, household_id?, visibility, created_at, updated_at,
   created_by, updated_by, deleted_at (soft delete).
   ============================================================ */

const STORE_KEY = 'budgetbloom.v2';

export const COLLECTIONS = [
  // core
  'users', 'profiles', 'user_roles', 'households', 'household_members',
  'user_settings', 'legal_acceptances', 'audit_logs',
  // money
  'income', 'paydays', 'paychecks', 'paycheck_estimates', 'bills',
  'subscriptions', 'spending_categories', 'fees', 'debts', 'savings_goals',
  'grocery_budgets', 'weekly_reviews', 'monthly_reviews', 'money_leak_reports',
  'money_leaks',
  // calendar
  'calendar_items', 'reminders', 'tasks',
  // documents
  'documents', 'extracted_items', 'document_action_suggestions', 'document_versions',
  // legal
  'workplace_files', 'workplace_incidents', 'consultation_requests',
  // perks
  'saved_perks', 'perk_applications', 'support_finder_profiles',
  // connect
  'reviews', 'report_listing_requests', 'appointment_requests', 'quote_requests',
  // catalog data (seeded, admin-managed)
  'perks_catalog', 'provider_listings', 'official_links',
  // legacy vault
  'legacy_vaults', 'legacy_assets', 'legacy_debts', 'legacy_bank_accounts',
  'legacy_insurance', 'legacy_contacts', 'legacy_documents', 'legacy_versions',
  'trusted_contacts',
  // action / support
  'action_plans', 'action_steps', 'support_cases', 'outcome_tracking',
  'life_event_modes', 'user_support_profiles',
  // admin
  'founder_messages', 'provider_approvals', 'listing_moderation',
  'official_source_watcher', 'free_access_manager', 'billing_status',
];

let state = null;

function blank() {
  const s = { _meta: { version: 2, created_at: new Date().toISOString() }, session: null };
  for (const c of COLLECTIONS) s[c] = [];
  return s;
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const c of COLLECTIONS) if (!Array.isArray(parsed[c])) parsed[c] = [];
      return parsed;
    }
  } catch (e) { /* corrupted store — start fresh rather than crash */ }
  return blank();
}

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('BudgetBloom: storage full or unavailable', e); }
  }, 60);
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function now() { return new Date().toISOString(); }

/* ---------------- core record API ---------------- */

export const db = {
  init() { if (!state) state = load(); return state; },

  raw() { return state; },

  /** All non-deleted records in a collection (unscoped). */
  all(col) {
    return (state[col] || []).filter((r) => !r.deleted_at);
  },

  /** Records owned by the current user, plus household-shared ones. */
  mine(col) {
    const u = session.user();
    if (!u) return [];
    const hid = u.household_id || null;
    return this.all(col).filter((r) => {
      if (r.user_id === u.id) return true;
      if (hid && r.household_id === hid && (r.visibility === 'shared')) return true;
      return false;
    });
  },

  get(col, id) {
    return (state[col] || []).find((r) => r.id === id && !r.deleted_at) || null;
  },

  insert(col, obj) {
    const u = session.user();
    const rec = {
      id: uid(),
      user_id: u ? u.id : null,
      household_id: u ? (u.household_id || null) : null,
      visibility: 'private',
      ...obj,
      created_at: now(),
      updated_at: now(),
      created_by: u ? u.id : null,
      updated_by: u ? u.id : null,
      deleted_at: null,
    };
    state[col].push(rec);
    persist();
    return rec;
  },

  update(col, id, patch) {
    const rec = this.get(col, id);
    if (!rec) return null;
    const u = session.user();
    Object.assign(rec, patch, { updated_at: now(), updated_by: u ? u.id : null });
    persist();
    return rec;
  },

  /** Soft delete (sets deleted_at). Use hardRemove for true removal. */
  remove(col, id) {
    const rec = this.get(col, id);
    if (rec) { rec.deleted_at = now(); persist(); }
  },

  hardRemove(col, id) {
    state[col] = (state[col] || []).filter((r) => r.id !== id);
    persist();
  },

  /* -------- per-user settings -------- */
  setting(key, fallback = null) {
    const u = session.user();
    if (!u) return fallback;
    const row = state.user_settings.find((s) => s.user_id === u.id && s.key === key && !s.deleted_at);
    return row ? row.value : fallback;
  },

  setSetting(key, value) {
    const u = session.user();
    if (!u) return;
    let row = state.user_settings.find((s) => s.user_id === u.id && s.key === key && !s.deleted_at);
    if (row) { row.value = value; row.updated_at = now(); }
    else {
      state.user_settings.push({
        id: uid(), user_id: u.id, key, value,
        created_at: now(), updated_at: now(), deleted_at: null,
      });
    }
    persist();
  },

  /* -------- audit log (sensitive actions) -------- */
  audit(action, detail = '') {
    const u = session.user();
    state.audit_logs.push({
      id: uid(),
      user_id: u ? u.id : null,
      action, detail,
      created_at: now(),
    });
    if (state.audit_logs.length > 2000) state.audit_logs = state.audit_logs.slice(-1500);
    persist();
  },

  /* -------- export / delete -------- */
  exportUserData() {
    const u = session.user();
    if (!u) return null;
    const out = { exported_at: now(), app: 'BudgetBloom', user: { id: u.id, name: u.name, email: u.email } };
    for (const c of COLLECTIONS) {
      if (c === 'users') continue;
      const rows = (state[c] || []).filter((r) => r.user_id === u.id);
      if (rows.length) out[c] = rows;
    }
    this.audit('data_export', 'User exported their data');
    return out;
  },

  deleteUserData() {
    const u = session.user();
    if (!u) return;
    for (const c of COLLECTIONS) {
      if (c === 'audit_logs') continue;
      state[c] = (state[c] || []).filter((r) => r.user_id !== u.id);
    }
    state.audit_logs.push({ id: uid(), user_id: u.id, action: 'account_deleted', detail: 'User deleted account data', created_at: now() });
    state.session = null;
    persist();
  },

  wipeAll() {
    state = blank();
    persist();
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  },
};

/* ---------------- session / local auth ----------------
   Local demo authentication only. When Supabase is connected,
   replace with supabase.auth and remove password storage here.
   Passwords are hashed with SHA-256 + per-user salt — adequate
   for an on-device demo gate, NOT for server use. */

async function hash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const session = {
  user() {
    if (!state || !state.session) return null;
    return state.users.find((u) => u.id === state.session && !u.deleted_at) || null;
  },

  role() {
    const u = this.user();
    return u ? (u.role || 'individual') : null;
  },

  isAdmin() { return ['admin', 'founder'].includes(this.role()); },

  async signup({ name, email, password }) {
    email = email.trim().toLowerCase();
    if (state.users.some((u) => u.email === email && !u.deleted_at)) {
      throw new Error('An account with that email already exists. Try logging in.');
    }
    const salt = uid();
    // First account in this install becomes Founder / Super Admin.
    const role = state.users.filter((u) => !u.deleted_at).length === 0 ? 'founder' : 'individual';
    const user = {
      id: uid(), name: name.trim(), email, salt,
      pass: await hash(salt + password),
      role, household_id: null,
      created_at: now(), updated_at: now(), deleted_at: null,
    };
    state.users.push(user);
    state.session = user.id;
    persist();
    db.audit('signup', `New account: ${email} (role: ${role})`);
    return user;
  },

  async login(email, password) {
    email = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email === email && !u.deleted_at);
    if (!user) throw new Error('No account found with that email.');
    if (user.pass !== await hash(user.salt + password)) throw new Error('That password does not match. Try again or reset it.');
    state.session = user.id;
    persist();
    db.audit('login', email);
    return user;
  },

  async resetPassword(email, newPassword) {
    email = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email === email && !u.deleted_at);
    if (!user) throw new Error('No account found with that email.');
    user.salt = uid();
    user.pass = await hash(user.salt + newPassword);
    user.updated_at = now();
    persist();
    db.audit('password_reset', email);
    return user;
  },

  logout() {
    db.audit('logout', '');
    state.session = null;
    persist();
  },
};

/* ---------------- file blobs (IndexedDB) ---------------- */

const IDB_NAME = 'budgetbloom-files';
let idbPromise = null;

function idb() {
  if (!idbPromise) {
    idbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return idbPromise;
}

export const files = {
  async save(id, blob) {
    const d = await idb();
    return new Promise((res, rej) => {
      const tx = d.transaction('files', 'readwrite');
      tx.objectStore('files').put(blob, id);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
  async get(id) {
    const d = await idb();
    return new Promise((res, rej) => {
      const req = d.transaction('files').objectStore('files').get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  },
  async remove(id) {
    const d = await idb();
    return new Promise((res, rej) => {
      const tx = d.transaction('files', 'readwrite');
      tx.objectStore('files').delete(id);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
};
