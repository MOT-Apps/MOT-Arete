/* =====================================================================
   MOT Arete: the all-in-one MOT health app (offline PWA), plain JavaScript.
   ---------------------------------------------------------------------
   - Home screen of section tiles: Workout, Me (profile + stats), and
     Breathe / Meditate / Sleep (coming soon, hideable). Optional Daily
     Stoic line from quotes.js (no title; author and source under the quote).
   - Several profiles per device, each with its own data under
     motarete.prof.<id>. A device registry lives at motarete.meta.v1.
     Existing single-user motarete.v1 data is absorbed into the first
     profile created. MOT Gym (motgym.v1) is copied in the same way when
     both apps share the same origin; otherwise use a backup export/import.
   - A profile is opened with its date of birth, or a 6-digit code stored
     only as a salted SHA-256 hash (never the plain digits). A device
     admin PIN (also a salted hash, set when the first profile is created)
     can reset a code back to date of birth.
   - The UI is rebuilt from state with render(); clicks are handled by one
     delegated listener using data-act="..." attributes; typing in inputs
     updates state directly (no re-render) so the keyboard stays open.
   ===================================================================== */
"use strict";

const APP_VERSION = "1.1.0";
const KEY = "motarete.v1";
const LEGACY_KEY = "motgym.v1";   // MOT Gym, copied in once on first launch
const LEGACY_IDB = "motgym";
/* KEY is the old single-user store, read once and absorbed into the first profile. */

/* ---------------- exercise library (same ids as the Page) ---------------- */
const PARTS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio", "Other"];
const TYPES = { weight: "Weight × reps", cardio: "Distance & time", duration: "Duration (hold)" };
const SEED = {
  Chest: ["Bench Press (Barbell)", "Bench Press (Dumbbell)", "Incline Bench Press (Barbell)", "Incline Bench Press (Dumbbell)", "Decline Bench Press (Barbell)", "Chest Press (Machine)", "Incline Chest Press (Machine)", "Chest Fly (Dumbbell)", "Cable Crossover", "Pec Deck (Machine)", "Push Up", "Chest Dip"],
  Back: ["Deadlift (Barbell)", "Pull Up", "Chin Up", "Assisted Pull Up (Machine)", "Lat Pulldown (Cable)", "Close Grip Lat Pulldown (Cable)", "Bent Over Row (Barbell)", "Bent Over Row (Dumbbell)", "Single Arm Row (Dumbbell)", "Seated Row (Cable)", "Seated Row (Machine)", "T-Bar Row", "Straight Arm Pulldown (Cable)", "Rack Pull", "Back Extension", "Shrug (Barbell)", "Shrug (Dumbbell)"],
  Legs: ["Squat (Barbell)", "Front Squat (Barbell)", "Goblet Squat (Dumbbell)", "Hack Squat (Machine)", "Leg Press", "Romanian Deadlift (Barbell)", "Romanian Deadlift (Dumbbell)", "Sumo Deadlift (Barbell)", "Leg Extension (Machine)", "Lying Leg Curl (Machine)", "Seated Leg Curl (Machine)", "Bulgarian Split Squat", "Walking Lunge (Dumbbell)", "Hip Thrust (Barbell)", "Glute Kickback (Cable)", "Hip Abductor (Machine)", "Hip Adductor (Machine)", "Standing Calf Raise", "Seated Calf Raise"],
  Shoulders: ["Overhead Press (Barbell)", "Shoulder Press (Dumbbell)", "Shoulder Press (Machine)", "Arnold Press (Dumbbell)", "Lateral Raise (Dumbbell)", "Lateral Raise (Cable)", "Front Raise (Dumbbell)", "Reverse Fly (Dumbbell)", "Reverse Pec Deck (Machine)", "Face Pull (Cable)", "Upright Row (Barbell)"],
  Arms: ["Bicep Curl (Barbell)", "Bicep Curl (Dumbbell)", "Bicep Curl (Cable)", "EZ Bar Curl", "Hammer Curl (Dumbbell)", "Preacher Curl", "Incline Curl (Dumbbell)", "Concentration Curl", "Triceps Pushdown (Cable)", "Triceps Rope Pushdown (Cable)", "Overhead Triceps Extension (Cable)", "Overhead Triceps Extension (Dumbbell)", "Skullcrusher (EZ Bar)", "Close Grip Bench Press", "Triceps Dip", "Wrist Curl"],
  Core: ["Crunch", "Cable Crunch", "Sit Up", "Decline Crunch", "Hanging Leg Raise", "Hanging Knee Raise", "Ab Wheel Rollout", "Russian Twist", "Pallof Press (Cable)", "Plank:duration", "Side Plank:duration", "Dead Hang:duration"],
  Cardio: ["Treadmill Run:cardio", "Treadmill Walk (Incline):cardio", "Outdoor Run:cardio", "Outdoor Walk:cardio", "Cycling (Stationary):cardio", "Rowing Machine:cardio", "Elliptical:cardio", "Stair Climber:cardio", "Assault Bike:cardio", "Skipping Rope:duration"]
};
/* body measurements: [key, label, unit] */
const BM = [["weight", "Body weight", "kg"], ["bodyfat", "Body fat", "%"], ["neck", "Neck", "cm"], ["chest", "Chest", "cm"], ["waist", "Waist", "cm"], ["hips", "Hips", "cm"], ["arm", "Arm (biceps)", "cm"], ["thigh", "Thigh", "cm"], ["calf", "Calf", "cm"]];

/* ---------------- small helpers ---------------- */
const $ = (s) => document.querySelector(s);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, "0");
const fmtD = (t) => { const d = new Date(t); return pad(d.getDate()) + "-" + pad(d.getMonth() + 1) + "-" + String(d.getFullYear()).slice(2); }; // dd-mm-yy
const fmtT = (t) => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const fmtDur = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? h + "h " + (m % 60) + "m" : (m % 60) + "m"; };
const clock = (s0) => { const s = Math.max(0, Math.round(s0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + pad(m) : String(m)) + ":" + pad(x); };
const num = (v) => { v = String(v).trim(); if (v === "") return null; const n = parseFloat(v.replace(",", ".")); return isFinite(n) ? n : null; };
const r2 = (n) => Math.round(n * 100) / 100;
const fN = (n) => (n == null ? "" : String(r2(n)));
const fK = (n) => Math.round(n).toLocaleString("en-GB");
const e1rm = (w, r) => (!w || !r || r < 1 ? 0 : r === 1 ? w : w * (1 + r / 30)); // Epley
const isoDay = (t) => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const dayT = (iso) => new Date(iso + "T12:00").getTime();
const clone = (o) => JSON.parse(JSON.stringify(o));
/* escape any user text before putting it in HTML */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function seedExercises() {
  const out = [];
  Object.keys(SEED).forEach((p) => SEED[p].forEach((raw) => { const [name, type] = raw.split(":"); out.push({ id: "x-" + slug(name), name, part: p, type: type || "weight", custom: false }); }));
  return out;
}
function defaults() {
  return { app: "MOT Arete", format: "jkm-gymlog", schema: 1, units: { weight: "kg", distance: "km", length: "cm" },
    settings: { rest: 150, sound: true, vibrate: true, theme: "dark", awake: true, rpe: false, blockStart: "", deloadEvery: 6, lastBackup: null, bar: 20,
      displayName: "", z2lo: 115, z2hi: 128, z2target: 210, stoic: true, setupDone: false, progLoaded: false,
      features: defaultFeatures(), installNudgeDismissed: false, backupNudgeDismissed: false },
    profile: defaultProfile(),
    exercises: seedExercises(), workouts: [], templates: [], body: [], bp: [], kit: [], active: null, rest: null };
}
/* Make any loaded/imported object safe to use (fills gaps, adds new seed exercises). */
function migrate(j) {
  const d = defaults();
  j.settings = Object.assign(d.settings, j.settings || {});
  ["workouts", "templates", "body", "exercises", "bp", "kit"].forEach((k) => { if (!Array.isArray(j[k])) j[k] = []; });
  if (j.settings.z2lo == null) j.settings.z2lo = 115;
  if (j.settings.z2target == null) j.settings.z2target = 210;
  if (j.settings.stoic == null) j.settings.stoic = true;
  if (j.settings.z2hi == null) j.settings.z2hi = 128;
  j.profile = Object.assign(defaultProfile(), j.profile || {});
  j.settings.features = Object.assign(defaultFeatures(), j.settings.features || {});
  if (j.settings.stoic === false) j.settings.features.stoic = false;
  if (j.settings.installNudgeDismissed == null) j.settings.installNudgeDismissed = false;
  if (j.settings.backupNudgeDismissed == null) j.settings.backupNudgeDismissed = false;
  if (j.workouts.length || j.templates.length || (j.bp && j.bp.length) || j.settings.setupDone) j.settings.setupDone = true;
  const have = new Set(j.exercises.map((e) => e.id));
  d.exercises.forEach((e) => { if (!have.has(e.id)) j.exercises.push(e); });
  j.units = d.units; j.app = d.app; j.format = d.format; j.schema = 1; j.rest = null;
  if (j.active === undefined) j.active = null;
  delete j.exportedAt; delete j.note;
  return j;
}

/* ---------------- storage: localStorage + IndexedDB mirror ---------------- */
let db;
let meta = emptyMeta();
let pendingLegacy = null;
let saveTimer = null;
function lsLoad(key) { try { const r = localStorage.getItem(key); return r ? migrate(JSON.parse(r)) : null; } catch (e) { return null; } }
/* One-off copy of MOT Gym data, only when it is already in this browser on this site (same origin). The old copy is never changed. Different sites (for example mix-jkm.github.io and mot-apps.github.io) do not share storage, so a backup export/import is used there. */
async function loadLegacy() {
  let d = lsLoad(LEGACY_KEY);
  if (!d) {
    try {
      const names = indexedDB.databases ? await indexedDB.databases() : null;
      if (!names || names.some((x) => x.name === LEGACY_IDB)) {
        const raw = await idb("readonly", (st) => st.get(LEGACY_KEY), LEGACY_IDB);
        d = raw ? migrate(JSON.parse(raw)) : null;
      }
    } catch (e) { d = null; }
  }
  if (d) { d.settings.migratedFrom = LEGACY_KEY; d.settings.stoic = true; }
  return d;
}
function idb(mode, fn, name) {
  return new Promise((res) => {
    try {
      const rq = indexedDB.open(name || "motarete", 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
      rq.onsuccess = () => { const tx = rq.result.transaction("kv", mode); const st = tx.objectStore("kv"); const r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => res(null); };
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
/* Save now to localStorage; IndexedDB copy is written a moment later. */
function save() {
  if (!meta.currentId || !db) return;
  const k = profileKey(meta.currentId);
  try { localStorage.setItem(k, JSON.stringify(db)); } catch (e) { toast("Could not save: storage full or blocked"); }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => idb("readwrite", (st) => st.put(JSON.stringify(db), k)), 800);
  const rec = meta.profiles.find((p) => p.id === meta.currentId);
  if (rec && db.profile) {
    let dirty = false;
    if (rec.name !== db.profile.name) { rec.name = db.profile.name; dirty = true; }
    if (rec.dob !== db.profile.dob) { rec.dob = db.profile.dob; dirty = true; }
    const hasPin = !!(db.profile.pin && db.profile.pin.hash);
    if (rec.hasPin !== hasPin) { rec.hasPin = hasPin; dirty = true; }
    if (dirty) saveMeta();
  }
}
/* Change db through this so it always saves. */
function update(fn) { fn(db); save(); }

/* ---------- profiles, codes, features (device-local) ---------- */
const META_KEY = "motarete.meta.v1";
const PROFILE_PREFIX = "motarete.prof.";
const HOME_LINE = "Arete: excellence of body and mind";
const profileKey = (id) => PROFILE_PREFIX + id;
const restKey = () => (meta.currentId ? profileKey(meta.currentId) + ".rest" : "motarete.rest.tmp");

/* Feature flags live on each profile so they are easy to add to later:
   put a new entry in FEATURES and it appears under Settings › Features. */
const FEATURES = [
  { id: "sharedDevice", label: "Shared device mode", blurb: "Show the profile list every time this app is opened, and lock this profile after a stretch of no use. The “Stay on this profile” tick is not used while this is on.", def: false,
    extra: { id: "lockMinutes", label: "Lock after (minutes of no use)", type: "number", def: 5, min: 1, max: 120 } },
  { id: "stoic", label: "Daily Stoic line", blurb: "Show a short quote on the home screen.", def: true },
  { id: "tileBreathe", label: "Breathe tile", blurb: "Show the Breathe tile on the home screen (coming soon).", def: true },
  { id: "tileMeditate", label: "Meditate tile", blurb: "Show the Meditate tile on the home screen (coming soon).", def: true },
  { id: "tileSleep", label: "Sleep tile", blurb: "Show the Sleep tile on the home screen (coming soon).", def: true },
  { id: "zone2Target", label: "Zone 2 target", blurb: "Show a weekly Zone 2 minutes target in Stats.", def: true },
  { id: "nudgeInstall", label: "Add to Home Screen reminder", blurb: "Occasionally suggest adding MOT Arete to the Home Screen.", def: true },
  { id: "nudgeBackup", label: "Backup reminder", blurb: "Suggest a backup once you have some data on this profile.", def: true }
];

function defaultFeatures() {
  const o = {};
  FEATURES.forEach((f) => { o[f.id] = f.def; if (f.extra) o[f.extra.id] = f.extra.def; });
  return o;
}
function defaultProfile() {
  return { name: "", dob: "", height: null, weight: null, waist: null, rhr: null, activity: "", goal: "", firstName: "", lastName: "", phone: "", email: "", pin: null };
}
function emptyMeta() { return { profiles: [], currentId: null, stayOnProfile: false, adminPin: null }; }
function feat(id) {
  const def = FEATURES.find((f) => f.id === id);
  const bag = (db && db.settings && db.settings.features) || {};
  if (id === "stoic" && bag.stoic == null && db && db.settings && db.settings.stoic != null) return db.settings.stoic !== false;
  if (bag[id] == null) return def ? def.def : false;
  return bag[id];
}
function featNum(id, fallback) {
  const bag = (db && db.settings && db.settings.features) || {};
  const n = num(bag[id]);
  return n == null ? (fallback == null ? 5 : fallback) : n;
}

function titleCaseLine(s) {
  const small = /^(of|and|the|a|an|to|in|on|for|or|but)$/i;
  const words = String(s || "").split(" ");
  return words.map((w, i) => {
    const m = w.match(/^([^A-Za-z]*)(.*?)([^A-Za-z]*)$/);
    if (!m || !m[2]) return w;
    const core = m[2];
    if (i > 0 && i < words.length - 1 && small.test(core)) return m[1] + core.toLowerCase() + m[3];
    return m[1] + core.charAt(0).toUpperCase() + core.slice(1).toLowerCase() + m[3];
  }).join(" ");
}

function validYMD(y, m, d) {
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  const now = new Date();
  if (dt > Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) return null;
  if (y < 1900) return null;
  return y + "-" + pad(m) + "-" + pad(d);
}
function parseDob(s) {
  if (s == null) return null;
  s = String(s).trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return validYMD(+m[1], +m[2], +m[3]);
  const digits = s.replace(/\D/g, "");
  if (digits.length === 6) {
    const dd = +digits.slice(0, 2), mm = +digits.slice(2, 4), yy = +digits.slice(4, 6);
    const year = yy >= 30 ? 1900 + yy : 2000 + yy;
    return validYMD(year, mm, dd);
  }
  if (digits.length === 8) return validYMD(+digits.slice(4, 8), +digits.slice(2, 4), +digits.slice(0, 2));
  return null;
}
function dobToCode(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-");
  return d + m + String(y).slice(2);
}
function fmtDob(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return d + "/" + m + "/" + String(y).slice(2);
}
/* One Date of birth box, always shown as dd/mm/yy. Slashes are inserted as the six digits are typed.
   When the same date is used as the default profile code, it is the six digits only (ddmmyy). */
function formatDobTyping(raw) {
  const d = String(raw == null ? "" : raw).replace(/\D/g, "").slice(0, 6);
  if (d.length <= 2) return d;
  if (d.length <= 4) return d.slice(0, 2) + "/" + d.slice(2);
  return d.slice(0, 2) + "/" + d.slice(2, 4) + "/" + d.slice(4);
}
function maskDobField(el) {
  const next = formatDobTyping(el.value);
  if (el.value !== next) {
    el.value = next;
    try { el.setSelectionRange(next.length, next.length); } catch (e) { /* ignore */ }
  }
  return next;
}
function shownDob(val) {
  if (!val) return "";
  const iso = parseDob(val);
  return iso ? fmtDob(iso) : formatDobTyping(val);
}
function dobField(dataIn, dataK, value) {
  return '<label class="muted">Date of birth<input class="f dob-in" type="text" inputmode="numeric" maxlength="8" autocomplete="off" data-in="' + dataIn + '" data-k="' + dataK + '" placeholder="dd/mm/yy" value="' + esc(shownDob(value)) + '"></label>';
}
const DOB_HINT = "Shown as dd/mm/yy. Type the six digits and the slashes are added for you.";
function ageYears(iso, at) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const now = at ? new Date(at) : new Date();
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
  return a;
}
function z2Hint() {
  const p = db && db.profile;
  if (!p || !p.dob) return null;
  const age = ageYears(p.dob);
  if (age == null || age < 8 || age > 100) return null;
  const hrMax = Math.round(208 - 0.7 * age); /* Tanaka; no sex used */
  const rhr = p.rhr;
  let lo, hi, method;
  if (rhr && rhr >= 30 && rhr < hrMax - 10) {
    lo = Math.round(rhr + 0.6 * (hrMax - rhr));
    hi = Math.round(rhr + 0.7 * (hrMax - rhr));
    method = "your age and resting heart rate";
  } else {
    lo = Math.round(hrMax * 0.6);
    hi = Math.round(hrMax * 0.7);
    method = "your age";
  }
  return { age, hrMax, lo, hi, method };
}
function bmiOf(p) {
  if (!p || !p.height || !p.weight || p.height < 80 || p.weight < 20) return null;
  return r2(p.weight / Math.pow(p.height / 100, 2));
}

/* Salted SHA-256 via Web Crypto. The plain 6-digit PIN is never stored. */
function toHex(buf) { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
function fromHex(hex) {
  const a = new Uint8Array((hex || "").length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return a;
}
function timingSafeEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
async function hashPin(pin, saltBytes) {
  const pinB = new TextEncoder().encode(String(pin));
  const data = new Uint8Array(saltBytes.length + pinB.length);
  data.set(saltBytes, 0); data.set(pinB, saltBytes.length);
  const dig = await crypto.subtle.digest("SHA-256", data);
  return toHex(dig);
}
async function makePinRecord(pin) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return { salt: toHex(salt), hash: await hashPin(pin, salt), algo: "SHA-256" };
}
async function verifyHash(rec, pin) {
  if (!rec || !rec.salt || !rec.hash) return false;
  try { return timingSafeEq(await hashPin(pin, fromHex(rec.salt)), rec.hash); } catch (e) { return false; }
}
function only6(s) { const d = String(s || "").replace(/\D/g, ""); return /^\d{6}$/.test(d) ? d : ""; }

async function verifyProfileCode(data, entered) {
  const pinRec = data && data.profile && data.profile.pin;
  if (pinRec && pinRec.hash) {
    const pin = only6(entered);
    return pin ? verifyHash(pinRec, pin) : false;
  }
  const want = data && data.profile && data.profile.dob;
  if (!want) return false;
  const iso = parseDob(entered);
  if (iso && iso === want) return true;
  return String(entered || "").replace(/\D/g, "") === dobToCode(want);
}

/*
 * TODO(Phase 2): email-based self-reset needs a server and is not available
 * in this offline, on-device build. Do not send any profile data, dates of
 * birth, codes or PINs off the device. See README “Phase 2: cloud accounts”.
 */
function requestEmailReset() {
  toast("Reset by email is not available yet. This app stays on this device. Use Reset code with the device admin PIN.");
}

function isGymDb(j) { return !!(j && typeof j === "object" && (j.format === "jkm-gymlog" || Array.isArray(j.workouts))); }
async function readGymFrom(key, idbName) {
  try { const r = localStorage.getItem(key); if (r) { const j = JSON.parse(r); if (isGymDb(j)) return migrate(j); } } catch (e) { /* ignore */ }
  try {
    const raw = await idb("readonly", (st) => st.get(key), idbName);
    if (raw) { const j = typeof raw === "string" ? JSON.parse(raw) : raw; if (isGymDb(j)) return migrate(j); }
  } catch (e) { /* ignore */ }
  return null;
}
function clearOldUserKey() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  try { localStorage.removeItem(KEY + ".rest"); } catch (e) { /* ignore */ }
  idb("readwrite", (st) => st.delete(KEY));
}
function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ }
  idb("readwrite", (st) => st.put(JSON.stringify(meta), META_KEY));
}
function loadMetaSync() {
  try { const r = localStorage.getItem(META_KEY); if (r) { const j = JSON.parse(r); if (j && Array.isArray(j.profiles)) return Object.assign(emptyMeta(), j); } } catch (e) { /* ignore */ }
  return null;
}
async function loadMeta() {
  let m = loadMetaSync();
  if (!m) {
    try {
      const raw = await idb("readonly", (st) => st.get(META_KEY));
      if (raw) { const j = JSON.parse(raw); if (j && Array.isArray(j.profiles)) m = Object.assign(emptyMeta(), j); }
    } catch (e) { m = null; }
  }
  return m || emptyMeta();
}
async function loadProfileData(id) {
  const k = profileKey(id);
  let d = lsLoad(k);
  if (!d) {
    try { const raw = await idb("readonly", (st) => st.get(k)); d = raw ? migrate(JSON.parse(raw)) : null; if (d) try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { /* ignore */ } }
    catch (e) { d = null; }
  }
  return d;
}
function loadRest() {
  try { ui.rest = JSON.parse(localStorage.getItem(restKey()) || "null"); } catch (e) { ui.rest = null; }
}
function hasRealData() {
  if (!db) return false;
  if ((db.workouts && db.workouts.length) || (db.bp && db.bp.length) || (db.body && db.body.length)) return true;
  const p = db.profile || {};
  return !!(p.height || p.weight || p.waist || p.rhr);
}
function homeSections() {
  return SECTIONS.filter((x) => {
    if (x.id === "breathe") return feat("tileBreathe") !== false;
    if (x.id === "meditate") return feat("tileMeditate") !== false;
    if (x.id === "sleep") return feat("tileSleep") !== false;
    return true;
  });
}
function isStandalone() { return window.matchMedia("(display-mode: standalone)").matches || !!navigator.standalone; }

async function wipeAllLocal() {
  stopRest();
  const ids = (meta.profiles || []).map((p) => p.id);
  ids.forEach((id) => {
    try { localStorage.removeItem(profileKey(id)); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(profileKey(id) + ".rest"); } catch (e) { /* ignore */ }
  });
  try { localStorage.removeItem(META_KEY); } catch (e) { /* ignore */ }
  clearOldUserKey();
  await idb("readwrite", (st) => {
    ids.forEach((id) => { st.delete(profileKey(id)); st.delete(profileKey(id) + ".rest"); });
    st.delete(META_KEY);
    st.delete(KEY);
  });
  meta = emptyMeta();
  pendingLegacy = null;
  db = defaults();
  ui.picking = true;
  ui.unlockId = null;
  ui.currentUnlocked = false;
  ui.setPage = null;
  ui.sec = "home";
  ui.summary = null;
  ui.setup = null;
  ui.kitEdit = null;
  ui.picker = {};
}

let lastActive = Date.now();
function bumpActive() { lastActive = Date.now(); }
function tickAutoLock() {
  if (!meta.currentId || ui.picking || !db) return;
  if (!feat("sharedDevice")) return;
  const mins = Math.max(1, featNum("lockMinutes", 5));
  if (Date.now() - lastActive >= mins * 60 * 1000) lockToPicker("Locked after a period of no use");
}
function lockToPicker(msg) {
  if (db && meta.currentId) save();
  meta.currentId = null;
  meta.stayOnProfile = false;
  saveMeta();
  ui.picking = true;
  ui.currentUnlocked = false;
  ui.unlockId = null;
  ui.setPage = null;
  if (msg) toast(msg);
  render();
}

async function createProfileFromForm(andImport) {
  const f = ui.picker || {};
  const name = String(f.name || "").trim();
  const dob = parseDob(f.dob || f.code || "");
  if (!name) { toast("Enter a name"); return false; }
  if (!dob) { toast("Enter a date of birth as dd/mm/yy"); return false; }
  const isFirst = !meta.profiles.length;
  if (isFirst && !meta.adminPin) {
    const a = only6(f.admin), b = only6(f.admin2);
    if (!a) { toast("Choose a 6-digit device admin PIN"); return false; }
    if (a !== b) { toast("The device admin PIN and its confirmation do not match"); return false; }
    meta.adminPin = await makePinRecord(a);
  }
  const id = uid();
  let data, notice = "";
  if (pendingLegacy) {
    data = migrate(pendingLegacy);
    const from = data.settings.migratedFrom || KEY;
    pendingLegacy = null;
    if (from === KEY) clearOldUserKey();
    notice = from === LEGACY_KEY ? "Your MOT Gym data was copied in for this profile" : "Existing data on this device was kept for this profile";
  } else {
    data = defaults();
  }
  data.profile = Object.assign(defaultProfile(), data.profile || {}, { name, dob, pin: null });
  data.settings.displayName = name;
  data.settings.setupDone = true;
  meta.profiles.push({ id, name, dob, hasPin: false });
  meta.currentId = id;
  const shared = !!(data.settings.features && data.settings.features.sharedDevice);
  meta.stayOnProfile = shared ? false : f.stay !== false;
  db = data;
  saveMeta();
  save();
  ui.picking = false;
  ui.currentUnlocked = true;
  ui.unlockId = null;
  ui.sec = "home";
  ui.setPage = null;
  ui.picker = {};
  loadRest();
  bumpActive();
  render();
  if (notice) toast(notice);
  if (andImport) setTimeout(() => { ui.fileMode = "json"; $("#fileIn").click(); }, 50);
  return true;
}

async function openProfile(id, entered, stay) {
  const rec = meta.profiles.find((p) => p.id === id);
  if (!rec) { toast("That profile was not found"); return false; }
  const data = await loadProfileData(id);
  if (!data) { toast("Could not load that profile"); return false; }
  const ok = await verifyProfileCode(data, entered);
  if (!ok) { toast((data.profile && data.profile.pin && data.profile.pin.hash) ? "That code does not match" : "That date of birth does not match"); return false; }
  if (meta.currentId && meta.currentId !== id && db && ui.currentUnlocked) save();
  db = data;
  meta.currentId = id;
  const shared = feat("sharedDevice");
  meta.stayOnProfile = shared ? false : !!stay;
  saveMeta();
  ui.picking = false;
  ui.currentUnlocked = true;
  ui.unlockId = null;
  ui.sec = "home";
  ui.setPage = null;
  ui.picker = {};
  loadRest();
  bumpActive();
  render();
  return true;
}

/* ---------- profile picker, Me, settings pages ---------- */
function vPicker() {
  const f = ui.picker || (ui.picker = { name: "", dob: "", stay: true, admin: "", admin2: "" });
  const list = meta.profiles || [];
  const canCancel = !!(ui.currentUnlocked && meta.currentId);
  let h = "";
  if (pendingLegacy && !list.length) {
    h += '<div class="card" style="border-color:var(--bronze)"><div class="h3">Data already on this device</div><div>We found existing MOT Arete or MOT Gym data in this browser. Enter a name and date of birth and it will be kept for this first profile. The old MOT Gym copy, if any, is left untouched.</div></div>';
  }
  if (list.length && !ui.adding) {
    h += '<div class="card"><div class="h3">Who is this for?</div><div class="muted">Choose a profile on this device. Each person has their own data.</div>';
    list.forEach((p) => {
      const age = ageYears(p.dob);
      h += '<button class="btn block left" data-act="pickUnlock" data-id="' + p.id + '"><span class="grow"><b>' + esc(p.name) + '</b><span class="muted"> · ' + (age != null ? age + " years" : "date of birth set") + (p.hasPin ? " · code set" : "") + "</span></span><span>›</span></button>";
    });
    h += "</div>";
    if (ui.unlockId) {
      const p = list.find((x) => x.id === ui.unlockId) || {};
      const hasPin = !!p.hasPin;
      h += '<div class="card" style="border-color:var(--acc)"><div class="h3">' + esc(p.name || "Profile") + "</div>";
      if (hasPin) {
        h += '<label class="muted">6-digit code<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="off" data-in="picker" data-k="code" value="' + esc(f.code || "") + '" placeholder="••••••"></label>';
      } else {
        h += dobField("picker", "code", f.code || f.dob || "") +
          '<div class="muted" style="margin-top:6px">' + DOB_HINT + " If you have not set a code, this is the date of birth.</div>";
      }
      const sharedKnown = false;
      h += '<label class="toggle stay-tick" style="width:100%;margin-top:10px"><span class="grow">Stay on this profile</span><input type="checkbox" data-in="picker" data-k="stay"' + (f.stay !== false ? " checked" : "") + ' style="width:22px;height:22px"></label>' +
        '<div class="muted">If this profile uses Shared device mode, the list is shown every time and this tick is ignored.</div>' +
        '<button class="btn pri big block" data-act="unlockGo">Open profile</button>' +
        '<button class="btn block" data-act="pickCancel">Cancel</button></div>';
    }
    h += '<button class="btn block" data-act="addProfile">Add another person</button>';
    if (canCancel) h += '<button class="btn block" data-act="pickerBack">Back</button>';
    h += '<div class="muted" style="margin-top:10px;text-align:center">MOT Arete ' + APP_VERSION + "</div>";
    return h;
  }
  /* create / add form */
  h += '<div class="card setup-card"><div class="h3">' + (list.length ? "Add a person" : "Welcome to MOT Arete") + "</div>" +
    "<div>Your all-in-one health app. Each person on this device has their own profile and data. Nothing is sent anywhere: no sign-in, no tracking.</div></div>";
  h += '<div class="card"><div class="h3">This profile</div>' +
    '<label class="muted">Name<input class="f" data-in="picker" data-k="name" value="' + esc(f.name || "") + '" placeholder="Shown on this device" autocomplete="off"></label>' +
    '<div style="margin-top:8px">' + dobField("picker", "dob", f.dob || "") + "</div>" +
    '<div class="muted" style="margin-top:6px">Required. ' + DOB_HINT + ' Age and a Zone 2 hint are worked out from this.</div></div>';
  if (!list.length && !meta.adminPin) {
    h += '<div class="card"><div class="h3">Device admin PIN</div>' +
      '<div class="muted">Set once on this device, when the first profile is created. You will need it if someone forgets a profile code and you want to reset that code back to their date of birth. It is not hard-coded and it is stored only as a salted hash on this device.</div>' +
      '<label class="muted" style="display:block;margin-top:8px">Choose a 6-digit PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" data-in="picker" data-k="admin" value="' + esc(f.admin || "") + '" placeholder="••••••"></label>' +
      '<label class="muted" style="display:block;margin-top:8px">Confirm PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" data-in="picker" data-k="admin2" value="' + esc(f.admin2 || "") + '" placeholder="••••••"></label></div>';
  }
  h += '<label class="toggle stay-tick" style="width:100%"><span class="grow">Stay on this profile</span><input type="checkbox" data-in="picker" data-k="stay"' + (f.stay !== false ? " checked" : "") + ' style="width:22px;height:22px"></label>';
  h += '<button class="btn pri big block" data-act="createProfile">Create profile</button>';
  h += '<button class="btn block" data-act="importForNew">I have a backup to import</button>';
  if (list.length) h += '<button class="btn block" data-act="pickCancel">Cancel</button>';
  h += '<div class="muted" style="margin-top:10px;text-align:center">MOT Arete ' + APP_VERSION + "</div>";
  return h;
}

function slimNudge(kind, label) {
  return '<div class="nudge-slim" data-nudge="' + kind + '">' +
    '<button type="button" class="nudge-go" data-act="' + (kind === "install" ? "openInstall" : "openBackup") + '"><span class="grow">' + esc(label) + '</span><span class="nudge-chev" aria-hidden="true">›</span></button>' +
    '<button type="button" class="nudge-x" data-act="dismissNudge" data-k="' + kind + '" aria-label="Dismiss">×</button>' +
    "</div>";
}
function nudgeCards() {
  let h = "";
  const s = db.settings || {};
  if (feat("nudgeInstall") && !isStandalone() && !s.installNudgeDismissed) {
    h += slimNudge("install", "Add Arete to your Home Screen");
  }
  if (feat("nudgeBackup") && hasRealData() && !s.lastBackup && !s.backupNudgeDismissed) {
    h += slimNudge("backup", "Back up this profile");
  }
  return h;
}
function vInstall() {
  return '<div class="card"><div class="h3">Add Arete to your Home Screen</div>' +
    "<div>Installing MOT Arete from the browser means it opens like an app, works offline, and is harder for the browser to clear than a Safari tab.</div></div>" +
    '<div class="card"><div class="h3">iPhone or iPad</div><div>In <b>Safari</b> tap Share (□↑), then <b>Add to Home Screen</b>, then Add.</div></div>' +
    '<div class="card"><div class="h3">Mac</div><div>In <b>Safari</b> choose File, then <b>Add to Dock</b>.</div></div>' +
    '<button class="btn block" data-act="home">Back to home</button>';
}
function vBackupHelp() {
  return '<div class="card"><div class="h3">Back up this profile</div>' +
    "<div>Your data lives only on this device. Make a backup file and keep it somewhere safe (AirDrop or Save to Files). You can import it later on this device or another one.</div>" +
    '<button class="btn pri big block" data-act="exportJSON">Back up now</button></div>' +
    '<button class="btn block" data-act="home">Back to home</button>';
}

function vHome() {
  const s = db.settings, q = feat("stoic") !== false && s.stoic !== false ? quoteFor(dayIndex()) : null;
  const name = (db.profile && db.profile.name) || s.displayName || "";
  let h = '<div class="home-head">' + markSVG(84) +
    '<div class="home-brand">' + esc(titleCaseLine(HOME_LINE)) + "</div>" +
    (name ? '<button type="button" class="home-who" data-act="switchProfile">' + esc(name) + '<span class="muted"> · tap to switch</span></button>' : "") +
    "</div>";
  if (q) h += '<div class="card quote"><blockquote>“' + niceQ(q.t) + '”</blockquote><div class="q-by">' + esc(q.a) + '</div><div class="q-src">' + esc(q.s) + '</div><div class="muted q-tr">Translation: ' + esc(q.tr) + "</div></div>";
  h += nudgeCards();
  if (db.active) h += '<button class="btn block left resume" data-act="go" data-v="workout">' + icon("workout") + '<span class="grow">Workout in progress: ' + esc(db.active.name) + '</span><span>Resume ›</span></button>';
  h += '<div class="tiles">' + homeSections().map((x) => '<button class="tile' + (x.live ? "" : " soon") + '" data-act="go" data-v="' + x.id + '">' + icon(x.id, "tile-i") +
    '<span class="tile-n">' + x.name + '</span><span class="tile-b">' + (x.live ? esc(x.blurb) : "Coming soon") + "</span></button>").join("") + "</div>";
  h += '<div class="muted" style="text-align:center;margin-top:14px">Your data stays on this device. No sign-in, no tracking.</div>';
  return h;
}

const ACTIVITY = [["", "Skip"], ["sedentary", "Sedentary"], ["light", "Light"], ["moderate", "Moderate"], ["active", "Active"], ["very", "Very active"]];
const GOALS = [["", "Skip"], ["strength", "Strength"], ["fat-loss", "Fat loss"], ["longevity", "Longevity"]];

function fieldReason(label, key, input, reason) {
  return '<label class="muted" style="display:block;margin-top:10px">' + label + input + "</label><div class=\"reason\">" + reason + "</div>";
}

function vProfile() {
  const p = db.profile || defaultProfile();
  const age = ageYears(p.dob);
  const hint = z2Hint();
  const bmi = bmiOf(p);
  let h = '<div class="card"><div class="h3">Profile</div>';
  h += '<label class="muted">Name<input class="f" data-in="prof" data-k="name" value="' + esc(p.name || "") + '"></label>';
  h += '<div style="margin-top:8px">' + dobField("prof", "dob", p.dob || "") + "</div>";
  h += '<div class="muted" style="margin-top:6px">' + DOB_HINT + " " + (age != null ? "Age: <b>" + age + "</b>." : "Age is worked out from this.") + "</div>";
  h += fieldReason("Height (cm)", "height",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="height" value="' + fN(p.height) + '">',
    "Used with your weight if you want a BMI figure, and for future body stats. You can skip this.");
  h += fieldReason("Weight (kg)", "weight",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="weight" value="' + fN(p.weight) + '">',
    "A starting weight for your records. You can skip this and log weight later under Stats.");
  h += fieldReason("Waist (cm)", "waist",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="waist" value="' + fN(p.waist) + '">',
    "A simple waist measurement you can track over time. You can skip this.");
  h += fieldReason("Resting heart rate (bpm)", "rhr",
    '<input class="f" inputmode="numeric" data-in="prof" data-k="rhr" value="' + fN(p.rhr) + '">',
    "Used with your age to suggest a Zone 2 heart-rate range. You can skip this.");
  h += '<label class="muted" style="display:block;margin-top:10px">Activity level<select class="f" data-in="prof" data-k="activity">' +
    ACTIVITY.map(([v, l]) => '<option value="' + v + '"' + (p.activity === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>" +
    '<div class="reason">Helps describe how much you move day to day. You can skip this.</div>';
  h += '<label class="muted" style="display:block;margin-top:10px">Goal<select class="f" data-in="prof" data-k="goal">' +
    GOALS.map(([v, l]) => '<option value="' + v + '"' + (p.goal === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>" +
    '<div class="reason">So Stats and, later, other sections can follow what you are aiming for. You can skip this.</div>';
  if (bmi) h += '<div class="muted" style="margin-top:10px">BMI from the height and weight you entered: <b>' + bmi + "</b>. This is only a rough figure from those two numbers.</div>";
  h += "</div>";
  if (hint) {
    h += '<div class="card"><div class="h3">Zone 2 hint</div><div>Based on ' + esc(hint.method) + ", a typical Zone 2 range is <b>" + hint.lo + "–" + hint.hi + " bpm</b> (estimated maximum " + hint.hrMax + " bpm). The talk test still decides Zone 2: you should be able to speak in full sentences.</div>" +
      '<button class="btn sm block" data-act="useZ2Hint" style="margin-top:8px">Use this range</button>' +
      '<div class="muted" style="margin-top:6px">This does not change your range until you tap the button. The estimate uses age and, if you entered one, resting heart rate only.</div></div>';
  }
  return h;
}

function vMe() {
  return vProfile() + '<div class="h3 me-stats-h">Stats</div>' + vStats();
}

function vSettingsHome() {
  const s = db.settings, standalone = isStandalone();
  const daysSince = s.lastBackup ? Math.floor((Date.now() - s.lastBackup) / 864e5) : null;
  let h = "";
  if (!standalone && feat("nudgeInstall") !== false) h += '<div class="card" style="border-color:var(--acc)"><div class="h3">📲 Install as an app</div><div style="font-size:15px"><b>iPhone:</b> in Safari tap Share (□↑) › <b>Add to Home Screen</b> › Add.<br><b>iMac:</b> in Safari choose File › <b>Add to Dock</b>.<br><span class="muted">Then it opens full-screen, works offline and needs no sign-in.</span></div></div>';
  h += '<div class="card"><div class="h3">This profile</div>' +
    '<button class="btn block left" data-act="switchProfile"><span class="grow">Switch profile</span><span>›</span></button>' +
    '<button class="btn block left" data-act="logOut"><span class="grow">Log out of this profile</span><span>›</span></button>' +
    '<div class="muted">Switch keeps this profile ready if “Stay on this profile” is on. Log out always shows the profile list next time.</div></div>';
  h += '<div class="card"><button class="btn block left" data-act="setPage" data-v="details"><span class="grow">My Details</span><span>›</span></button>' +
    '<button class="btn block left" data-act="setPage" data-v="security"><span class="grow">Security</span><span>›</span></button>' +
    '<button class="btn block left" data-act="setPage" data-v="features"><span class="grow">Features</span><span>›</span></button></div>';
  h += '<div class="card"><div class="h3">Backup &amp; iPhone ↔ iMac</div>' +
    '<div class="muted">No cloud account: data lives only on each device, for this profile. ' + (daysSince == null ? "<b>No backup yet.</b>" : "Last backup " + fmtD(s.lastBackup) + (daysSince ? " (" + daysSince + " days ago)" : " (today)") + ".") + "</div>" +
    '<button class="btn pri big block" data-act="exportJSON">⬆ Back up / send to iMac</button>' +
    '<div class="muted" style="margin-top:6px">Opens the share sheet: choose <b>AirDrop</b> to another device, or <b>Save to Files</b>. On the other device open MOT Arete › Settings › Import.</div>' +
    '<button class="btn big block" data-act="importFile">⬇ Import a backup file</button>' +
    '<div class="muted" style="margin-top:6px">Import merges into this profile: nothing is deleted, matching items are updated. Works with MOT Gym and Gym Log Page backups too (jkm-gymlog format).</div>' +
    '<details style="margin-top:10px"><summary>Paste, copy and CSV options</summary>' +
    '<button class="btn block" data-act="copyJSON">Copy backup to clipboard</button>' +
    '<textarea class="f" style="margin-top:8px" data-in="paste" placeholder="Paste a backup JSON">' + esc(ui.paste) + "</textarea>" +
    '<div class="row" style="margin-top:8px"><button class="btn grow" data-act="pasteMerge">Merge in</button><button class="btn grow bad' + (armed("pasterep") ? " armed" : "") + '" data-act="pasteReplace">' + (armed("pasterep") ? "Tap again: replace all" : "Replace all") + "</button></div>" +
    '<div class="row" style="margin-top:8px"><button class="btn sm grow" data-act="exportCSV">Workouts CSV</button><button class="btn sm grow" data-act="exportBodyCSV">Body CSV</button><button class="btn sm grow" data-act="exportBPCSV">BP CSV</button></div></details></div>';
  h += '<div class="card"><div class="h3">On this device</div><div class="muted">' + db.workouts.length + " workouts · " + db.templates.length + " routines · " + db.exercises.filter((e) => e.custom).length + " custom exercises · " + db.body.length + " body entries · " + (db.bp || []).length + " BP readings · " + (db.kit || []).length + " kit items · " + meta.profiles.length + " profile" + (meta.profiles.length === 1 ? "" : "s") + "</div>" +
    (s.migratedFrom ? '<div class="muted" style="margin-top:4px">Earlier data was copied in for this profile. The old MOT Gym copy, if any, was left untouched.</div>' : "") +
    '<div class="muted" id="persistInfo" style="margin-top:4px"></div>' +
    '<button class="btn block" data-act="checkUpdate">Check for app update</button>' +
    '<button class="btn block bad' + (armed("wipe") ? " armed" : "") + '" data-act="wipe">' + (armed("wipe") ? "Tap again to delete EVERYTHING" : "Delete all data on this device") + "</button>" +
    '<div class="muted" style="margin-top:10px">MOT Arete ' + APP_VERSION + " · offline · no sign-in · no tracking</div></div>";
  return h;
}

function vMyDetails() {
  const p = db.profile || defaultProfile();
  return '<div class="card"><div class="h3">My Details</div><div class="muted">Optional, and stored only on this device for this profile. Nothing is sent anywhere.</div>' +
    '<label class="muted" style="display:block;margin-top:8px">First name<input class="f" data-in="prof" data-k="firstName" value="' + esc(p.firstName || "") + '" autocomplete="off"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Last name<input class="f" data-in="prof" data-k="lastName" value="' + esc(p.lastName || "") + '" autocomplete="off"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Phone<input class="f" type="tel" data-in="prof" data-k="phone" value="' + esc(p.phone || "") + '" autocomplete="off"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Email<input class="f" type="email" data-in="prof" data-k="email" value="' + esc(p.email || "") + '" autocomplete="off"></label></div>';
}

function vSecurity() {
  const p = db.profile || defaultProfile();
  const hasPin = !!(p.pin && p.pin.hash);
  const f = ui.secForm || (ui.secForm = {});
  let h = '<div class="card"><div class="h3">Profile code</div>' +
    "<div>To open this profile you enter " + (hasPin ? "the 6-digit code you chose." : "this profile’s date of birth.") + " A code you choose is stored only as a salted SHA-256 hash on this device. The digits themselves are never saved.</div>";
  h += '<div class="muted" style="margin-top:8px">Current code: <b>' + (hasPin ? "A 6-digit PIN you chose" : "Date of birth (" + esc(fmtDob(p.dob) || "set on the profile") + ")") + "</b></div></div>";
  h += '<div class="card"><div class="h3">Change code</div>' +
    (hasPin
      ? '<label class="muted">Current 6-digit code<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="off" data-in="secForm" data-k="current" value="" placeholder="••••••"></label>'
      : dobField("secForm", "current", "") + '<div class="muted" style="margin-top:6px">' + DOB_HINT + "</div>") +
    '<label class="muted" style="display:block;margin-top:8px">New 6-digit PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" data-in="secForm" data-k="next" value="" placeholder="••••••"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Confirm new PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" data-in="secForm" data-k="next2" value="" placeholder="••••••"></label>' +
    '<button class="btn pri block" data-act="changeCode" style="margin-top:10px">Save new code</button></div>';
  h += '<div class="card"><div class="h3">Reset code</div>' +
    "<div>Sets this profile’s code back to its date of birth. This needs the device admin PIN (set when the first profile was created on this device), not the profile code.</div>" +
    '<label class="muted" style="display:block;margin-top:8px">Device admin PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="off" data-in="secForm" data-k="admin" value="" placeholder="••••••"></label>' +
    '<button class="btn block" data-act="resetCode" style="margin-top:10px">Reset code to date of birth</button></div>';
  h += '<div class="card"><div class="h3">Device admin PIN</div>' +
    "<div>Used only to reset a profile code on this device. Stored as a salted hash, never as the digits themselves.</div>" +
    '<label class="muted" style="display:block;margin-top:8px">Current admin PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="off" data-in="secForm" data-k="adminCur" value="" placeholder="••••••"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">New 6-digit admin PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" data-in="secForm" data-k="adminNew" value="" placeholder="••••••"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Confirm new admin PIN<input class="f" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" data-in="secForm" data-k="adminNew2" value="" placeholder="••••••"></label>' +
    '<button class="btn block" data-act="changeAdmin" style="margin-top:10px">Save admin PIN</button></div>';
  /* TODO(Phase 2): email-based self-reset needs a server. See README “Phase 2: cloud accounts”. Do not wire this to a mail sender. */
  h += '<div class="card"><div class="h3">Reset by email</div><div class="muted">Not available yet. A reset email would need a server, and this build stays fully on your device. Use Reset code with the device admin PIN.</div>' +
    '<button class="btn block" data-act="emailResetStub" disabled>Reset by email (not available)</button>' +
    '<div class="muted" style="margin-top:6px">TODO (Phase 2): hook this up only after a cloud account layer exists. See the README.</div></div>';
  return h;
}

function vFeatures() {
  let h = '<div class="card"><div class="h3">Features</div><div class="muted">These switches apply only to this profile, on this device. Adding a new row to the feature list in the app code is enough to show another switch here.</div></div>';
  FEATURES.forEach((f) => {
    const isOn = !!feat(f.id);
    h += '<div class="card" style="padding:4px 14px"><button class="toggle" style="width:100%;background:none;border:0;padding:0;text-align:left" data-act="featToggle" data-k="' + f.id + '"><span class="grow">' + esc(f.label) + "</span>" + sw(isOn) + "</button>" +
      '<div class="muted" style="padding:4px 0 10px">' + esc(f.blurb) + "</div>";
    if (f.extra && isOn) {
      const x = f.extra;
      h += '<label class="muted" style="display:block;padding-bottom:10px">' + esc(x.label) + '<input class="f" inputmode="numeric" data-in="featNum" data-k="' + x.id + '" value="' + esc(featNum(x.id, x.def)) + '"></label>';
    }
    h += "</div>";
  });
  return h;
}

function vSettings() {
  const page = ui.setPage;
  if (page === "details") return vMyDetails();
  if (page === "security") return vSecurity();
  if (page === "features") return vFeatures();
  return vSettingsHome();
}


/* ---------------- UI state (not saved) ---------------- */
const ui = {
  sec: "home", stTab: "overview",
  tab: "workout",
  sheet: null,        // null | "picker" | "builder" | "exDetail"
  pick: null,         // picker state {q, part, sel[], target: "active"|"builder", mk}
  rb: null,           // routine being built {id, name, folder, notes, exercises[]}
  exId: null, metric: "",
  exQ: "", exPart: "All", newEx: null,
  histSeg: "workouts", openW: null, summary: null,
  bodyIn: { date: isoDay(Date.now()) }, bodyMetric: "weight",
  arm: null,          // key of a button waiting for its second "are you sure" tap
  paste: "",
  rest: null,         // {end, total} rest timer
  picking: true,
  currentUnlocked: false,
  unlockId: null,
  adding: false,
  setPage: null,
  picker: {},
  secForm: {}
};
ui.rest = null;

/* ---------------- workout maths (ported from the Page) ---------------- */
function fieldsFor(type) { return type === "cardio" ? [["km", "km"], ["min", "min"]] : type === "duration" ? [["w", "+kg"], ["sec", "sec"]] : [["w", "kg"], ["r", "reps"]]; }
function getF(s, k) { if (!s) return null; if (k === "min") return s.sec == null ? null : r2(s.sec / 60); return s[k] == null ? null : s[k]; }
function setF(s, k, v) {
  if (k === "min") s.sec = v == null ? null : Math.round(v * 60);
  else if (k === "r" || k === "sec") s[k] = v == null ? null : Math.round(v);
  else s[k] = v;
}
const hasData = (s, type) => (type === "cardio" ? s.km != null || s.sec != null : type === "duration" ? s.sec != null : s.r != null);
function setTxt(s, type) {
  if (!s) return "";
  if (type === "cardio") { const a = []; if (s.km != null) a.push(fN(s.km) + " km"); if (s.sec != null) a.push(clock(s.sec)); return a.join(" · "); }
  if (type === "duration") return (s.w ? "+" + fN(s.w) + " kg · " : "") + (s.sec != null ? s.sec + "s" : "");
  return (s.w != null ? fN(s.w) + " kg" : "BW") + " × " + (s.r != null ? s.r : "?") + (s.rpe != null ? " @" + fN(s.rpe) : "");
}
/* Set labels: warm-ups "W", drop "D", failure "F", working sets numbered 1,2,3... */
function setLabels(sets) { let n = 0; return sets.map((s) => (s.type === "W" ? "W" : (n++, s.type === "D" ? "D" : s.type === "F" ? "F" : String(n)))); }
const newSet = () => ({ id: uid(), type: "N", w: null, r: null, km: null, sec: null, rpe: null, done: false });
const NEXT_TYPE = { N: "W", W: "D", D: "F", F: "N" };
function sessStats(sets, type) {
  const o = { maxW: 0, e1: 0, setVol: 0, vol: 0, reps: 0, km: 0, sec: 0, best: null };
  sets.filter((s) => s.type !== "W").forEach((s) => {
    const w = s.w || 0, r = s.r || 0;
    if (type === "weight") { if (w > o.maxW) o.maxW = w; const e = e1rm(w, r); if (e > o.e1) { o.e1 = e; o.best = s; } if (w * r > o.setVol) o.setVol = w * r; o.vol += w * r; if (r > o.reps) o.reps = r; }
    else { if ((s.km || 0) > o.km) o.km = s.km || 0; if ((s.sec || 0) > o.sec) o.sec = s.sec || 0; if (w > o.maxW) o.maxW = w; o.vol += type === "cardio" ? s.km || 0 : s.sec || 0; }
  });
  return o;
}
const exOf = (id) => db.exercises.find((e) => e.id === id) || { id, name: "(deleted exercise)", part: "Other", type: "weight", custom: false };
const sortedW = () => db.workouts.slice().sort((a, b) => b.start - a.start);
/* Sets from the most recent finished workout that had this exercise. */
function lastSession(id) {
  for (const w of sortedW()) { const sets = []; w.exercises.forEach((we) => { if (we.exId === id) sets.push(...we.sets); }); if (sets.length) return sets; }
  return null;
}
/* Every session for an exercise, oldest first. */
function exSessions(id) {
  const out = [];
  sortedW().reverse().forEach((w) => { const sets = []; w.exercises.forEach((we) => { if (we.exId === id) sets.push(...we.sets); }); if (sets.length) out.push({ w, sets }); });
  return out;
}
const wVolume = (w) => { let v = 0; w.exercises.forEach((we) => { if (exOf(we.exId).type === "weight") we.sets.forEach((s) => { if (s.type !== "W") v += (s.w || 0) * (s.r || 0); }); }); return v; };
const workSets = (w) => w.exercises.reduce((n, we) => n + we.sets.filter((s) => s.type !== "W").length, 0);
/* Best all-time est. 1RM for an exercise (finished workouts only). */
function bestE1(id) { let b = 0; db.workouts.forEach((w) => w.exercises.forEach((we) => { if (we.exId === id) we.sets.forEach((s) => { if (s.type !== "W") b = Math.max(b, e1rm(s.w || 0, s.r || 0)); }); })); return b; }
/* Weekly streak: consecutive weeks (Mon-Sun) with at least one workout, counting back from this week. */
function weekStreak() {
  const wk = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const set = new Set(db.workouts.map((w) => wk(w.start)));
  let cur = wk(Date.now()), n = 0;
  if (!set.has(cur)) cur = wk(cur - 3 * 864e5); // this week not trained yet: count from last week
  while (set.has(cur)) { n++; cur = wk(cur - 3 * 864e5); }
  return n;
}

/* ---------------- toast, sound, vibration, wake lock ---------------- */
let toastT = null;
function toast(m) { const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 2600); }
let AC = null;
/* iOS only plays sound after a tap has "unlocked" audio, so we do that on first touch. */
function unlockAudio() { try { if (!AC && window.AudioContext) AC = new AudioContext(); if (AC && AC.state === "suspended") AC.resume(); } catch (e) { /* no audio */ } }
function alarm() {
  try {
    if (db.settings.sound && AC) {
      const t0 = AC.currentTime;
      [0, 0.25, 0.5].forEach((d, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = i === 2 ? 1320 : 880; g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.5, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2); o.connect(g); g.connect(AC.destination); o.start(t0 + d); o.stop(t0 + d + 0.22); });
    }
    if (db.settings.vibrate && navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 500]);
  } catch (e) { /* ignore */ }
}
let wakeLock = null;
/* Keep the screen on during a workout (where the browser supports it). */
async function syncWakeLock() {
  try {
    const want = db.active && db.settings.awake && document.visibilityState === "visible";
    if (want && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => (wakeLock = null)); }
    if (!want && wakeLock) { wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}

/* ---------------- rest timer ---------------- */
function startRest(sec) { ui.rest = { end: Date.now() + sec * 1000, total: sec }; localStorage.setItem(restKey(), JSON.stringify(ui.rest)); paintTimers(); }
function stopRest() { ui.rest = null; localStorage.removeItem(restKey()); paintTimers(); }
/* Called twice a second: updates only the clocks, not the whole page.
   During a workout the rest bar is always on screen: counting down, or
   showing the next rest with a Start button. */
function paintTimers() {
  const bar = $("#restBar"), skip = $("#restBar .rb-skip");
  if (ui.rest && ui.rest.end - Date.now() <= 0) { stopRest(); alarm(); toast("Rest over: next set!"); return; }
  if (ui.sec !== "workout" || !db.settings.setupDone) { bar.hidden = true; document.body.classList.remove("resting"); }
  else if (ui.rest) {
    const left = (ui.rest.end - Date.now()) / 1000;
    if (left <= 0) { stopRest(); alarm(); toast("Rest over: next set!"); return; }
    bar.hidden = false; bar.classList.remove("idle"); document.body.classList.add("resting");
    $("#restClock").textContent = clock(Math.ceil(left));
    $("#restFill").style.width = Math.min(100, 100 - (left / ui.rest.total) * 100) + "%";
    skip.textContent = "Skip";
  } else if (db.active) {
    bar.hidden = false; bar.classList.add("idle"); document.body.classList.add("resting");
    $("#restClock").innerHTML = '<span class="rb-lab">Rest</span>' + clock(ui.nextRest || db.settings.rest);
    $("#restFill").style.width = "0%"; skip.textContent = "Start";
  } else { bar.hidden = true; document.body.classList.remove("resting"); }
  $("#topRight").textContent = db.active ? clock((Date.now() - db.active.start) / 1000) : "";
}

/* ---------------- workout actions ---------------- */
function startWorkout(src, tplId) {
  const h = new Date().getHours();
  const w = { id: uid(), name: src ? src.name : h < 12 ? "Morning Workout" : h < 17 ? "Afternoon Workout" : "Evening Workout",
    start: Date.now(), end: 0, notes: "", templateId: tplId || null,
    exercises: src ? src.exercises.map((we) => ({ exId: we.exId, ss: we.ss || null, rest: we.rest || null, notes: we.notes || null, lo: we.lo || null, hi: we.hi || null, kind: we.kind || null,
      // planned/previous values become placeholders ("ph"); the boxes start empty
      sets: we.sets.map((s) => ({ ...newSet(), type: s.type || "N", ph: { w: s.w, r: s.r, km: s.km, sec: s.sec } })) })) : [] };
  update((d) => { d.active = w; });
  stopRest(); ui.summary = null; ui.sec = "workout"; ui.tab = "workout"; closeSheet();
  if (!src) { ui.pick = { q: "", part: "All", sel: [], target: "active", mk: null }; ui.sheet = "picker"; }
  syncWakeLock(); render();
}
function finishWorkout() {
  const a = db.active; if (!a) return;
  const exs = a.exercises.map((we) => ({ ...we, sets: we.sets.filter((s) => s.done).map((s) => { const o = { ...s }; delete o.ph; return o; }) })).filter((we) => we.sets.length);
  if (!exs.length) { toast("Tick at least one set first, or cancel the workout."); return; }
  hrToActive();
  const w = { id: a.id, name: a.name || "Workout", start: a.start, end: Date.now(), notes: a.notes || "", templateId: a.templateId, exercises: exs };
  ["hrAvg", "hrMax", "z2min", "readiness", "readyNote", "deload"].forEach((k) => { if (a[k] != null && a[k] !== "") w[k] = a[k]; });
  // personal records: compare this session with every earlier one
  const pbs = [];
  Array.from(new Set(exs.map((we) => we.exId))).forEach((id) => {
    const ex = exOf(id), prev = exSessions(id); if (!prev.length) return;
    const b = prev.map((p) => sessStats(p.sets, ex.type));
    const mx = (k) => Math.max(...b.map((x) => x[k]));
    const st = sessStats(exs.filter((we) => we.exId === id).flatMap((we) => we.sets), ex.type);
    if (ex.type === "weight") {
      if (st.maxW > mx("maxW")) pbs.push(ex.name + ": heaviest " + fN(st.maxW) + " kg");
      if (st.e1 > mx("e1") + 0.01) pbs.push(ex.name + ": est. 1RM " + fN(Math.round(st.e1 * 10) / 10) + " kg");
      if (st.vol > mx("vol")) pbs.push(ex.name + ": volume " + fK(st.vol) + " kg");
    } else { if (st.km > mx("km")) pbs.push(ex.name + ": distance " + fN(st.km) + " km"); if (st.sec > mx("sec")) pbs.push(ex.name + ": time " + clock(st.sec)); }
  });
  w.pbs = pbs;
  update((d) => { d.workouts.push(w); d.active = null; });
  stopRest(); ui.summary = w; ui.openW = w.id; ui.sec = "workout"; ui.tab = "history"; ui.histSeg = "workouts";
  syncWakeLock(); render(); window.scrollTo(0, 0);
}
const tplFrom = (w) => ({ id: uid(), name: w.name, folder: null, notes: null, exercises: w.exercises.map((we) => ({ exId: we.exId, ss: we.ss || null, rest: we.rest || null, notes: we.notes || null, lo: we.lo || null, hi: we.hi || null, kind: we.kind || null, sets: we.sets.map((s) => ({ id: uid(), type: s.type || "N", w: s.w, r: s.r, km: s.km, sec: s.sec, rpe: null })) })) });
const editActive = (fn) => update((d) => { if (d.active) fn(d.active); });
/* Previous set to show for set j: same position among warm-ups or working sets last time. */
function prevFor(we, j) {
  const prev = lastSession(we.exId); if (!prev) return null;
  const isW = we.sets[j].type === "W";
  const idx = we.sets.slice(0, j).filter((x) => (x.type === "W") === isW).length;
  return prev.filter((x) => (x.type === "W") === isW)[idx] || null;
}
/* Placeholder values: last time first, otherwise the routine's planned values. */
const phFor = (we, j) => prevFor(we, j) || we.sets[j].ph || null;
/* Tick a set: fills blanks from previous/planned values, then starts the rest timer
   (in a superset, only after the last exercise of the group). */
function tick(ei, si) {
  const a = db.active; if (!a) return;
  const we = a.exercises[ei], s = we.sets[si], ex = exOf(we.exId);
  if (s.done) { editActive((x) => { x.exercises[ei].sets[si].done = false; }); render(); return; }
  const ph = phFor(we, si), c = clone(s);
  if (ph) fieldsFor(ex.type).forEach(([k]) => { if (getF(c, k) == null && getF(ph, k) != null) setF(c, k, getF(ph, k)); });
  if (!hasData(c, ex.type)) { toast(ex.type === "weight" ? "Enter reps first" : "Enter a value first"); return; }
  c.done = true;
  editActive((x) => { x.exercises[ei].sets[si] = c; });
  const grp = we.ss ? a.exercises.map((x, k) => ({ x, k })).filter((o) => o.x.ss === we.ss) : [];
  ui.nextRest = we.rest || db.settings.rest;
  // cardio only rests when its routine says so (e.g. SkiErg easy minutes)
  if ((grp.length < 2 || grp[grp.length - 1].k === ei) && (ex.type !== "cardio" || we.rest)) startRest(ui.nextRest);
  if (db.settings.vibrate && navigator.vibrate) navigator.vibrate(30);
  render();
}

/* ---------------- routines ---------------- */
function openBuilder(src) {
  ui.rb = src ? { id: src.id, name: src.name, folder: src.folder || "", notes: src.notes || "", exercises: clone(src.exercises) } : { id: null, name: "", folder: "", notes: "", exercises: [] };
  ui.sheet = "builder"; render(); $("#sheetInner").scrollTop = 0;
}
function saveRb() {
  const r = ui.rb; if (!r) return;
  const name = r.name.trim(); if (!name) { toast("Give the routine a name"); return; }
  if (!r.exercises.length) { toast("Add at least one exercise"); return; }
  const cnt = {}; r.exercises.forEach((we) => { if (we.ss) cnt[we.ss] = (cnt[we.ss] || 0) + 1; });
  const tp = { id: r.id || uid(), name, folder: r.folder.trim() || null, notes: r.notes.trim() || null,
    exercises: r.exercises.map((we) => ({ exId: we.exId, ss: we.ss && cnt[we.ss] > 1 ? we.ss : null, rest: we.rest || null, notes: (we.notes || "").trim() || null, lo: we.lo || null, hi: we.hi || null, kind: we.kind || null, sets: we.sets.map((s) => ({ id: s.id, type: s.type || "N", w: s.w, r: s.r, km: s.km, sec: s.sec, rpe: null })) })) };
  update((d) => { const i = d.templates.findIndex((x) => x.id === tp.id); if (i >= 0) d.templates[i] = tp; else d.templates.push(tp); });
  ui.rb = null; toast('Saved "' + name + '"'); closeSheet(); render();
}
/* Routines grouped by folder, in the order they were made (so the plan reads Mon → Sun). */
function folderGroups() {
  const m = new Map();
  db.templates.forEach((tp) => { const f = tp.folder || ""; if (!m.has(f)) m.set(f, []); m.get(f).push(tp); });
  return Array.from(m.entries()).sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : 0));
}
function tgtTxt(s, type) {
  if (type === "cardio") { const a = []; if (s.km != null) a.push(fN(s.km) + " km"); if (s.sec != null) a.push(fN(r2(s.sec / 60)) + " min"); return a.join(" · "); }
  if (type === "duration") return (s.sec != null ? s.sec + "s" : "") + (s.w ? " +" + fN(s.w) + " kg" : "");
  return (s.w != null ? fN(s.w) + " kg" : "") + (s.r != null ? (s.w != null ? " × " : "") + s.r + " reps" : "");
}
function closeSheet() { ui.sheet = null; ui.pick = null; ui.exId = null; $("#sheet").hidden = true; }

/* ---------------- import / export ---------------- */
const buildJSON = () => JSON.stringify({ ...db, exportedAt: new Date().toISOString(), note: "MOT Arete backup (jkm-gymlog format). start/end are epoch milliseconds. Weights kg, distance km, durations seconds. Set type N normal, W warm-up, D drop, F failure. e1RM uses Epley." }, null, 1);
function csvCell(v) { const s = v == null ? "" : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
/* Strong-style CSV of every set */
function buildCSV() {
  const rows = [["Date", "Workout Name", "Duration", "Exercise Name", "Set Order", "Weight", "Reps", "RPE", "Notes", "Distance", "Seconds", "Workout Notes", "Set Type"]];
  sortedW().reverse().forEach((w) => {
    const d = fmtD(w.start) + " " + fmtT(w.start), dur = fmtDur((w.end || w.start) - w.start);
    w.exercises.forEach((we) => { const ex = exOf(we.exId), L = setLabels(we.sets); we.sets.forEach((s, j) => rows.push([d, w.name, dur, ex.name, L[j] === "D" || L[j] === "F" ? String(we.sets.slice(0, j + 1).filter((x) => x.type !== "W").length) : L[j], fN(s.w), s.r, fN(s.rpe), we.notes || "", fN(s.km), s.sec, w.notes || "", s.type === "W" ? "Warm-up" : s.type === "D" ? "Drop" : s.type === "F" ? "Failure" : "Normal"])); });
  });
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
function buildBodyCSV() {
  const rows = [["Date", ...BM.map((b) => b[1] + " (" + b[2] + ")"), "Notes"]];
  db.body.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((e) => rows.push([fmtD(dayT(e.date)), ...BM.map((b) => fN(e[b[0]])), e.notes || ""]));
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
/* Share sheet on iPhone (Save to Files, AirDrop, Mail...), else a normal download. */
async function shareFile(name, text, mime) {
  try {
    const file = new File([text], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1500); } catch (e) { toast("Download blocked: use Copy instead"); }
}
async function copyText(text) { try { await navigator.clipboard.writeText(text); toast("Copied to clipboard"); } catch (e) { toast("Copy blocked: use Export file instead"); } }
/* Accepts a MOT Arete / MOT Gym / Gym Log Page export (format "jkm-gymlog"). */
function keepProfileIdentity() {
  const p = (db && db.profile) || {};
  return { name: p.name || "", dob: p.dob || "", pin: p.pin || null, firstName: p.firstName || "", lastName: p.lastName || "", phone: p.phone || "", email: p.email || "" };
}
function applyProfileIdentity(keep) {
  if (!keep || !(keep.name || keep.dob || keep.pin)) return;
  db.profile = Object.assign(defaultProfile(), db.profile || {}, keep);
  if (keep.name) db.settings.displayName = keep.name;
}
function restore(text, mode) {
  let j;
  try { j = JSON.parse(text); } catch (e) { toast("That isn't valid JSON"); return false; }
  if (!j || !Array.isArray(j.workouts)) { toast("Not a MOT Arete / MOT Gym backup"); return false; }
  const keep = keepProfileIdentity();
  if (mode === "replace") { db = migrate(j); db.settings.setupDone = true; applyProfileIdentity(keep); save(); }
  else update((d) => {
    const mergeIn = (a, b) => { const m = new Map(a.map((x) => [x.id, x])); (b || []).forEach((x) => m.set(x.id, x)); return Array.from(m.values()); };
    d.exercises = mergeIn(d.exercises, j.exercises); d.workouts = mergeIn(d.workouts, j.workouts); d.templates = mergeIn(d.templates, j.templates); d.body = mergeIn(d.body, j.body); d.bp = mergeIn(d.bp || [], j.bp); d.kit = mergeIn(d.kit || [], j.kit);
    if (j.settings) Object.assign(d.settings, j.settings);
    d.settings.setupDone = true;
    if (j.units) d.units = Object.assign(d.units || {}, j.units);
    if (!d.active && j.active) d.active = j.active;
    applyProfileIdentity(keep);
  });
  ui.paste = "";
  toast((mode === "replace" ? "Restored: " : "Merged: ") + db.workouts.length + " workouts, " + db.templates.length + " routines" + ((db.bp || []).length ? ", " + db.bp.length + " BP readings" : ""));
  render(); return true;
}

/* ---------------- SVG line chart ----------------
   series: [{pts:[{t,v}], color, label, thin}]; opts.ref = horizontal dashed lines.
   Shows 4 grid lines, start/middle/end dates, the latest value, and (one series) the best point. */
function chart(series, unit, opts) {
  opts = opts || {};
  series = series.filter((s) => s.pts.length);
  const all = series.flatMap((s) => s.pts);
  if (!all.length) return '<div class="muted" style="padding:16px 0">Nothing logged yet.</div>';
  if (all.length < 2) return '<div class="muted" style="padding:16px 0">One entry so far: ' + fN(all[0].v) + " " + unit + ". Log another to see a trend.</div>";
  const W = 340, H = 190, L = 34, R = 40, T = 12, B = 24;
  const vs = all.map((p) => p.v).concat(opts.ref || []);
  let lo = Math.min(...vs), hi = Math.max(...vs); const padV = (hi - lo) * 0.08 || 1; lo -= padV; hi += padV;
  const ts = all.map((p) => p.t), t0 = Math.min(...ts), t1 = Math.max(...ts) === t0 ? t0 + 1 : Math.max(...ts);
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let g = "";
  for (let i = 0; i <= 3; i++) { const v = lo + ((hi - lo) * i) / 3; g += '<line x1="' + L + '" y1="' + y(v).toFixed(1) + '" x2="' + (W - R) + '" y2="' + y(v).toFixed(1) + '" stroke="#262b33"/><text x="2" y="' + (y(v) + 3).toFixed(1) + '">' + Math.round(v) + "</text>"; }
  (opts.ref || []).forEach((v) => { g += '<line x1="' + L + '" y1="' + y(v).toFixed(1) + '" x2="' + (W - R) + '" y2="' + y(v).toFixed(1) + '" stroke="#fbbf24" stroke-dasharray="4 4" stroke-width="1"/>'; });
  [t0, (t0 + t1) / 2, t1].forEach((t, i) => { g += '<text x="' + x(t).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + ["start", "middle", "end"][i] + '">' + fmtD(t) + "</text>"; });
  series.forEach((s) => {
    const pts = s.pts.slice().sort((a, b) => a.t - b.t);
    g += '<polyline points="' + pts.map((p) => x(p.t).toFixed(1) + "," + y(p.v).toFixed(1)).join(" ") + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.thin ? 1.5 : 2.5) + '" stroke-linejoin="round" stroke-linecap="round"/>';
    if (pts.length <= 60 && !s.thin) g += pts.map((p) => '<circle cx="' + x(p.t).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="2.6" fill="' + s.color + '"/>').join("");
    const last = pts[pts.length - 1];
    g += '<text x="' + (W - R + 4) + '" y="' + (y(last.v) + 3).toFixed(1) + '" style="fill:' + s.color + ';font-weight:800;font-size:11px">' + fN(last.v) + "</text>";
  });
  if (series.length === 1) { const best = series[0].pts.reduce((b, p) => (p.v > b.v ? p : b)); g += '<circle cx="' + x(best.t).toFixed(1) + '" cy="' + y(best.v).toFixed(1) + '" r="6" fill="none" stroke="#a8793a" stroke-width="2"/>'; }
  return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '">' + g + "</svg>";
}

/* =====================================================================
   STARTER TEMPLATES — optional Strength week + MOT Full Body routines.
   Fixed ids, so loading again updates them instead of making duplicates.
   Set spec: "W" = warm-up, "N" = working set. lo/hi = target rep range
   used by the next-session suggestion. kind: "yates" | "posture" | "cardio".
   These are generic exercise templates, not anyone's personal log.
   ===================================================================== */
const PROG_EX = [ // extra exercises the starter templates use that aren't in the base library
  ["Cross-Trainer (Zone 2)", "Cardio", "cardio"], ["SkiErg", "Cardio", "cardio"],
  ["Chin Tuck (Wall)", "Other", "weight"], ["Neck Isometrics (4 ways)", "Other", "duration"], ["Wall Slide", "Shoulders", "weight"],
  ["Band Pull-Apart", "Shoulders", "weight"], ["Thoracic Extension (Bench)", "Back", "weight"], ["Y-T-W Raise (Dumbbell)", "Shoulders", "weight"],
  ["Smith Low-Incline Press", "Chest", "weight"], ["Cable Fly", "Chest", "weight"], ["Goblet Squat (Kettlebell)", "Legs", "weight"], ["Landmine Squat", "Legs", "weight"],
  ["Half Hex-Bar Deadlift", "Legs", "weight"], ["Slider Leg Curl", "Legs", "weight"], ["Farmer's Carry (Dumbbell)", "Other", "duration"],
  ["Chest-Supported Row (Dumbbell)", "Back", "weight"], ["Neutral-Grip Lat Pulldown (Cable)", "Back", "weight"], ["Single-Arm Lateral Raise (Cable)", "Shoulders", "weight"],
  ["Rear-Delt Raise (Incline, Dumbbell)", "Shoulders", "weight"], ["Rope Hammer Curl (Cable)", "Arms", "weight"],
  ["Wide-Grip Lat Pulldown (Cable)", "Back", "weight"], ["Trap-Bar Deadlift", "Legs", "weight"], ["Kneeling Landmine Press", "Shoulders", "weight"],
  ["Smith Flat Bench Press", "Chest", "weight"], ["TRX Inverted Row", "Back", "weight"], ["Smith Shoulder Press", "Shoulders", "weight"],
  ["Rope Biceps Curl (Cable)", "Arms", "weight"], ["Landmine Thruster", "Legs", "weight"], ["Trap-Bar Pendlay Row", "Back", "weight"],
  ["Landmine RDL", "Legs", "weight"], ["Smith Incline Press", "Chest", "weight"]
];
const pid = (name) => "p-" + slug(name);         // id for a programme exercise
const lib = (name) => "x-" + slug(name);         // id for a base-library exercise
const CUE_NECK = "Neutral head and neck. ";
/* Builds one routine exercise. sets: e.g. "WWN" = 2 warm-ups + 1 working set. */
function px(exId, sets, o) {
  o = o || {};
  return { exId, ss: o.ss || null, rest: o.rest || null, notes: o.cue || null, lo: o.lo || null, hi: o.hi || null, kind: o.kind || "yates",
    sets: sets.split("").map((c) => ({ id: uid(), type: c, w: null, r: c === "W" ? null : o.r !== undefined ? o.r : o.lo || null, km: null, sec: o.sec != null ? o.sec : null, rpe: null })) };
}
const z2Lo = () => (db && db.settings && num(db.settings.z2lo)) || 115;
const z2Hi = () => (db && db.settings && num(db.settings.z2hi)) || 128;
const z2Cue = () => "Zone 2: " + z2Lo() + "–" + z2Hi() + " bpm. Talk test: full sentences.";
const Z2 = (min) => px(pid("Cross-Trainer (Zone 2)"), "N", { kind: "cardio", sec: min * 60, r: null, cue: z2Cue() });
const PRIMER = () => [
  px(pid("Chin Tuck (Wall)"), "N", { kind: "posture", r: 10, rest: 45, cue: "3 s hold. Head glides back, eyes level, no nodding." }),
  px(pid("Neck Isometrics (4 ways)"), "N", { kind: "posture", sec: 5, r: null, rest: 45, cue: "Front, back, L, R. Light effort." }),
  px(pid("Wall Slide"), "N", { kind: "posture", r: 10, rest: 45, cue: "Back, head and arms on the wall. Pain-free range only." }),
  px(pid("Band Pull-Apart"), "N", { kind: "posture", r: 15, rest: 45, cue: "Light band. Straight arms, squeeze blades, shoulders down." }),
  px(pid("Thoracic Extension (Bench)"), "N", { kind: "posture", r: 5, rest: 45, cue: "3 positions × 5 breaths over the bench end, hands support the head." })
];
function programmeRoutines() {
  const F = "Strength week", M = "MOT programme";
  const yR = (lo, hi, rest, cue) => ({ lo, hi, rest, cue, kind: "yates" });
  return [
    { id: "prog-push", name: "Mon · Push", folder: F, notes: "Z2 25 min, posture primer, then Yates sets: 1 all-out working set, tempo 2-1-3/4. Presses stop 1–2 reps short.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Smith Low-Incline Press"), "WWN", yR(6, 10, 180, CUE_NECK + "15–30° bench, blades pinned, head on the bench. Stop 1–2 short.")),
        px(pid("Cable Fly"), "WN", yR(8, 12, 120, "High-to-low or mid. To failure.")),
        px(lib("Triceps Rope Pushdown (Cable)"), "WN", yR(8, 12, 120, "To failure.")),
        px(lib("Face Pull (Cable)"), "NN", { lo: 15, hi: 20, rest: 60, kind: "posture", cue: "70 cm rope. Pull to the eyes, rotate out, elbows high. 2–3 short." })] },
    { id: "prog-legs", name: "Tue · Legs", folder: F, notes: "Z2 25 min, primer, then legs.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Goblet Squat (Kettlebell)"), "WWN", yR(8, 12, 180, "Kettlebell or landmine squat. Stop 1–2 short.")),
        px(pid("Half Hex-Bar Deadlift"), "WWN", yR(6, 8, 180, CUE_NECK + "Hips back, no shrug at the top. Stop 1–2 short.")),
        px(lib("Hip Thrust (Barbell)"), "WN", yR(8, 12, 120, "Bench under the shoulder blades, chin tucked. To failure.")),
        px(pid("Slider Leg Curl"), "N", yR(8, 15, 120, "To failure."))] },
    { id: "prog-z2stab", name: "Wed · Zone 2 + stability", folder: F, notes: "Long easy Zone 2, then the posture block.",
      exercises: [Z2(50), ...PRIMER(),
        px(pid("Y-T-W Raise (Dumbbell)"), "N", { kind: "posture", r: 8, rest: 60, cue: "2–3 kg, chest on incline bench. 8 each letter. Feel it mid-back, not neck." }),
        px(pid("Farmer's Carry (Dumbbell)"), "NN", { kind: "posture", sec: 35, r: null, rest: 90, cue: "30–40 s. Shoulders down and back." })] },
    { id: "prog-pull", name: "Thu · Pull", folder: F, notes: "Z2 25 min, primer, then pull. Keep the neck neutral.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Chest-Supported Row (Dumbbell)"), "WWN", yR(8, 10, 180, "FID bench 30–45°. Chest stays on the pad; neck doesn't poke forward. To failure.")),
        px(pid("Neutral-Grip Lat Pulldown (Cable)"), "WN", yR(8, 10, 150, "V handle to the upper chest. Front only, never behind the neck.")),
        px(lib("Face Pull (Cable)"), "NN", { lo: 15, hi: 20, rest: 60, kind: "posture", cue: "Pull to the eyes, rotate out. 2–3 short." }),
        px(lib("Dead Hang"), "NN", { kind: "posture", sec: 25, r: null, rest: 60, cue: "20–30 s, active shoulders. Skip if neck or arm symptoms." })] },
    { id: "prog-ski", name: "Fri · SkiErg 4×4", folder: F, notes: "10 min Z2 warm-up, 4 × 4 min hard / 4 min easy, 5 min cool-down. The 4×4 can also be done on the cross-trainer.",
      exercises: [Z2(10), px(pid("SkiErg"), "NNNN", { kind: "cardio", sec: 240, r: null, rest: 240, cue: "4 min hard, then 4 min easy (rest timer). Hinge from hips, eyes forward, neck neutral." }),
        px(pid("Cross-Trainer (Zone 2)"), "N", { kind: "cardio", sec: 300, r: null, cue: "5 min cool-down." })] },
    { id: "prog-sharms", name: "Sat · Shoulders + Arms", folder: F, notes: "Z2 25 min, primer, then shoulders and arms.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Single-Arm Lateral Raise (Cable)"), "WN", yR(10, 15, 90, "To failure.")),
        px(pid("Rear-Delt Raise (Incline, Dumbbell)"), "WN", yR(12, 15, 120, "Chest on incline bench. Lead with elbows, no shrug.")),
        px(lib("EZ Bar Curl"), "WN", yR(6, 10, 120, "Strict, no swing. In a deficit, cap the load.")),
        px(pid("Rope Hammer Curl (Cable)"), "N", yR(10, 12, 90, "To failure."))] },
    { id: "prog-z2long", name: "Sun · Long Zone 2", folder: F, notes: "Cross-trainer 45–60 min. Rest from weights. Add the posture block if you like.",
      exercises: [Z2(50)] },
    { id: "prog-primer", name: "Posture primer (6 min)", folder: F, notes: "Straight after Zone 2 on lifting days.", exercises: PRIMER() },
    // MOT programme: kept for reference; pairs are supersets; 3 sets each; reps/loads were never set
    { id: "prog-mot1", name: "MOT Full Body 1", folder: M, notes: "Coach-plan full-body session. Pairs are supersets.",
      exercises: (() => { const a = uid(), b = uid(); return [
        px(pid("Wide-Grip Lat Pulldown (Cable)"), "NNN", { ss: a, lo: 8, hi: 12, rest: 90, cue: "Chest tall, elbows lead." }), px(lib("Push Up"), "NNN", { ss: a, r: null, rest: 90, cue: "As many as possible." }),
        px(pid("Trap-Bar Deadlift"), "NNN", { ss: b, lo: 6, hi: 10, rest: 120, cue: CUE_NECK }), px(pid("Kneeling Landmine Press"), "NNN", { ss: b, lo: 8, hi: 12, rest: 120, cue: "Light, pain-free range." })]; })() },
    { id: "prog-mot2", name: "MOT Full Body 2", folder: M, notes: "Coach-plan full-body session. Pairs are supersets.",
      exercises: (() => { const a = uid(), b = uid(), c = uid(); return [
        px(pid("Landmine Squat"), "NNN", { ss: a, lo: 8, hi: 12, rest: 120 }), px(pid("Smith Flat Bench Press"), "NNN", { ss: a, lo: 6, hi: 10, rest: 120, cue: "Control the lowering." }),
        px(pid("TRX Inverted Row"), "NNN", { ss: b, lo: 8, hi: 12, rest: 90 }), px(pid("Smith Shoulder Press"), "NNN", { ss: b, lo: 8, hi: 12, rest: 90, cue: "Control the path; stop if it doesn't feel right." }),
        px(lib("Overhead Triceps Extension (Cable)"), "NNN", { ss: c, lo: 10, hi: 15, rest: 60, cue: "Rope." }), px(pid("Rope Biceps Curl (Cable)"), "NNN", { ss: c, lo: 10, hi: 15, rest: 60 })]; })() },
    { id: "prog-mot3", name: "MOT Full Body 3", folder: M, notes: "Coach-plan full-body session. Pairs are supersets. A chest-supported row can replace the Pendlay row.",
      exercises: (() => { const a = uid(), b = uid(), c = uid(); return [
        px(pid("Landmine Thruster"), "NNN", { ss: a, lo: 8, hi: 12, rest: 120 }), px(pid("Trap-Bar Pendlay Row"), "NNN", { ss: a, lo: 8, hi: 12, rest: 120, cue: "Or swap for a chest-supported row." }),
        px(pid("Landmine RDL"), "NNN", { ss: b, lo: 8, hi: 12, rest: 120, cue: CUE_NECK }), px(pid("Smith Incline Press"), "NNN", { ss: b, lo: 6, hi: 10, rest: 120 }),
        px(lib("Close Grip Lat Pulldown (Cable)"), "NNN", { ss: c, lo: 8, hi: 12, rest: 90 }), px(lib("Push Up"), "NNN", { ss: c, r: null, rest: 90, cue: "As many as possible." })]; })() }
  ];
}
/* Adds the programme exercises and routines (replacing earlier copies of the same ids). */
function ensureProgExercises() {
  update((d) => {
    const have = new Set(d.exercises.map((e) => e.id));
    PROG_EX.forEach(([name, part, type]) => { if (!have.has(pid(name))) d.exercises.push({ id: pid(name), name, part, type, custom: true }); });
  });
}
function loadProgramme() {
  ensureProgExercises();
  update((d) => {
    programmeRoutines().forEach((tp) => { const i = d.templates.findIndex((x) => x.id === tp.id); if (i >= 0) d.templates[i] = tp; else d.templates.push(tp); });
    d.settings.progLoaded = true;
  });
}

/* =====================================================================
   NEXT-SESSION SUGGESTION — double progression (Step 3)
   Hit the top of the rep range on the last working set → add the smallest
   jump (2.5 kg bars/machines/cables, 2 kg dumbbells/kettlebells) and aim
   for the bottom of the range. Inside the range → same weight, +1 rep.
   Missed the bottom by 3+ reps → drop about 5%. Otherwise hold.
   ===================================================================== */
const incFor = (name) => (/dumbbell|kettlebell/i.test(name) ? 2 : 2.5);
const roundTo = (v, step) => Math.round(v / step) * step;
function suggestion(we) {
  const ex = exOf(we.exId); if (ex.type !== "weight") return null;
  const prev = lastSession(we.exId); if (!prev) return null;
  const work = prev.filter((s) => s.type !== "W" && s.w && s.r); if (!work.length) return null;
  const top = work.reduce((b, s) => (e1rm(s.w, s.r) > e1rm(b.w, b.r) ? s : b), work[0]);
  const lo = we.lo || 8, hi = we.hi || 12, inc = incFor(ex.name);
  if (top.r >= hi) return { w: r2(top.w + inc), r: lo, why: "hit " + top.r + " (top of " + lo + "–" + hi + ") at " + fN(top.w) + " kg → add " + inc + " kg" };
  if (top.r < lo - 2) return { w: r2(Math.max(0, roundTo(top.w * 0.95, inc))), r: lo, why: "only " + top.r + " reps (aim " + lo + "–" + hi + ") → drop ~5%" };
  if (top.r < lo) return { w: top.w, r: lo, why: top.r + " reps, under " + lo + " → hold the weight" };
  return { w: top.w, r: top.r + 1, why: top.r + " reps in " + lo + "–" + hi + " → same weight, one more rep" };
}

/* =====================================================================
   PLATES & WARM-UPS (Step 4) — kg, UK plates, per side
   ===================================================================== */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
function plateSplit(total, bar) {
  let side = (total - bar) / 2; if (side < 0) return null;
  const out = []; PLATES.forEach((p) => { while (side >= p - 1e-9) { out.push(p); side = r2(side - p); } });
  return { plates: out, left: r2(side * 2) };
}
/* Yates warm-up: ~50% then ~75% of the working weight, then the working set. */
function warmups(work, inc) { return [{ pct: 50, w: roundTo(work * 0.5, inc), r: 10 }, { pct: 75, w: roundTo(work * 0.75, inc), r: 8 }]; }

/* =====================================================================
   HEART RATE — Polar H10 over Web Bluetooth (Step 5)
   Works in Chrome/Edge on Mac, Android and Windows. iPhone Safari has no
   Web Bluetooth, so the app shows manual average-HR entry instead.
   ===================================================================== */
const hr = { dev: null, bpm: null, samples: [], z2sec: 0, lastT: 0, talkT: 0 };
const hasBT = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
async function connectHR() {
  if (!hasBT()) { toast("This browser has no Bluetooth (iPhone Safari). Enter average HR by hand."); return; }
  try {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
    const srv = await dev.gatt.connect();
    const ch = await (await srv.getPrimaryService("heart_rate")).getCharacteristic("heart_rate_measurement");
    ch.addEventListener("characteristicvaluechanged", (e) => {
      const v = e.target.value, flags = v.getUint8(0), bpm = flags & 1 ? v.getUint16(1, true) : v.getUint8(1); // HR Measurement spec
      const now = Date.now();
      if (hr.lastT && bpm >= z2Lo() && bpm <= z2Hi()) hr.z2sec += Math.min(5, (now - hr.lastT) / 1000);
      hr.lastT = now; hr.bpm = bpm; hr.samples.push(bpm);
      if (now - hr.talkT > 10 * 60000 && bpm >= z2Lo()) { hr.talkT = now; toast("Talk test: can you still speak in full sentences?"); }
      paintHR();
    });
    await ch.startNotifications();
    dev.addEventListener("gattserverdisconnected", () => { hr.dev = null; hr.bpm = null; paintHR(); toast("Heart-rate strap disconnected"); });
    hr.dev = dev; hr.talkT = Date.now(); toast("Connected: " + (dev.name || "heart-rate strap")); render();
  } catch (e) { if (e && e.name !== "NotFoundError") toast("Could not connect: " + (e.message || e)); }
}
/* Saves the strap's numbers onto the active workout. */
function hrToActive() {
  if (!db.active || !hr.samples.length) return;
  const avg = Math.round(hr.samples.reduce((a, b) => a + b, 0) / hr.samples.length);
  db.active.hrAvg = avg; db.active.hrMax = Math.max(...hr.samples); db.active.z2min = Math.round(hr.z2sec / 60); save();
}
function paintHR() {
  const el = $("#hrLive"); if (!el) return;
  const b = hr.bpm, zone = b == null ? "" : b < z2Lo() ? "below Zone 2" : b > z2Hi() ? "ABOVE Zone 2: ease off" : "in Zone 2 ✓";
  el.innerHTML = b == null ? "Waiting for heart rate…" : '<b style="font-size:34px">' + b + '</b> bpm · <span style="color:' + (b > z2Hi() ? "var(--bad)" : b >= z2Lo() ? "var(--ok)" : "var(--muted)") + '">' + zone + "</span><br><span class=muted>Zone 2 so far: " + Math.round(hr.z2sec / 60) + " min · avg " + (hr.samples.length ? Math.round(hr.samples.reduce((a, c) => a + c, 0) / hr.samples.length) : "—") + "</span>";
  const pct = b == null ? 0 : Math.max(0, Math.min(100, ((b - 90) / (160 - 90)) * 100));
  const mk = $("#hrMark"); if (mk) mk.style.left = pct + "%";
}

/* =====================================================================
   BLOOD PRESSURE
   db.bp = [{id, date "YYYY-MM-DD", time "HH:MM", sys, dia, pulse, notes, irregular}]
   CSV import accepts a simple date,time,systolic,diastolic,pulse export
   or an Omron Connect report (Date, Systolic (mmHg), Diastolic (mmHg), ...).
   ===================================================================== */
function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}
const MON3 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function toIso(s) {
  s = (s || "").trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3]);
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/)) && MON3[m[2].toLowerCase()]) return m[3] + "-" + pad(MON3[m[2].toLowerCase()]) + "-" + pad(+m[1]);
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) return (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + pad(+m[2]) + "-" + pad(+m[1]); // UK dd/mm/yyyy
  return null;
}
function importBP(text) {
  const rows = parseCSV(text); if (rows.length < 2) { toast("No rows found in that CSV"); return; }
  const H = rows[0].map((h) => h.trim().toLowerCase());
  const col = (re) => H.findIndex((h) => re.test(h));
  const cD = col(/^date/), cT = col(/^time/), cS = col(/^systolic/), cDi = col(/^diastolic/), cP = col(/^pulse/), cI = col(/irregular/), cN = col(/^notes/);
  if (cD < 0 || cS < 0 || cDi < 0) { toast("Not a blood-pressure CSV (need Date, Systolic, Diastolic columns)"); return; }
  const key = (b) => b.date + " " + b.time + " " + b.sys + "/" + b.dia;
  const seen = new Set((db.bp || []).map(key)); let added = 0, skipped = 0;
  update((d) => {
    d.bp = d.bp || [];
    rows.slice(1).forEach((r) => {
      const date = toIso(r[cD]), sys = num(r[cS] || ""), dia = num(r[cDi] || "");
      if (!date || sys == null || dia == null) { skipped++; return; }
      const b = { id: uid(), date, time: cT >= 0 ? (r[cT] || "").trim().slice(0, 5) : "", sys, dia, pulse: cP >= 0 ? num(r[cP] || "") : null,
        irregular: cI >= 0 && /yes|true|detected|1/i.test(r[cI] || ""), notes: cN >= 0 && r[cN] && r[cN].trim() !== "-" ? r[cN].trim() : "" };
      if (seen.has(key(b))) { skipped++; return; } seen.add(key(b)); d.bp.push(b); added++;
    });
  });
  toast("Blood pressure: " + added + " readings added" + (skipped ? ", " + skipped + " skipped (duplicates/blank)" : "")); render();
}

/* =====================================================================
   WEEKLY REVIEW (Step 7) and DELOAD (Step 9)
   ===================================================================== */
const monday = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
/* Zone 2 minutes for one workout: strap/manual figure if saved, else time logged on "Zone 2" cardio. */
function z2Minutes(w) {
  if (w.z2min != null) return w.z2min;
  let s = 0; w.exercises.forEach((we) => { if (/zone 2/i.test(exOf(we.exId).name)) we.sets.forEach((x) => { s += x.sec || 0; }); });
  return Math.round(s / 60);
}
function weekStats(start) {
  const end = start + 7 * 864e5, ws = db.workouts.filter((w) => w.start >= start && w.start < end);
  let yates = 0, other = 0;
  ws.forEach((w) => w.exercises.forEach((we) => { const ex = exOf(we.exId); if (ex.type !== "weight") return; const n = we.sets.filter((s) => s.type !== "W").length; if (we.kind === "posture") other += n; else yates += n; }));
  return { ws, sessions: ws.length, z2: ws.reduce((a, w) => a + z2Minutes(w), 0), yates, other, vol: ws.reduce((a, w) => a + wVolume(w), 0), pbs: ws.flatMap((w) => w.pbs || []) };
}
/* Deload: every Nth week of the block (default 6th) is a deload week. */
function deloadInfo() {
  const s = db.settings, start = s.blockStart ? monday(dayT(s.blockStart)) : null; if (!start) return null;
  const every = s.deloadEvery || 6, wk = Math.floor((monday(Date.now()) - start) / (7 * 864e5)) + 1; if (wk < 1) return null;
  const inCycle = ((wk - 1) % every) + 1;
  return { week: wk, inCycle, every, isDeload: inCycle === every, nextIn: every - inCycle };
}

/* =====================================================================
   VIEWS — each returns an HTML string
   ===================================================================== */
const armed = (key) => ui.arm === key;
const sw = (on) => '<span class="sw' + (on ? " on" : "") + '"></span>';
const sectionLabel = (t) => '<div class="muted" style="font-weight:900;margin:14px 4px 6px;text-transform:uppercase;letter-spacing:.06em">' + t + "</div>";

/* ---------- Workout tab ---------- */
function deloadBanner() {
  const dl = deloadInfo(); if (!dl) return "";
  if (dl.isDeload) return '<div class="card" style="border-color:var(--warn)"><div class="h3">🧘 Deload week (week ' + dl.week + ")</div><div>Half the sets, nothing to failure, same exercises. Every " + dl.every + "th week, per the plan.</div></div>";
  if (dl.nextIn === 1) return '<div class="card"><div class="muted">Heads-up: next week is a deload week (half the sets, no failure).</div></div>';
  return "";
}
function vWorkout() {
  const a = db.active;
  if (!a) {
    const last = sortedW()[0], wk = weekStats(monday(Date.now())), dl = deloadInfo();
    let h = deloadBanner();
    if (db.settings.displayName) h += '<div class="muted" style="margin:0 4px 8px">Hi, ' + esc(db.settings.displayName) + "</div>";
    h += '<div class="card"><div class="h3">Quick start</div>' +
      '<button class="btn pri big block" data-act="startEmpty">Start an empty workout</button>' +
      (last ? '<button class="btn block left" data-act="repeatLast">↻ Repeat last: ' + esc(last.name) + " (" + fmtD(last.start) + ")</button>" : "") + "</div>";
    h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">Start from a routine</div><button class="btn sm" data-act="newRoutine">+ New</button></div>';
    if (!db.templates.length) h += '<div class="muted" style="margin-top:8px">No routines yet.</div><button class="btn block" data-act="loadProg">Load starter templates (Push, Legs, Pull…)</button>';
    const groups = folderGroups(), showF = groups.some((g) => g[0] !== "");
    groups.forEach(([f, list]) => {
      if (showF) h += '<div class="muted" style="font-weight:800;margin:12px 2px 0">' + esc(f || "No folder") + "</div>";
      list.forEach((tp) => { h += '<button class="btn block left" data-act="startTpl" data-id="' + tp.id + '"><span class="grow">' + esc(tp.name) + '</span><span class="muted">' + tp.exercises.length + " ex</span></button>"; });
    });
    h += "</div>";
    h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">This week</div><button class="btn sm" data-act="goWeek">Full review ›</button></div><div class="grid2" style="margin-top:10px">' +
      '<div class="stat"><b>' + wk.sessions + '</b><span class="muted">Sessions</span></div>' +
      '<div class="stat"><b>' + wk.z2 + ' <small style="font-size:13px">/ ' + (db.settings.z2target || 210) + '</small></b><span class="muted">Zone 2 minutes</span></div>' +
      '<div class="stat"><b>' + wk.yates + ' <small style="font-size:13px">/ ~14</small></b><span class="muted">Working sets</span></div>' +
      '<div class="stat"><b>' + weekStreak() + '</b><span class="muted">Week streak' + (dl ? " · block wk " + dl.week : "") + "</span></div></div></div>";
    return h;
  }
  /* ----- active workout ----- */
  const letters = {}; let n = 0;
  a.exercises.forEach((we) => { if (we.ss && !(we.ss in letters) && a.exercises.filter((x) => x.ss === we.ss).length > 1) letters[we.ss] = String.fromCharCode(65 + n++); });
  const dl = deloadInfo();
  let h = '<div class="card"><div class="row"><input class="f grow" style="font-size:20px;font-weight:900" data-in="wname" value="' + esc(a.name) + '" aria-label="Workout name">' +
    '<button class="btn ok big" data-act="finish">Finish</button></div>' +
    '<div class="muted" style="margin-top:6px">Started ' + fmtT(a.start) + " · " + fmtD(a.start) + " · tap ✓ to log a set · tap Previous to copy it · unticked sets are dropped on Finish</div>" +
    (dl && dl.isDeload ? '<div style="margin-top:6px;color:var(--warn);font-weight:800">Deload week: half the sets, no failure.</div>' : "") +
    '<input class="f" style="margin-top:8px;font-size:15px;min-height:44px" data-in="wnotes" placeholder="Workout notes (optional)" value="' + esc(a.notes) + '"></div>';
  h += readinessHRCard(a);
  a.exercises.forEach((we, i) => { h += exerciseCard(we, i, a, letters); });
  h += '<button class="btn pri big block" data-act="addEx">+ Add exercises</button>' +
    '<button class="btn bad block' + (armed("cancelw") ? " armed" : "") + '" data-act="cancelW">' + (armed("cancelw") ? "Tap again to discard this workout" : "Cancel workout") + "</button>";
  return h;
}
/* Readiness note + heart rate (live strap or manual) for the active workout. */
function readinessHRCard(a) {
  const cardio = a.exercises.some((we) => exOf(we.exId).type === "cardio");
  const rd = a.readiness != null ? a.readiness : "";
  let h = '<details class="card"' + (cardio ? " open" : "") + '><summary>❤️ Heart rate & readiness' + (a.hrAvg ? ' <span class="tag" style="margin-left:8px">avg ' + a.hrAvg + "</span>" : "") + "</summary>";
  h += '<div class="muted" style="margin:6px 0">Zone 2 = ' + z2Lo() + "–" + z2Hi() + " bpm. Talk test decides: you should still speak in full sentences (heart rate alone can mislead).</div>";
  if (hasBT()) {
    h += hr.dev ? '<div id="hrLive" style="margin:8px 0"></div><div style="position:relative;height:14px;border-radius:9px;background:linear-gradient(90deg,#c9c2b0 0%,#c9c2b0 ' + ((z2Lo() - 90) / 70 * 100) + "%,#22c55e " + ((z2Lo() - 90) / 70 * 100) + "%,#22c55e " + ((z2Hi() - 90) / 70 * 100) + "%,#f87171 " + ((z2Hi() - 90) / 70 * 100) + '%)"><span id="hrMark" style="position:absolute;top:-4px;width:6px;height:22px;border-radius:3px;background:#fff;left:0"></span></div><div class="row muted" style="justify-content:space-between;font-size:11px"><span>90</span><span>' + z2Lo() + "–" + z2Hi() + "</span><span>160</span></div>"
      : '<button class="btn pri block" data-act="hrConnect">Connect Polar H10</button>';
  } else h += '<div class="muted" style="margin:6px 0">Live strap needs Bluetooth in the browser, which iPhone Safari doesn\'t have. Read your average from the Polar/Watch and type it here.</div>';
  h += '<div class="grid2" style="margin-top:8px"><label class="muted">Average HR (bpm)<input class="f" inputmode="numeric" data-in="wfield" data-k="hrAvg" value="' + fN(a.hrAvg) + '"></label>' +
    '<label class="muted">Zone 2 minutes<input class="f" inputmode="numeric" data-in="wfield" data-k="z2min" value="' + fN(a.z2min) + '"></label>' +
    '<label class="muted">Readiness (0–100)<input class="f" inputmode="numeric" data-in="wfield" data-k="readiness" value="' + rd + '"></label>' +
    '<label class="muted">Readiness note<input class="f" data-in="wtext" data-k="readyNote" value="' + esc(a.readyNote || "") + '" placeholder="e.g. slept 5 h"></label></div>' +
    (rd !== "" && rd < 70 ? '<div style="margin-top:6px;color:var(--warn)">Readiness under 70: keep it easy today (stop further from failure, or Zone 2 only).</div>' : "") + "</details>";
  return h;
}
function exerciseCard(we, i, a, letters) {
  const ex = exOf(we.exId), F = fieldsFor(ex.type), L = setLabels(we.sets), rpe = db.settings.rpe && ex.type === "weight";
  const letter = we.ss ? letters[we.ss] : null, best = ex.type === "weight" ? bestE1(we.exId) : 0, sug = suggestion(we);
  let h = '<div class="card' + (letter ? " ss" : "") + '" style="padding:12px 10px">' +
    '<div class="row"><button class="ex-name" data-act="exDetail" data-id="' + we.exId + '">' + esc(ex.name) + "</button>" +
    (letter ? '<span class="tag ss">Superset ' + letter + "</span>" : "") + (we.kind === "posture" ? '<span class="tag">posture</span>' : "") + kitTags(we.exId) + "</div>";
  if (we.notes) h += '<div class="muted" style="margin:2px 0 6px">📝 ' + esc(we.notes) + "</div>";
  if (we.lo && ex.type === "weight") h += '<div class="muted" style="margin-bottom:4px">Target ' + we.lo + "–" + we.hi + " reps</div>";
  if (sug && !we.sets.some((s) => s.done && s.type !== "W")) h += '<div class="row" style="background:rgba(31,58,110,.08);border:1px solid rgba(31,58,110,.35);border-radius:12px;padding:8px 10px;margin:4px 0 8px"><div class="grow"><b>💡 Next: ' + fN(sug.w) + " kg × " + sug.r + '</b><br><span class="muted">' + esc(sug.why) + '</span></div><button class="btn sm pri" data-act="useSug" data-e="' + i + '">Use</button></div>';
  h += '<div class="sets-head' + (rpe ? " rpe" : "") + '"><div>Set</div><div>Previous</div>' + F.map((f) => "<div>" + f[1] + "</div>").join("") + (rpe ? "<div>RPE</div>" : "") + "<div>✓</div></div>";
  we.sets.forEach((s, j) => {
    const ps = prevFor(we, j), ph = ps || s.ph || null;
    const isPR = s.done && ex.type === "weight" && s.type !== "W" && best > 0 && e1rm(s.w || 0, s.r || 0) > best + 0.01;
    const prevTxt = ps ? setTxt(ps, ex.type) : s.ph && (s.ph.w != null || s.ph.r != null || s.ph.sec != null || s.ph.km != null) ? "plan: " + tgtTxt(s.ph, ex.type) : "—";
    h += '<div class="set-row' + (rpe ? " rpe" : "") + (s.done ? " done" : "") + '">' +
      '<button class="stype ' + s.type + '" data-act="stype" data-e="' + i + '" data-s="' + j + '" aria-label="Set type (tap to change)">' + L[j] + "</button>" +
      '<button class="prev tap" data-act="usePrev" data-e="' + i + '" data-s="' + j + '" aria-label="Copy previous into this set">' + esc(prevTxt) + (isPR ? '<span class="pr-mini">🏆 PR</span>' : "") + "</button>" +
      F.map((f) => '<input inputmode="decimal" enterkeyhint="next" data-in="set" data-e="' + i + '" data-s="' + j + '" data-k="' + f[0] + '" value="' + fN(getF(s, f[0])) + '" placeholder="' + (ph ? fN(getF(ph, f[0])) : "") + '">').join("") +
      (rpe ? '<input inputmode="decimal" data-in="set" data-e="' + i + '" data-s="' + j + '" data-k="rpe" value="' + fN(s.rpe) + '">' : "") +
      '<button class="tick" data-act="tick" data-e="' + i + '" data-s="' + j + '" aria-label="Log set">✓</button></div>';
  });
  const linked = we.ss && a.exercises[i + 1] && a.exercises[i + 1].ss === we.ss;
  h += '<div class="row" style="margin-top:4px"><button class="btn sm grow" data-act="addSet" data-e="' + i + '">+ Set</button>' +
    '<button class="btn sm" data-act="fillAll" data-e="' + i + '" title="Fill every empty set from last time / plan">⤓ Fill</button>' +
    (ex.type === "weight" ? '<button class="btn sm" data-act="tools" data-e="' + i + '" title="Plates and warm-ups">🧮</button>' : "") +
    '<button class="btn sm" data-act="exRest" data-e="' + i + '" title="Rest time for this exercise">⏱ ' + clock(we.rest || db.settings.rest) + "</button>" +
    '<button class="btn sm" data-act="more" data-e="' + i + '" aria-label="More">⋯</button></div>';
  if (ui.more === i) h += '<div class="row" style="margin-top:6px"><button class="btn sm" data-act="rmSet" data-e="' + i + '">− Last set</button>' +
    (i < a.exercises.length - 1 ? '<button class="btn sm" data-act="ssLink" data-e="' + i + '">' + (linked ? "Unlink superset" : "Superset with next") + "</button>" : "") +
    (i > 0 ? '<button class="btn sm" data-act="exUp" data-e="' + i + '">Move up</button>' : "") +
    '<button class="btn sm bad' + (armed("rmex" + i) ? " armed" : "") + '" data-act="rmEx" data-e="' + i + '">' + (armed("rmex" + i) ? "Tap to remove" : "Remove exercise") + "</button></div>";
  return h + "</div>";
}

/* ---------- Routines tab ---------- */
function vRoutines() {
  let h = '<div class="row" style="margin-bottom:12px"><button class="btn pri big grow" data-act="newRoutine">+ New routine</button></div>';
  if (!db.templates.length) h += '<div class="card empty">No routines yet.<br>Build one with planned sets, reps, weights and rest, or load the starter templates.</div>';
  folderGroups().forEach(([f, list]) => {
    h += sectionLabel("📁 " + esc(f || "No folder"));
    list.forEach((tp) => {
      h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + esc(tp.name) + '</div><span class="muted">' + tp.exercises.length + " ex</span></div>";
      if (tp.notes) h += '<div class="muted" style="margin-top:4px">' + esc(tp.notes) + "</div>";
      h += '<details style="margin:6px 0"><summary class="muted">Exercises</summary>' + tp.exercises.map((we) => { const ex = exOf(we.exId); const work = we.sets.filter((s) => s.type !== "W"), wu = we.sets.length - work.length; const fs = work[0] || we.sets[0]; const g = we.lo ? we.lo + "–" + we.hi + " reps" : fs ? tgtTxt(fs, ex.type) : ""; return '<div class="muted" style="margin-top:3px">' + (wu ? wu + "W + " : "") + work.length + " × " + esc(ex.name) + (g ? " · " + esc(g) : "") + (we.rest ? " · rest " + clock(we.rest) : "") + (we.ss ? " · superset" : "") + "</div>"; }).join("") + "</details>";
      h += '<div class="row"><button class="btn pri grow" data-act="startTpl" data-id="' + tp.id + '">▶ Start</button><button class="btn sm" data-act="editTpl" data-id="' + tp.id + '">Edit</button><button class="btn sm" data-act="dupTpl" data-id="' + tp.id + '">Copy</button>' +
        '<button class="btn sm' + (armed("deltpl" + tp.id) ? " armed" : "") + '" data-act="delTpl" data-id="' + tp.id + '">' + (armed("deltpl" + tp.id) ? "Delete?" : "🗑") + "</button></div></div>";
    });
  });
  h += '<button class="btn block" data-act="loadProg">' + (db.settings.progLoaded ? "↻ Reload starter templates" : "Load starter templates (Strength week + MOT)") + "</button>" +
    '<div class="muted" style="margin-top:6px">Optional templates: Push, Legs, Zone 2 + stability, Pull, SkiErg 4×4, Shoulders + Arms, Long Zone 2, Posture primer and MOT Full Body 1–3, with sets, rep ranges, rest and cues. Reloading resets those routines to the plan; your own routines are untouched.</div>';
  return h;
}

/* ---------- History tab ---------- */
function vHistory() {
  let h = "";
  const s = ui.summary;
  if (s) {
    h += '<div class="card' + (s.pbs && s.pbs.length ? " pr-banner" : "") + '"><div class="h3">' + (s.pbs && s.pbs.length ? "🏆 Workout done — new records!" : "✅ Workout done") + "</div>" +
      '<div class="muted">' + esc(s.name) + " · " + fmtDur(s.end - s.start) + " · " + workSets(s) + " sets · " + fK(wVolume(s)) + " kg" + (s.hrAvg ? " · avg HR " + s.hrAvg : "") + "</div>" +
      (s.pbs || []).map((p) => '<div style="font-weight:800;margin-top:6px">⭐ ' + esc(p) + "</div>").join("") +
      '<div class="row" style="margin-top:10px"><button class="btn sm" data-act="saveTplFrom" data-id="' + s.id + '">Save as routine</button><button class="btn sm" data-act="dismissSummary">Close</button></div></div>';
  }
  const all = sortedW();
  if (!all.length) return h + '<div class="card empty">No workouts yet. Finish one and it shows here with its sets, volume and records.</div>';
  let month = "";
  all.forEach((w) => {
    const d = new Date(w.start), m = MONTHS[d.getMonth()] + " " + d.getFullYear();
    if (m !== month) { month = m; const c = all.filter((x) => { const y = new Date(x.start); return y.getMonth() === d.getMonth() && y.getFullYear() === d.getFullYear(); }).length; h += sectionLabel(m + " · " + c); }
    const open = ui.openW === w.id;
    h += '<div class="card"><button class="row" style="width:100%;background:none;border:0;padding:0;text-align:left" data-act="openW" data-id="' + w.id + '">' +
      '<div class="grow"><div style="font-weight:900;font-size:17px">' + esc(w.name) + '</div><div class="muted">' + fmtD(w.start) + " " + fmtT(w.start) + " · " + fmtDur(w.end - w.start) + " · " + fK(wVolume(w)) + " kg" + (w.hrAvg ? " · ❤️ " + w.hrAvg : "") + (z2Minutes(w) ? " · Z2 " + z2Minutes(w) + " min" : "") + "</div></div>" +
      (w.pbs && w.pbs.length ? '<span class="tag pr">🏆 ' + w.pbs.length + "</span>" : "") + '<span class="muted">' + (open ? "▲" : "▼") + "</span></button>";
    if (!open) h += '<div class="muted" style="margin-top:6px">' + w.exercises.map((we) => we.sets.filter((x) => x.type !== "W").length + " × " + esc(exOf(we.exId).name)).join("<br>") + "</div>";
    else {
      w.exercises.forEach((we) => {
        const ex = exOf(we.exId), L = setLabels(we.sets);
        h += '<div style="margin-top:10px"><div style="font-weight:800;color:var(--acc)">' + esc(ex.name) + "</div>" +
          we.sets.map((s, j) => '<div style="font-size:14px">' + L[j] + ": " + esc(setTxt(s, ex.type)) + (ex.type === "weight" && s.w && s.r ? ' <span class="muted">(e1RM ' + fN(Math.round(e1rm(s.w, s.r) * 10) / 10) + ")</span>" : "") + "</div>").join("") + "</div>";
      });
      if (w.readiness != null) h += '<div class="muted" style="margin-top:8px">Readiness ' + w.readiness + (w.readyNote ? " · " + esc(w.readyNote) : "") + "</div>";
      if (w.notes) h += '<div class="muted" style="margin-top:8px">Notes: ' + esc(w.notes) + "</div>";
      (w.pbs || []).forEach((p) => { h += '<div style="margin-top:4px;font-weight:700">⭐ ' + esc(p) + "</div>"; });
      h += '<div class="row" style="margin-top:10px"><button class="btn sm" data-act="repeatW" data-id="' + w.id + '">↻ Repeat</button><button class="btn sm" data-act="saveTplFrom" data-id="' + w.id + '">Save as routine</button>' +
        '<button class="btn sm' + (armed("delw" + w.id) ? " armed" : "") + '" data-act="delW" data-id="' + w.id + '">' + (armed("delw" + w.id) ? "Delete?" : "🗑") + "</button></div>";
    }
    h += "</div>";
  });
  return h;
}
/* Weekly review: Mon–Sun, with ◀ ▶ to step through weeks. */
function vWeek() {
  const start = monday(Date.now()) - (ui.weekOff || 0) * 7 * 864e5, st = weekStats(start), prev = weekStats(start - 7 * 864e5);
  const diff = (a, b, u) => { const d = a - b; return '<span class="muted"> ' + (d === 0 ? "= last wk" : (d > 0 ? "▲ " : "▼ ") + fK(Math.abs(d)) + (u || "") + " vs last wk") + "</span>"; };
  const end = start + 6 * 864e5, dl = deloadInfo();
  let h = '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="weekNav" data-v="1">◀</button><div class="grow" style="text-align:center;font-weight:900">' + fmtD(start) + " – " + fmtD(end) + (ui.weekOff ? "" : " (this week)") + '</div><button class="btn sm" data-act="weekNav" data-v="-1"' + (ui.weekOff ? "" : " disabled") + ">▶</button></div>";
  h += '<div class="card"><div class="grid2">' +
    '<div class="stat"><b>' + st.sessions + '</b><span class="muted">Sessions (plan 7)</span>' + diff(st.sessions, prev.sessions) + "</div>" +
    '<div class="stat"><b>' + st.z2 + ' min</b><span class="muted">Zone 2 (target ' + (db.settings.z2target || 210) + ')</span>' + diff(st.z2, prev.z2, " min") + "</div>" +
    '<div class="stat"><b>' + st.yates + '</b><span class="muted">Working sets (plan ~14)</span>' + diff(st.yates, prev.yates) + "</div>" +
    '<div class="stat"><b>' + st.other + '</b><span class="muted">Posture sets</span></div>' +
    '<div class="stat"><b>' + fK(st.vol) + ' kg</b><span class="muted">Volume</span>' + diff(Math.round(st.vol), Math.round(prev.vol), " kg") + "</div>" +
    '<div class="stat"><b>' + st.pbs.length + '</b><span class="muted">PBs</span></div></div>' +
    (dl ? '<div class="muted" style="margin-top:8px">Block week ' + dl.week + " · " + (dl.isDeload ? "deload week" : "deload in " + dl.nextIn + " wk") + "</div>" : "") + "</div>";
  // Zone 2 minutes per day bar chart
  const days = ["M", "T", "W", "T", "F", "S", "S"], per = days.map((_, i) => st.ws.filter((w) => monday(w.start) === start && new Date(w.start).getDay() === (i + 1) % 7).reduce((a, w) => a + z2Minutes(w), 0));
  const mx = Math.max(60, ...per);
  h += '<div class="card"><div class="h3">Zone 2 by day</div><div style="display:flex;gap:6px;align-items:flex-end;height:120px">' + per.map((v, i) => '<div style="flex:1;text-align:center"><div class="muted" style="font-size:11px">' + (v || "") + '</div><div style="height:' + Math.round((v / mx) * 90) + 'px;background:var(--acc);border-radius:6px 6px 2px 2px;min-height:2px"></div><div class="muted" style="font-size:12px;margin-top:4px">' + days[i] + "</div></div>").join("") + "</div></div>";
  if (st.pbs.length) h += '<div class="card"><div class="h3">🏆 PBs this week</div>' + st.pbs.map((p) => "<div>⭐ " + esc(p) + "</div>").join("") + "</div>";
  h += '<div class="card"><div class="h3">Sessions</div>' + (st.ws.length ? st.ws.slice().sort((a, b) => a.start - b.start).map((w) => '<div class="row" style="min-height:34px"><b style="width:74px">' + fmtD(w.start) + '</b><span class="grow">' + esc(w.name) + '</span><span class="muted">' + fmtDur(w.end - w.start) + "</span></div>").join("") : '<div class="muted">No sessions logged this week.</div>') + "</div>";
  return h;
}
function vBody() {
  const bi = ui.bodyIn;
  let h = '<div class="card"><div class="h3">Log measurements</div><input class="f" type="date" data-in="body" data-k="date" value="' + esc(bi.date || "") + '"><div class="grid2" style="margin-top:8px">' +
    BM.map((b) => '<label class="muted">' + b[1] + " (" + b[2] + ')<input class="f" inputmode="decimal" data-in="body" data-k="' + b[0] + '" value="' + esc(bi[b[0]] || "") + '"></label>').join("") + "</div>" +
    '<input class="f" style="margin-top:8px" data-in="body" data-k="notes" placeholder="Notes" value="' + esc(bi.notes || "") + '"><button class="btn pri block" data-act="saveBody">Save entry</button></div>';
  const m = BM.find((b) => b[0] === ui.bodyMetric) || BM[0];
  const pts = db.body.filter((e) => e[m[0]] != null).sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ t: dayT(e.date), v: e[m[0]] }));
  h += '<div class="card"><div class="chips">' + BM.map((b) => '<button class="chip' + (b[0] === m[0] ? " on" : "") + '" data-act="bodyMetric" data-v="' + b[0] + '">' + b[1] + "</button>").join("") + "</div>" + chart([{ pts, color: "#1f3a6e" }], m[2]) + "</div>";
  db.body.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach((e) => {
    h += '<div class="card"><div class="row"><b class="grow">' + fmtD(dayT(e.date)) + '</b><button class="btn sm' + (armed("delb" + e.id) ? " armed" : "") + '" data-act="delBody" data-id="' + e.id + '">' + (armed("delb" + e.id) ? "Delete?" : "🗑") + "</button></div>" +
      '<div class="muted">' + BM.filter((b) => e[b[0]] != null).map((b) => b[1] + " " + fN(e[b[0]]) + " " + b[2]).join(" · ") + (e.notes ? "<br>" + esc(e.notes) : "") + "</div></div>";
  });
  return h;
}
/* Blood pressure (Omron) */
function vBP() {
  const bi = ui.bpIn || (ui.bpIn = { date: isoDay(Date.now()), time: fmtT(Date.now()) });
  const list = (db.bp || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  let h = '<div class="card"><div class="h3">Add a reading</div><div class="grid2"><input class="f" type="date" data-in="bp" data-k="date" value="' + esc(bi.date) + '"><input class="f" type="time" data-in="bp" data-k="time" value="' + esc(bi.time) + '">' +
    '<label class="muted">Systolic<input class="f" inputmode="numeric" data-in="bp" data-k="sys" value="' + esc(bi.sys || "") + '"></label><label class="muted">Diastolic<input class="f" inputmode="numeric" data-in="bp" data-k="dia" value="' + esc(bi.dia || "") + '"></label>' +
    '<label class="muted">Pulse<input class="f" inputmode="numeric" data-in="bp" data-k="pulse" value="' + esc(bi.pulse || "") + '"></label><label class="muted">Note<input class="f" data-in="bp" data-k="notes" value="' + esc(bi.notes || "") + '"></label></div>' +
    '<button class="btn pri block" data-act="saveBP">Save reading</button><button class="btn block" data-act="importBP">⬇ Import BP CSV…</button></div>';
  if (list.length) {
    const last = list[list.length - 1], cut = isoDay(Date.now() - 7 * 864e5), wk = list.filter((b) => b.date >= cut);
    const avg = (arr, k) => (arr.length ? Math.round(arr.reduce((a, b) => a + (b[k] || 0), 0) / arr.filter((b) => b[k] != null).length) : "—");
    const days = ui.bpDays || 90, from = isoDay(Date.now() - days * 864e5), sel = days === 9999 ? list : list.filter((b) => b.date >= from);
    const T = (b) => new Date(b.date + "T" + (b.time || "12:00")).getTime();
    h += '<div class="card"><div class="grid2"><div class="stat"><b>' + last.sys + "/" + last.dia + '</b><span class="muted">Latest · ' + fmtD(T(last)) + (last.pulse ? " · pulse " + last.pulse : "") + "</span></div>" +
      '<div class="stat"><b>' + (wk.length ? avg(wk, "sys") + "/" + avg(wk, "dia") : "—") + '</b><span class="muted">7-day average (' + wk.length + ")</span></div></div>" +
      '<div class="chips" style="margin-top:10px">' + [[30, "30 d"], [90, "90 d"], [365, "1 yr"], [9999, "All"]].map(([d, l]) => '<button class="chip' + (days === d ? " on" : "") + '" data-act="bpDays" data-v="' + d + '">' + l + "</button>").join("") + "</div>" +
      chart([{ pts: sel.map((b) => ({ t: T(b), v: b.sys })), color: "#f87171", label: "Sys" }, { pts: sel.map((b) => ({ t: T(b), v: b.dia })), color: "#60a5fa", label: "Dia" }, { pts: sel.filter((b) => b.pulse).map((b) => ({ t: T(b), v: b.pulse })), color: "#9aa3af", label: "Pulse", thin: true }], "mmHg", { ref: [135, 85] }) +
      '<div class="muted">Red systolic, blue diastolic, grey pulse. Dashed lines: NHS home-reading threshold 135/85.</div></div>';
    h += sectionLabel("Readings · " + list.length);
    h += '<div class="card" style="padding:4px 12px">' + list.slice().reverse().slice(0, ui.bpAll ? 9999 : 30).map((b) => '<div class="row" style="min-height:44px;border-bottom:1px solid var(--line)"><span style="width:110px" class="muted">' + fmtD(T(b)) + " " + esc(b.time) + '</span><b class="grow">' + b.sys + "/" + b.dia + (b.pulse ? ' <span class="muted">· ' + b.pulse + " bpm</span>" : "") + (b.irregular ? ' <span class="tag">IHB</span>' : "") + "</b>" +
      '<button class="btn sm' + (armed("delbp" + b.id) ? " armed" : "") + '" data-act="delBP" data-id="' + b.id + '">' + (armed("delbp" + b.id) ? "Delete?" : "✕") + "</button></div>").join("") + "</div>" +
      (list.length > 30 && !ui.bpAll ? '<button class="btn block" data-act="bpAll">Show all ' + list.length + "</button>" : "");
  } else h += '<div class="card empty">No readings yet. Add one, or import a blood-pressure CSV (including an Omron Connect report).</div>';
  return h;
}

/* ---------- Exercises tab ---------- */
function exList(q, part) {
  const ql = q.trim().toLowerCase();
  return db.exercises.filter((e) => (part === "All" || e.part === part) && (!ql || e.name.toLowerCase().includes(ql))).sort((a, b) => a.name.localeCompare(b.name));
}
function useCounts() { const c = {}; db.workouts.forEach((w) => w.exercises.forEach((we) => { c[we.exId] = (c[we.exId] || 0) + 1; })); return c; }
function newExForm(mk, scope) {
  return '<div class="card"><div class="h3">New exercise</div><input class="f" data-in="mk" data-scope="' + scope + '" data-k="name" placeholder="Name, e.g. Incline Smith Press" value="' + esc(mk.name) + '">' +
    '<div class="chips" style="margin-top:8px">' + PARTS.map((p) => '<button class="chip' + (mk.part === p ? " on" : "") + '" data-act="mkPart" data-scope="' + scope + '" data-v="' + p + '">' + p + "</button>").join("") + "</div>" +
    '<div class="chips" style="margin-top:8px">' + Object.keys(TYPES).map((k) => '<button class="chip' + (mk.type === k ? " on" : "") + '" data-act="mkType" data-scope="' + scope + '" data-v="' + k + '">' + TYPES[k] + "</button>").join("") + "</div>" +
    '<div class="row" style="margin-top:8px"><button class="btn pri grow" data-act="mkSave" data-scope="' + scope + '">Create</button><button class="btn" data-act="mkCancel" data-scope="' + scope + '">Cancel</button></div></div>';
}
function vExercises() {
  let h = '<div class="row" style="margin-bottom:8px"><input class="f grow" type="search" data-in="exQ" placeholder="Search exercises" value="' + esc(ui.exQ) + '"><button class="btn" data-act="newExOpen">+ New</button></div>' +
    '<div class="chips" style="margin-bottom:10px">' + ["All"].concat(PARTS).map((p) => '<button class="chip' + (ui.exPart === p ? " on" : "") + '" data-act="exPart" data-v="' + p + '">' + p + "</button>").join("") + "</div>";
  if (ui.newEx) h += newExForm(ui.newEx, "tab");
  return h + '<div class="card" style="padding:0" id="exListBox">' + exRows(exList(ui.exQ, ui.exPart), useCounts()) + "</div>";
}
function exRows(list, cnt) {
  if (!list.length) return '<div class="empty">No match. Tap “+ New” to add it.</div>';
  return list.map((e) => '<button class="list-item" data-act="exDetail" data-id="' + e.id + '"><span class="grow"><b>' + esc(e.name) + '</b><br><span class="muted">' + e.part + (e.custom ? " · custom" : "") + (e.type !== "weight" ? " · " + TYPES[e.type] : "") + "</span></span>" + (cnt[e.id] ? '<span class="tag">' + cnt[e.id] + "×</span>" : "") + "</button>").join("");
}

/* ---------- Settings tab ---------- */
/* ---------- sheets ---------- */
function sPicker() {
  const p = ui.pick, list = exList(p.q, p.part);
  let h = '<div class="sheet-head"><button class="btn sm" data-act="pickClose">✕</button><h2>Add exercises</h2><button class="btn sm" data-act="pickNew">+ New</button></div>' +
    '<input class="f" type="search" data-in="pickQ" placeholder="Search" value="' + esc(p.q) + '">' +
    '<div class="chips" style="margin:8px 0">' + ["All"].concat(PARTS).map((x) => '<button class="chip' + (p.part === x ? " on" : "") + '" data-act="pickPart" data-v="' + x + '">' + x + "</button>").join("") + "</div>";
  if (p.mk) h += newExForm(p.mk, "pick");
  h += '<div class="card" style="padding:0" id="pickList">' + pickRows(list, useCounts()) + "</div>";
  h += '<div class="sheet-foot"><button class="btn pri grow" data-act="pickAdd"' + (p.sel.length ? "" : " disabled") + ">Add " + (p.sel.length || "") + "</button>" +
    (p.sel.length > 1 && p.target !== "kit" ? '<button class="btn grow" data-act="pickAddSS">Add as superset</button>' : "") + "</div>";
  return h;
}
function pickRows(list, cnt) {
  const p = ui.pick;
  if (!list.length) return '<div class="empty">No match. Tap “+ New” to create it.</div>';
  return list.map((e) => { const i = p.sel.indexOf(e.id); return '<button class="list-item' + (i >= 0 ? " sel" : "") + '" data-act="pickToggle" data-id="' + e.id + '"><span class="chk">' + (i >= 0 ? i + 1 : "") + '</span><span class="grow"><b>' + esc(e.name) + '</b><br><span class="muted">' + e.part + (e.custom ? " · custom" : "") + "</span></span>" + (cnt[e.id] ? '<span class="tag">' + cnt[e.id] + "×</span>" : "") + "</button>"; }).join("");
}
function sBuilder() {
  const r = ui.rb, letters = {}; let n = 0;
  r.exercises.forEach((we) => { if (we.ss && !(we.ss in letters) && r.exercises.filter((x) => x.ss === we.ss).length > 1) letters[we.ss] = String.fromCharCode(65 + n++); });
  const folders = Array.from(new Set(db.templates.map((t) => t.folder).filter(Boolean)));
  let h = '<div class="sheet-head"><button class="btn sm" data-act="rbClose">✕</button><h2>' + (r.id ? "Edit routine" : "New routine") + '</h2><button class="btn sm pri" data-act="rbSave">Save</button></div>' +
    '<input class="f" style="font-size:20px;font-weight:900" data-in="rb" data-k="name" placeholder="Routine name, e.g. Push A" value="' + esc(r.name) + '">' +
    '<input class="f" style="margin-top:8px" list="folderList" data-in="rb" data-k="folder" placeholder="Folder (optional)" value="' + esc(r.folder) + '">' +
    '<datalist id="folderList">' + folders.map((f) => '<option value="' + esc(f) + '">').join("") + "</datalist>" +
    '<input class="f" style="margin-top:8px" data-in="rb" data-k="notes" placeholder="Notes (optional)" value="' + esc(r.notes) + '"><div style="height:12px"></div>';
  r.exercises.forEach((we, i) => {
    const ex = exOf(we.exId), F = fieldsFor(ex.type), L = setLabels(we.sets), letter = we.ss ? letters[we.ss] : null, cols = "44px 1fr 1fr 52px";
    h += '<div class="card' + (letter ? " ss" : "") + '" style="padding:12px 10px"><div class="row"><div class="ex-name" style="color:var(--acc)">' + esc(ex.name) + "</div>" + (letter ? '<span class="tag ss">Superset ' + letter + "</span>" : "") +
      '<button class="btn sm" data-act="rbRest" data-e="' + i + '">⏱ ' + (we.rest ? clock(we.rest) : "default") + "</button></div>" +
      '<input class="f" style="min-height:42px;font-size:15px;margin:4px 0 8px" data-in="rbex" data-e="' + i + '" data-k="notes" placeholder="Cue, e.g. seat 4, slow negatives" value="' + esc(we.notes || "") + '">' +
      (ex.type === "weight" ? '<div class="row" style="margin-bottom:6px"><span class="muted">Rep range for suggestions</span><input class="f" style="width:64px;min-height:40px;text-align:center" inputmode="numeric" data-in="rbex" data-e="' + i + '" data-k="lo" value="' + (we.lo || "") + '" placeholder="8"><span class="muted">to</span><input class="f" style="width:64px;min-height:40px;text-align:center" inputmode="numeric" data-in="rbex" data-e="' + i + '" data-k="hi" value="' + (we.hi || "") + '" placeholder="12">' +
        '<button class="chip' + (we.kind === "posture" ? " on" : "") + '" data-act="rbKind" data-e="' + i + '">Posture</button></div>' : "") +
      '<div class="sets-head" style="grid-template-columns:' + cols + '"><div>Set</div>' + F.map((f) => "<div>Target " + f[1] + "</div>").join("") + "<div></div></div>";
    we.sets.forEach((s, j) => {
      h += '<div class="set-row" style="grid-template-columns:' + cols + '"><button class="stype ' + s.type + '" data-act="rbStype" data-e="' + i + '" data-s="' + j + '" aria-label="Set type">' + L[j] + "</button>" +
        F.map((f) => '<input inputmode="decimal" data-in="rbset" data-e="' + i + '" data-s="' + j + '" data-k="' + f[0] + '" value="' + fN(getF(s, f[0])) + '">').join("") +
        '<button class="tick" data-act="rbRmSet" data-e="' + i + '" data-s="' + j + '" aria-label="Remove set">✕</button></div>';
    });
    const linked = we.ss && r.exercises[i + 1] && r.exercises[i + 1].ss === we.ss;
    h += '<div class="row"><button class="btn sm grow" data-act="rbAddSet" data-e="' + i + '">+ Set</button>' +
      (i < r.exercises.length - 1 ? '<button class="btn sm" data-act="rbSS" data-e="' + i + '">' + (linked ? "Unlink" : "Superset ↓") + "</button>" : "") +
      (i > 0 ? '<button class="btn sm" data-act="rbUp" data-e="' + i + '">↑</button>' : "") +
      (i < r.exercises.length - 1 ? '<button class="btn sm" data-act="rbDown" data-e="' + i + '">↓</button>' : "") +
      '<button class="btn sm" data-act="rbRmEx" data-e="' + i + '">✕</button></div></div>';
  });
  h += '<button class="btn pri big block" data-act="rbAddEx">+ Add exercises</button><div class="muted" style="margin-top:8px">Tap a set number to switch between working (1,2,3), warm-up (W), drop (D) and failure (F). Targets show as grey hints when you start the routine.</div>';
  return h;
}
/* Plate & warm-up calculator for one exercise of the active workout. */
function sTools() {
  const t = ui.tools, ex = exOf(t.exId), inc = incFor(ex.name), bar = db.settings.bar != null ? db.settings.bar : 20;
  const w = num(t.w || "") || 0, split = plateSplit(w, bar), wu = w ? warmups(w, inc) : [];
  const plateHtml = (ps) => ps.map((p) => '<span style="display:inline-grid;place-items:center;min-width:' + (22 + p) + "px;height:" + (34 + p * 1.6) + 'px;margin:2px;border-radius:6px;border:1px solid rgba(27,34,51,.25);background:' + ({ 25: "#ef4444", 20: "#3b82f6", 15: "#eab308", 10: "#22c55e", 5: "#f2f4f7", 2.5: "#64748b", 1.25: "#94a3b8" }[p]) + ';color:#0d0f12;font-weight:900;font-size:12px">' + p + "</span>").join("");
  let h = '<div class="sheet-head"><button class="btn sm" data-act="sheetClose">✕</button><h2>🧮 ' + esc(ex.name) + "</h2></div>" +
    '<label class="muted">Working weight (kg)</label><input class="f" style="font-size:28px;font-weight:900;text-align:center" inputmode="decimal" data-in="toolsW" value="' + esc(t.w || "") + '">' +
    '<div class="muted" style="margin-top:10px">Bar / start weight</div><div class="chips">' + [[20, "Olympic 20"], [15, "15"], [10, "EZ 10"], [0, "None (DB/machine)"]].map(([v, l]) => '<button class="chip' + (bar === v ? " on" : "") + '" data-act="setBar" data-v="' + v + '">' + l + "</button>").join("") + "</div>";
  h += '<div class="card" style="margin-top:12px" id="toolsOut"><div class="h3">Plates per side</div>' + (!w ? '<div class="muted">Enter a weight.</div>' : !split ? '<div class="muted">Less than the bar.</div>' : (split.plates.length ? '<div style="display:flex;align-items:center;flex-wrap:wrap">' + plateHtml(split.plates) + "</div><div style=\"margin-top:6px;font-weight:800\">" + split.plates.join(" + ") + " kg each side</div>" : "<div>Just the bar.</div>") + (split.left ? '<div class="muted">' + split.left + " kg can't be made with UK plates (25, 20, 15, 10, 5, 2.5, 1.25).</div>" : "")) + "</div>";
  h += '<div class="card"><div class="h3">Warm-up (Yates: ~50%, ~75%, then work)</div>' + (w ? wu.map((x) => { const sp = plateSplit(x.w, bar); return '<div class="row" style="min-height:40px"><b style="width:60px">' + x.pct + '%</b><span class="grow"><b>' + fN(x.w) + " kg</b> × " + x.r + '</span><span class="muted">' + (bar && sp ? (sp.plates.length ? sp.plates.join("+") + "/side" : "bar") : "") + "</span></div>"; }).join("") + '<div class="row" style="min-height:40px"><b style="width:60px">Work</b><span class="grow"><b>' + fN(w) + " kg</b> × target</span></div>" +
    '<div class="muted">Skip the first warm-up on your second and later exercises. Schedule says 8–12 easy reps; shown as 10 then 8.</div><button class="btn pri block" data-act="addWarmups">Put these warm-ups in the workout</button>' : '<div class="muted">Enter a working weight.</div>') + "</div>";
  return h;
}
function sExDetail() {
  const ex = exOf(ui.exId), ss = exSessions(ex.id), stats = ss.map((x) => ({ t: x.w.start, s: sessStats(x.sets, ex.type) }));
  const best = (k) => stats.reduce((b, x) => (x.s[k] > b.v ? { v: x.s[k], t: x.t } : b), { v: 0, t: 0 });
  const tiles = ex.type === "weight"
    ? [["Est. 1RM", best("e1").v ? fN(Math.round(best("e1").v * 10) / 10) + " kg" : "—", best("e1").t], ["Heaviest", best("maxW").v ? fN(best("maxW").v) + " kg" : "—", best("maxW").t], ["Best set volume", best("setVol").v ? fK(best("setVol").v) + " kg" : "—", best("setVol").t], ["Best session volume", best("vol").v ? fK(best("vol").v) + " kg" : "—", best("vol").t], ["Most reps", best("reps").v ? String(best("reps").v) : "—", best("reps").t], ["Sessions", String(ss.length), 0]]
    : ex.type === "cardio" ? [["Longest distance", best("km").v ? fN(best("km").v) + " km" : "—", best("km").t], ["Longest time", best("sec").v ? clock(best("sec").v) : "—", best("sec").t], ["Sessions", String(ss.length), 0]]
      : [["Longest hold", best("sec").v ? best("sec").v + "s" : "—", best("sec").t], ["Most added", best("maxW").v ? fN(best("maxW").v) + " kg" : "—", best("maxW").t], ["Sessions", String(ss.length), 0]];
  const opts = ex.type === "weight" ? [["e1", "Est. 1RM", "kg"], ["maxW", "Heaviest", "kg"], ["vol", "Volume", "kg"], ["reps", "Reps", ""]] : ex.type === "cardio" ? [["km", "Distance", "km"], ["sec", "Time", "s"]] : [["sec", "Hold", "s"], ["maxW", "Added kg", "kg"]];
  const m = opts.find((o) => o[0] === ui.metric) || opts[0];
  const pts = stats.filter((x) => x.s[m[0]] > 0).map((x) => ({ t: x.t, v: m[0] === "e1" ? Math.round(x.s.e1 * 10) / 10 : m[0] === "sec" && ex.type === "cardio" ? Math.round(x.s.sec / 6) / 10 : x.s[m[0]] }));
  let trend = "";
  if (pts.length >= 2) { const a = pts[0].v, b = pts[pts.length - 1].v, d = r2(b - a); trend = '<div class="muted" style="margin-top:4px">' + (d >= 0 ? "▲ +" : "▼ ") + fN(d) + " " + (m[0] === "sec" && ex.type === "cardio" ? "min" : m[2]) + " since " + fmtD(pts[0].t) + " · ○ = best</div>"; }
  let h = '<div class="sheet-head"><button class="btn sm" data-act="sheetClose">✕</button><h2>' + esc(ex.name) + "</h2></div>" +
    '<div class="muted" style="margin-bottom:10px">' + ex.part + " · " + TYPES[ex.type] + (ex.custom ? " · custom" : "") + "</div>" +
    (kitFor(ex.id).length ? '<div class="row" style="margin-bottom:10px">' + kitTags(ex.id) + "</div>" : "") +
    '<div class="grid2">' + tiles.map((x) => '<div class="stat"><b>' + x[1] + '</b><span class="muted">' + x[0] + (x[2] ? " · " + fmtD(x[2]) : "") + "</span></div>").join("") + "</div>" +
    '<div class="card" style="margin-top:12px"><div class="chips">' + opts.map((o) => '<button class="chip' + (o[0] === m[0] ? " on" : "") + '" data-act="metric" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>" +
    chart([{ pts, color: "#1f3a6e" }], m[2]) + trend + "</div>";
  if (ex.type === "weight" && ss.length) {
    const rm = {}; ss.forEach((x) => x.sets.forEach((s) => { if (s.type !== "W" && s.r && s.w && s.r <= 15 && (!rm[s.r] || s.w > rm[s.r].w)) rm[s.r] = { w: s.w, t: x.w.start }; }));
    const ks = Object.keys(rm).map(Number).sort((a, b) => a - b);
    if (ks.length) h += '<div class="card"><div class="h3">Rep records</div>' + ks.map((k) => '<div class="row" style="min-height:30px"><b style="width:60px">' + k + ' RM</b><span class="grow">' + fN(rm[k].w) + ' kg</span><span class="muted">' + fmtD(rm[k].t) + "</span></div>").join("") + "</div>";
  }
  h += '<div class="card"><div class="h3">History</div>' + (ss.length ? ss.slice().reverse().slice(0, 30).map((x) => '<div style="margin-bottom:8px"><b>' + fmtD(x.w.start) + '</b> <span class="muted">' + esc(x.w.name) + '</span><div class="muted" style="font-size:14px">' + x.sets.map((s) => esc(setTxt(s, ex.type))).join(" · ") + "</div></div>").join("") : '<div class="muted">Not logged yet.</div>') + "</div>";
  if (ex.custom) h += '<button class="btn block bad' + (armed("delex") ? " armed" : "") + '" data-act="delEx">' + (armed("delex") ? "Tap again to delete this exercise" : "Delete custom exercise") + "</button>";
  return h;
}


/* =====================================================================
   FIRST-RUN SETUP and KIT LIST
   ===================================================================== */
function suggestedKit() {
  return [
    { id: "kit-rope-36", name: "Cable rope 36\"", kind: "attachment", notes: "Arms: tricep pushdown, overhead extension, hammer curl",
      exIds: ["x-triceps-rope-pushdown-cable", "x-overhead-triceps-extension-cable", "p-rope-hammer-curl-cable"] },
    { id: "kit-rope-62", name: "Cable rope 62\"", kind: "attachment", notes: "Face pulls and rope rows. Used on Pull day and in the posture primer.",
      exIds: ["x-face-pull-cable"] },
    { id: "kit-mat", name: "Mat", kind: "other", notes: "Floor work and the posture primer.",
      exIds: ["p-chin-tuck-wall", "p-neck-isometrics-4-ways", "p-wall-slide", "p-thoracic-extension-bench"] }
  ];
}
function kitFor(exId) { return (db.kit || []).filter((k) => (k.exIds || []).includes(exId)); }
function kitTags(exId) { return kitFor(exId).map((k) => '<span class="kit-tag">' + esc(k.name) + "</span>").join(""); }

function vKit() {
  const list = db.kit || [];
  let h = '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">Kit list</div><button class="btn sm" data-act="kitNew">+ Add</button></div>' +
    '<div class="muted" style="margin:6px 0 8px">Attachments and gear on this device. Linked exercises show the item during a workout.</div>';
  if (!list.length) h += '<div class="muted">Nothing in your kit yet.</div>';
  list.forEach((k) => {
    const names = (k.exIds || []).map((id) => exOf(id).name).join(", ");
    h += '<div class="card" style="background:var(--card2);margin:8px 0 0"><div class="row"><b class="grow">' + esc(k.name) + '</b>' +
      '<button class="btn sm" data-act="kitEdit" data-id="' + k.id + '">Edit</button>' +
      '<button class="btn sm' + (armed("delkit" + k.id) ? " armed" : "") + '" data-act="kitDel" data-id="' + k.id + '">' + (armed("delkit" + k.id) ? "Delete?" : "🗑") + "</button></div>" +
      (k.notes ? '<div class="muted" style="margin-top:4px">' + esc(k.notes) + "</div>" : "") +
      (names ? '<div class="muted" style="margin-top:2px">Used on: ' + esc(names) + "</div>" : "") + "</div>";
  });
  const missing = suggestedKit().filter((s) => !list.some((k) => k.id === s.id));
  if (missing.length) h += '<button class="btn block" data-act="kitSuggest">Add example kit (36" rope, 62" rope, mat)</button>' +
    '<div class="muted" style="margin-top:6px">A starter suggestion only — 36" cable rope for arms (pushdowns, overhead extensions, hammer curls), 62" cable rope for face pulls and rope rows (Pull day and the posture primer), and a mat. Nothing is added until you tap the button.</div>';
  if (ui.kitEdit) h += sKitEdit();
  return h + "</div>";
}
function sKitEdit() {
  const k = ui.kitEdit, names = (k.exIds || []).map((id) => { const ex = exOf(id); return '<div class="row" style="margin-top:4px"><span class="grow">' + esc(ex.name) + '</span><button class="btn sm" data-act="kitUnlink" data-id="' + id + '">Remove</button></div>'; }).join("");
  return '<div class="card" style="margin-top:12px;border-color:var(--acc)"><div class="h3">' + (k.id && (db.kit || []).some((x) => x.id === k.id) ? "Edit kit item" : "New kit item") + "</div>" +
    '<label class="muted">Name<input class="f" data-in="kitf" data-k="name" value="' + esc(k.name || "") + '" placeholder="e.g. Cable rope 62 in"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Notes<input class="f" data-in="kitf" data-k="notes" value="' + esc(k.notes || "") + '" placeholder="What you use it for"></label>' +
    '<div class="muted" style="margin-top:10px;font-weight:800">Linked exercises</div>' + (names || '<div class="muted">None yet.</div>') +
    '<button class="btn block" data-act="kitPickEx">+ Link exercises</button>' +
    '<div class="row" style="margin-top:8px"><button class="btn pri grow" data-act="kitSave">Save</button><button class="btn grow" data-act="kitCancel">Cancel</button></div></div>';
}


/* =====================================================================
   MOT ARETE SHELL: home screen, sections, Stats, daily Stoic line
   ---------------------------------------------------------------------
   ui.sec = "home" | "workout" | "stats" | "settings" | "breathe" | "meditate" | "sleep"
   The Workout section keeps its own tab bar (ui.tab). Every section lives
   in SECTIONS, so a new section is one more entry plus one view function.
   ===================================================================== */
const ICONS = {
  workout: '<path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  breathe: '<path d="M3 9c3 0 3-3 6-3s3 3 6 3 3-3 6-3M3 15c3 0 3-3 6-3s3 3 6 3 3-3 6-3"/>',
  meditate: '<circle cx="12" cy="6" r="2.4"/><path d="M12 9v4M6 20c0-4 2.5-6 6-6s6 2 6 6M4 20h16"/>',
  sleep: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5z"/>',
  me: '<path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4z"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};
const icon = (k, cls) => '<svg class="' + (cls || "ti") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + "</svg>";
const SECTIONS = [
  { id: "workout", name: "Workout", blurb: "Routines, sets, rest timer, history and records", live: true },
  { id: "me", name: "Me", blurb: "Profile and stats", live: true },
  { id: "breathe", name: "Breathe", blurb: "Guided breathing", live: false,
    plan: ["Paced breathing with a simple visual guide", "A few classic patterns, such as box breathing and 4-7-8", "A short log that feeds into Stats"] },
  { id: "meditate", name: "Meditate", blurb: "A quiet timer", live: false,
    plan: ["A quiet timer with a soft bell", "An optional daily Stoic reflection to sit with", "A session log that feeds into Stats"] },
  { id: "sleep", name: "Sleep", blurb: "A simple morning log", live: false,
    plan: ["A quick log of bedtime, wake time and how rested you feel", "Sleep trends alongside your training and blood pressure", "Everything stays on this device"] }
];
const secOf = (id) => SECTIONS.find((s) => s.id === id);

/* laurel-and-A brand mark, drawn the same way as the app icon */
function markSVG(px) {
  let g = "";
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 11; i++) {
      const phi = ((10 + i * 13.2) * Math.PI) / 180, r = 33, x = 50 + side * r * Math.sin(phi), y = 51.5 + r * Math.cos(phi);
      const tx = side * Math.cos(phi), ty = -Math.sin(phi), base = Math.atan2(ty, tx);
      [1, -1].forEach((sg) => {
        const cx = x + -ty * sg * 2.4 + tx * 2.2, cy = y + tx * sg * 2.4 + ty * 2.2, ang = ((base + sg * 0.62) * 180) / Math.PI;
        g += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="4.6" ry="1.9" transform="rotate(' + ang.toFixed(1) + " " + cx.toFixed(1) + " " + cy.toFixed(1) + ')"/>';
      });
    }
  });
  return '<svg class="mark" width="' + px + '" height="' + px + '" viewBox="0 0 100 100" aria-hidden="true"><g fill="var(--bronze)">' + g + '</g><text x="50" y="62" text-anchor="middle" class="mark-a">A</text></svg>';
}

/* ---------- Daily Stoic line: one quote per calendar day, same all day ---------- */
const dayIndex = (t) => { const d = new Date(t == null ? Date.now() : t); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
function quoteFor(di) { const L = (typeof STOIC_QUOTES !== "undefined" ? STOIC_QUOTES : []); if (!L.length) return null; return L[((di % L.length) + L.length) % L.length]; }
const niceQ = (t) => esc(t).replace(/&quot;([^&]*?)&quot;/g, "‘$1’");

function vSoon(id) {
  const x = secOf(id);
  return '<div class="card soon-card">' + icon(id, "soon-i") + '<div class="h3" style="margin-top:8px">' + x.name + '</div><div class="soon-tag">Coming soon</div>' +
    '<div class="muted" style="margin:10px 0 6px;text-align:left">What it will do</div><ul class="plan">' + x.plan.map((p) => "<li>" + esc(p) + "</li>").join("") + "</ul>" +
    '<div class="muted" style="margin-top:10px">Nothing is stored for this section yet. When it arrives it will appear in Stats automatically.</div></div>' +
    '<button class="btn block" data-act="home">Back to home</button>';
}

/* ---------- Stats ---------- */
const weeksBack = (n) => Array.from({ length: n }, (_, k) => { const start = monday(Date.now()) - (n - 1 - k) * 7 * 864e5; return { start, st: weekStats(start) }; });
/* simple SVG bar chart: vals[], labels[] */
function barChart(vals, labels, o) {
  o = o || {};
  const W = 340, H = 150, L = 6, R = 6, T = 16, B = 22, n = vals.length, mx = Math.max(o.min || 1, ...vals, o.ref || 0), bw = (W - L - R) / n;
  let g = "";
  if (o.ref) { const yy = H - B - (o.ref / mx) * (H - T - B); g += '<line x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '" stroke="var(--bronze)" stroke-dasharray="4 4"/>'; }
  vals.forEach((v, i) => {
    const hh = (v / mx) * (H - T - B), x = L + i * bw + bw * 0.14, y = H - B - hh;
    g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw * 0.72).toFixed(1) + '" height="' + Math.max(hh, 1.5).toFixed(1) + '" rx="3" fill="' + (v ? "var(--acc)" : "var(--line)") + '"/>';
    if (v) g += '<text x="' + (x + bw * 0.36).toFixed(1) + '" y="' + (y - 3).toFixed(1) + '" text-anchor="middle" style="font-size:9px">' + (o.fmt ? o.fmt(v) : fN(v)) + "</text>";
    if (i % 3 === 2 || i === n - 1) g += '<text x="' + (x + bw * 0.36).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + labels[i] + "</text>";
  });
  return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '">' + g + "</svg>";
}
const short = (v) => (v >= 10000 ? Math.round(v / 1000) + "k" : v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(Math.round(v)));
const lastN = (a, n) => a.slice(Math.max(0, a.length - n));
function bpSorted() { return (db.bp || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); }
/* One entry per section: this is how Stats combines data from every section. */
function statCards() {
  const out = [], wk = weeksBack(8), cur = wk[wk.length - 1].st;
  const vol28 = wk.slice(-4).reduce((a, w) => a + w.st.vol, 0), ses28 = wk.slice(-4).reduce((a, w) => a + w.st.sessions, 0), ses8 = wk.reduce((a, w) => a + w.st.sessions, 0);
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("workout", "ti sm") + ' Workout</div><button class="btn sm" data-act="go" data-v="workout">Open ›</button></div><div class="grid2" style="margin-top:10px">' +
    '<div class="stat"><b>' + cur.sessions + '</b><span class="muted">Sessions this week</span></div>' +
    '<div class="stat"><b>' + (ses8 / 8).toFixed(1) + '</b><span class="muted">Sessions a week (8 wk avg)</span></div>' +
    '<div class="stat"><b>' + fK(cur.vol) + ' kg</b><span class="muted">Volume this week</span></div>' +
    '<div class="stat"><b>' + fK(vol28) + ' kg</b><span class="muted">Volume, last 4 weeks (' + ses28 + " sessions)</span></div></div>" +
    '<div class="muted" style="margin-top:8px">' + db.workouts.length + " workouts logged · " + weekStreak() + " week streak</div></div>");
  const bp = bpSorted(), cut = isoDay(Date.now() - 7 * 864e5), w7 = bp.filter((b) => b.date >= cut);
  const av = (arr, k) => (arr.length ? Math.round(arr.reduce((a, b) => a + (b[k] || 0), 0) / arr.length) : "—");
  const lb = bp[bp.length - 1];
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("stats", "ti sm") + ' Blood pressure</div><button class="btn sm" data-act="stTab" data-v="bp">Open ›</button></div>' +
    (lb ? '<div class="grid2" style="margin-top:10px"><div class="stat"><b>' + lb.sys + "/" + lb.dia + '</b><span class="muted">Latest · ' + fmtD(dayT(lb.date)) + '</span></div><div class="stat"><b>' + (w7.length ? av(w7, "sys") + "/" + av(w7, "dia") : "—") + '</b><span class="muted">7-day average (' + w7.length + ")</span></div></div>" +
      '<div class="muted" style="margin-top:8px">' + bp.length + " readings on this device</div>" : '<div class="muted" style="margin-top:8px">No readings yet. Add or import them under BP.</div>') + "</div>");
  const bw = (db.body || []).filter((e) => e.weight != null).sort((a, b) => a.date.localeCompare(b.date)), lw = bw[bw.length - 1];
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("stats", "ti sm") + ' Body</div><button class="btn sm" data-act="stTab" data-v="body">Open ›</button></div>' +
    (lw ? '<div class="stat" style="margin-top:10px"><b>' + fN(lw.weight) + ' kg</b><span class="muted">Latest weight · ' + fmtD(dayT(lw.date)) + (bw.length > 1 ? " · " + (lw.weight - bw[0].weight >= 0 ? "+" : "") + fN(r2(lw.weight - bw[0].weight)) + " kg since first entry" : "") + "</span></div>" : '<div class="muted" style="margin-top:8px">No measurements yet.</div>') + "</div>");
  SECTIONS.filter((x) => !x.live).forEach((x) => out.push('<div class="card soon-row">' + icon(x.id, "ti sm") + '<span class="grow"><b>' + x.name + '</b></span><span class="soon-tag">Coming soon</span></div>'));
  return out;
}
function vStatsOverview() {
  const wk = weeksBack(12), lab = wk.map((w) => fmtD(w.start).slice(0, 5));
  let h = statCards().join("");
  h += '<div class="card"><div class="h3">Workout volume per week (kg)</div>' + barChart(wk.map((w) => Math.round(w.st.vol)), lab, { fmt: short }) + '<div class="muted">Last 12 weeks, Monday to Sunday. Warm-up sets are not counted.</div></div>';
  h += '<div class="card"><div class="h3">Workout frequency (sessions per week)</div>' + barChart(wk.map((w) => w.st.sessions), lab, { min: 4 }) + '<div class="muted">Last 12 weeks.</div></div>';
  if (feat("zone2Target")) h += '<div class="card"><div class="h3">Zone 2 minutes per week</div>' + barChart(wk.map((w) => w.st.z2), lab, { ref: db.settings.z2target || 210, min: 30 }) + '<div class="muted">Dashed line: weekly target (' + (db.settings.z2target || 210) + " min), set under Zone 2.</div></div>";
  else h += '<div class="card"><div class="h3">Zone 2 minutes per week</div>' + barChart(wk.map((w) => w.st.z2), lab, { min: 30 }) + '<div class="muted">Last 12 weeks.</div></div>';
  return h;
}
function vZone2() {
  const s = db.settings, wk = weeksBack(12), cur = wk[wk.length - 1].st, tgt = s.z2target || 210;
  let h = '<div class="card"><div class="h3">Zone 2 settings</div><div class="grid2"><label class="muted">Heart rate from (bpm)<input class="f" inputmode="numeric" data-in="setting" data-k="z2lo" value="' + (s.z2lo || 115) + '"></label>' +
    '<label class="muted">Heart rate to (bpm)<input class="f" inputmode="numeric" data-in="setting" data-k="z2hi" value="' + (s.z2hi || 128) + '"></label></div>' +
    (feat("zone2Target") ? '<label class="muted" style="display:block;margin-top:8px">Weekly target (minutes)<input class="f" inputmode="numeric" data-in="setting" data-k="z2target" value="' + tgt + '"></label>' : "") +
    '<div class="muted" style="margin-top:6px">Default range 115–128 bpm, which you can change. The talk test still decides Zone 2: you should be able to speak in full sentences. A Bluetooth heart-rate strap, if your browser supports it, shows live Zone 2 on the Workout screen.</div></div>';
  const hint = z2Hint();
  if (hint) h += '<div class="card"><div class="h3">Hint from your profile</div><div class="muted">Based on ' + esc(hint.method) + ", a typical range is <b>" + hint.lo + "–" + hint.hi + " bpm</b>.</div><button class=\"btn sm block\" data-act=\"useZ2Hint\" style=\"margin-top:8px\">Use this range</button></div>";
  h += '<div class="card"><div class="grid2"><div class="stat"><b>' + cur.z2 + (feat("zone2Target") ? ' <small style="font-size:13px">/ ' + tgt + "</small>" : "") + '</b><span class="muted">Zone 2 minutes this week</span></div>' +
    '<div class="stat"><b>' + s.z2lo + "–" + s.z2hi + '</b><span class="muted">Zone 2 range (bpm)</span></div></div></div>';
  h += '<div class="card"><div class="h3">Zone 2 minutes per week</div>' + barChart(wk.map((w) => w.st.z2), wk.map((w) => fmtD(w.start).slice(0, 5)), { ref: feat("zone2Target") ? tgt : 0, min: 30 }) + '<div class="muted">Last 12 weeks. Minutes come from a heart-rate session or from time logged on a Zone 2 exercise.</div></div>';
  return h;
}
function vStats() {
  const segs = [["overview", "Overview"], ["week", "Week"], ["body", "Body"], ["bp", "BP"], ["z2", "Zone 2"]];
  let h = '<div class="seg small">' + segs.map(([k, l]) => '<button class="' + (ui.stTab === k ? "on" : "") + '" data-act="stTab" data-v="' + k + '">' + l + "</button>").join("") + "</div>";
  return h + ({ overview: vStatsOverview, week: vWeek, body: vBody, bp: vBP, z2: vZone2 }[ui.stTab] || vStatsOverview)();
}

/* ---------- Settings (whole app) and Workout options ---------- */
function vWorkoutOpts() {
  const s = db.settings;
  let h = vKit();
  h += '<div class="card"><div class="h3">Rest timer default</div><div class="chips">' + [45, 60, 90, 120, 150, 180, 240].map((v) => '<button class="chip' + (s.rest === v ? " on" : "") + '" data-act="setRest" data-v="' + v + '">' + clock(v) + "</button>").join("") + "</div>" +
    '<div class="muted" style="margin-top:6px">A typical plan uses 2–3 min around hard Yates sets and 45–60 s for posture work. Starter templates already set these per exercise (⏱ button).</div></div>';
  h += '<div class="card" style="padding:4px 14px">' +
    [["sound", "Beep when rest ends"], ["vibrate", "Vibrate (Android only)"], ["awake", "Keep screen on during a workout"], ["rpe", "Show RPE column"]]
      .map(([k, l]) => '<button class="toggle" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;padding:0;text-align:left" data-act="toggle" data-k="' + k + '"><span class="grow">' + l + "</span>" + sw(s[k]) + "</button>").join("") + "</div>";
  const dl = deloadInfo();
  h += '<div class="card"><div class="h3">Deload reminder</div><div class="grid2"><label class="muted">Block started<input class="f" type="date" data-in="setting" data-k="blockStart" value="' + esc(s.blockStart || "") + '"></label>' +
    '<label class="muted">Deload every (weeks)<input class="f" inputmode="numeric" data-in="setting" data-k="deloadEvery" value="' + (s.deloadEvery || 6) + '"></label></div>' +
    '<div class="muted" style="margin-top:6px">' + (dl ? "Now in block week " + dl.week + (dl.isDeload ? ": deload week." : ". Next deload in " + dl.nextIn + " week" + (dl.nextIn === 1 ? "" : "s") + ".") : "Set a start date to get reminders.") + "</div>" +
    '<button class="btn sm block" data-act="newBlock">Start a new block from this Monday</button></div>';
  return h;
}

/* =====================================================================
   RENDER
   ===================================================================== */
const TITLES = { workout: "Workout", routines: "Routines", history: "History", exercises: "Exercises", options: "Options" };
function render() {
  const picking = !!(ui.picking || !meta.currentId || !ui.currentUnlocked);
  document.body.classList.toggle("setup-mode", picking);
  document.body.classList.toggle("picker-mode", picking);
  if (picking) {
    $("#title").textContent = (meta.profiles && meta.profiles.length && !ui.adding) ? "Profiles" : "MOT Arete";
    if (!db) db = defaults();
    $("#view").innerHTML = vPicker();
    renderSheet();
    return;
  }
  const sec = ui.sec === "stats" ? "me" : ui.sec, inWorkout = sec === "workout";
  document.body.classList.toggle("at-home", sec === "home");
  document.body.classList.toggle("nobar", !inWorkout);
  document.body.dataset.sec = sec;
  let title, v;
  if (sec === "home") { title = "MOT Arete"; v = vHome; }
  else if (inWorkout) { title = db.active && ui.tab === "workout" ? "Workout in progress" : TITLES[ui.tab]; v = { workout: vWorkout, routines: vRoutines, history: vHistory, exercises: vExercises, options: vWorkoutOpts }[ui.tab] || vWorkout; }
  else if (sec === "me") { title = "Me"; v = vMe; }
  else if (sec === "install") { title = "Add to Home Screen"; v = vInstall; }
  else if (sec === "backup") { title = "Back up"; v = vBackupHelp; }
  else if (sec === "settings") {
    title = { details: "My Details", security: "Security", features: "Features" }[ui.setPage] || "Settings";
    v = vSettings;
  }
  else { title = (secOf(sec) || { name: "MOT Arete" }).name; v = () => vSoon(sec); }
  $("#title").textContent = title;
  document.querySelectorAll("#tabs button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === ui.tab); b.classList.toggle("live", b.dataset.tab === "workout" && !!db.active); });
  $("#view").innerHTML = v();
  if (sec === "settings") showPersist();
  renderSheet(); paintTimers(); paintHR();
}
function renderSheet() {
  const el = $("#sheet");
  if (!ui.sheet) { el.hidden = true; return; }
  const inner = $("#sheetInner"), top = inner.scrollTop;
  inner.innerHTML = ui.sheet === "picker" ? sPicker() : ui.sheet === "builder" ? sBuilder() : ui.sheet === "tools" ? sTools() : sExDetail();
  el.hidden = false; inner.scrollTop = top;
}
async function showPersist() {
  const el = $("#persistInfo"); if (!el || !navigator.storage || !navigator.storage.persisted) return;
  const p = await navigator.storage.persisted();
  el.textContent = p ? "✅ Storage is marked persistent (the phone won't clear it to save space)." : "Storage not marked persistent yet: installing to the Home Screen helps. Keep exporting backups.";
}
/* "Are you sure?" pattern: first tap arms the button for 4 s, second tap runs it. */
function twoTap(key, fn) {
  if (ui.arm !== key) { ui.arm = key; ui.sheet ? renderSheet() : render(); setTimeout(() => { if (ui.arm === key) { ui.arm = null; ui.sheet ? renderSheet() : render(); } }, 4000); return false; }
  ui.arm = null; fn(); return true;
}

/* =====================================================================
   CLICK ACTIONS (data-act="name")
   ===================================================================== */
const I = (el, k) => parseInt(el.dataset[k], 10);
const REST_OPTS = [0, 45, 60, 90, 120, 150, 180, 240, 300];
/* Starting a new workout while one is open needs a second tap. */
function guardedStart(src, tplId) {
  if (db.active && ui.arm !== "replaceW") { ui.arm = "replaceW"; toast("A workout is in progress: tap again to replace it"); setTimeout(() => { if (ui.arm === "replaceW") ui.arm = null; }, 4000); return; }
  ui.arm = null; hr.samples = []; hr.z2sec = 0; startWorkout(src, tplId);
}
/* Fill one set's empty boxes from last time (or the plan). */
function fillSet(x, i, j) {
  const we = x.exercises[i], ph = phFor(db.active.exercises[i], j), ex = exOf(we.exId); if (!ph) return false;
  const s = we.sets[j]; fieldsFor(ex.type).forEach(([k]) => { if (getF(s, k) == null && getF(ph, k) != null) setF(s, k, getF(ph, k)); }); return true;
}
const A = {
  /* workout */
  startEmpty: () => guardedStart(null, null),
  repeatLast: () => guardedStart(sortedW()[0], null),
  startTpl: (el) => { const tp = db.templates.find((x) => x.id === el.dataset.id); if (tp) guardedStart(tp, tp.id); },
  repeatW: (el) => { const w = db.workouts.find((x) => x.id === el.dataset.id); if (w) guardedStart(w, null); },
  finish: () => twoTap("finish", () => finishWorkout()) || toast("Tap Finish again to save the workout"),
  cancelW: () => twoTap("cancelw", () => { update((d) => { d.active = null; }); stopRest(); syncWakeLock(); render(); }),
  addEx: () => { ui.pick = { q: "", part: "All", sel: [], target: "active", mk: null }; ui.sheet = "picker"; render(); },
  tick: (el) => tick(I(el, "e"), I(el, "s")),
  stype: (el) => { editActive((x) => { const s = x.exercises[I(el, "e")].sets[I(el, "s")]; s.type = NEXT_TYPE[s.type] || "N"; }); render(); },
  usePrev: (el) => { const i = I(el, "e"), j = I(el, "s"), ph = phFor(db.active.exercises[i], j); if (!ph) return; const ex = exOf(db.active.exercises[i].exId); editActive((x) => { const s = x.exercises[i].sets[j]; fieldsFor(ex.type).forEach(([k]) => { if (getF(ph, k) != null) setF(s, k, getF(ph, k)); }); }); render(); },
  fillAll: (el) => { const i = I(el, "e"); let n = 0; editActive((x) => x.exercises[i].sets.forEach((s, j) => { if (!s.done && fillSet(x, i, j)) n++; })); toast(n ? "Filled " + n + " sets: check, then tick ✓" : "Nothing to fill from yet"); render(); },
  useSug: (el) => { const i = I(el, "e"), sg = suggestion(db.active.exercises[i]); if (!sg) return; editActive((x) => x.exercises[i].sets.forEach((s) => { if (!s.done && s.type !== "W") { s.w = sg.w; s.r = sg.r; } })); toast("Working sets set to " + fN(sg.w) + " kg × " + sg.r); render(); },
  addSet: (el) => { editActive((x) => { const ss = x.exercises[I(el, "e")].sets; const last = ss[ss.length - 1]; const n = newSet(); if (last) { n.type = last.type === "W" ? "N" : last.type; n.w = last.w; n.r = last.r; n.km = last.km; n.sec = last.sec; n.ph = last.ph; } ss.push(n); }); render(); },
  more: (el) => { const i = I(el, "e"); ui.more = ui.more === i ? null : i; render(); },
  rmSet: (el) => { editActive((x) => { const ss = x.exercises[I(el, "e")].sets; for (let k = ss.length - 1; k >= 0; k--) if (!ss[k].done) { ss.splice(k, 1); break; } }); render(); },
  ssLink: (el) => { const i = I(el, "e"); editActive((x) => { const E = x.exercises; if (E[i].ss && E[i + 1].ss === E[i].ss) E[i + 1].ss = null; else { const g = E[i].ss || uid(); E[i].ss = g; E[i + 1].ss = g; } }); render(); },
  exUp: (el) => { const i = I(el, "e"); editActive((x) => { const E = x.exercises; E.splice(i - 1, 0, E.splice(i, 1)[0]); }); ui.more = null; render(); },
  rmEx: (el) => { const i = I(el, "e"); twoTap("rmex" + i, () => { editActive((x) => { x.exercises.splice(i, 1); }); ui.more = null; render(); }); },
  exRest: (el) => { const i = I(el, "e"), cur = db.active.exercises[i].rest || 0; const nx = REST_OPTS[(REST_OPTS.indexOf(cur) + 1) % REST_OPTS.length]; editActive((x) => { x.exercises[i].rest = nx || null; }); toast("Rest for this exercise: " + (nx ? clock(nx) : "default (" + clock(db.settings.rest) + ")")); render(); },
  restAdj: (el) => { const d = I(el, "v"); if (!ui.rest) { ui.nextRest = Math.max(15, (ui.nextRest || db.settings.rest) + d); paintTimers(); return; } ui.rest.end += d * 1000; ui.rest.total = Math.max(5, ui.rest.total + d); localStorage.setItem(restKey(), JSON.stringify(ui.rest)); paintTimers(); },
  restSkip: () => { if (ui.rest) stopRest(); else startRest(ui.nextRest || db.settings.rest); },
  hrConnect: () => connectHR(),
  tools: (el) => { const i = I(el, "e"), we = db.active.exercises[i], ws = we.sets.find((s) => s.type !== "W") || we.sets[0], sg = suggestion(we); const w = (ws && (ws.w || (ws.ph && ws.ph.w))) || (sg && sg.w) || (prevFor(we, we.sets.indexOf(ws)) || {}).w || ""; ui.tools = { e: i, exId: we.exId, w: w ? String(w) : "" }; ui.sheet = "tools"; render(); $("#sheetInner").scrollTop = 0; },
  setBar: (el) => { update((d) => { d.settings.bar = I(el, "v"); }); renderSheet(); },
  addWarmups: () => {
    const t = ui.tools, w = num(t.w || ""); if (!w) return; const ex = exOf(t.exId), wu = warmups(w, incFor(ex.name));
    editActive((x) => { const we = x.exercises[t.e]; we.sets = we.sets.filter((s) => s.type !== "W" || s.done); wu.slice().reverse().forEach((u) => we.sets.unshift({ ...newSet(), type: "W", w: u.w, r: u.r })); we.sets.forEach((s) => { if (s.type !== "W" && !s.done && s.w == null) s.w = w; }); });
    toast("Warm-ups added: " + wu.map((u) => fN(u.w)).join(", ") + " kg"); closeSheet(); render();
  },
  /* exercise picker */
  pickClose: () => { const t = ui.pick && ui.pick.target; ui.pick = null; ui.sheet = t === "builder" ? "builder" : null; render(); },
  pickNew: () => { ui.pick.mk = { name: ui.pick.q, part: ui.pick.part !== "All" ? ui.pick.part : "Other", type: "weight" }; renderSheet(); },
  pickPart: (el) => { ui.pick.part = el.dataset.v; renderSheet(); },
  pickToggle: (el) => { const s = ui.pick.sel, i = s.indexOf(el.dataset.id); if (i >= 0) s.splice(i, 1); else s.push(el.dataset.id); renderSheet(); },
  pickAdd: () => pickCommit(false),
  pickAddSS: () => pickCommit(true),
  /* new exercise form (scope "pick" = inside picker, "tab" = Exercises tab) */
  mkPart: (el) => { mkObj(el).part = el.dataset.v; el.dataset.scope === "pick" ? renderSheet() : render(); },
  mkType: (el) => { mkObj(el).type = el.dataset.v; el.dataset.scope === "pick" ? renderSheet() : render(); },
  mkCancel: (el) => { if (el.dataset.scope === "pick") { ui.pick.mk = null; renderSheet(); } else { ui.newEx = null; render(); } },
  mkSave: (el) => {
    const mk = mkObj(el), name = (mk.name || "").trim(); if (!name) { toast("Type a name first"); return; }
    if (db.exercises.some((e) => e.name.toLowerCase() === name.toLowerCase())) { toast("That exercise already exists"); return; }
    const ex = { id: "c-" + uid(), name, part: mk.part, type: mk.type, custom: true };
    update((d) => { d.exercises.push(ex); });
    if (el.dataset.scope === "pick") { ui.pick.mk = null; ui.pick.q = ""; ui.pick.sel.push(ex.id); renderSheet(); } else { ui.newEx = null; render(); }
    toast("Added " + name);
  },
  /* routines */
  newRoutine: () => openBuilder(null),
  loadProg: () => { loadProgramme(); toast("Starter templates loaded: " + programmeRoutines().length + " routines"); ui.tab = "routines"; render(); },
  editTpl: (el) => openBuilder(db.templates.find((x) => x.id === el.dataset.id)),
  dupTpl: (el) => { const tp = db.templates.find((x) => x.id === el.dataset.id); if (!tp) return; const c = clone(tp); c.id = uid(); c.name = tp.name + " (copy)"; c.exercises.forEach((we) => we.sets.forEach((s) => (s.id = uid()))); update((d) => { d.templates.push(c); }); toast("Copied"); render(); },
  delTpl: (el) => twoTap("deltpl" + el.dataset.id, () => { update((d) => { d.templates = d.templates.filter((x) => x.id !== el.dataset.id); }); render(); }),
  saveTplFrom: (el) => { const w = db.workouts.find((x) => x.id === el.dataset.id); if (!w) return; update((d) => { d.templates.push(tplFrom(w)); }); toast('Saved routine "' + w.name + '"'); },
  rbClose: () => { ui.rb = null; closeSheet(); render(); },
  rbSave: () => saveRb(),
  rbAddEx: () => { ui.pick = { q: "", part: "All", sel: [], target: "builder", mk: null }; ui.sheet = "picker"; render(); },
  rbStype: (el) => { const s = ui.rb.exercises[I(el, "e")].sets[I(el, "s")]; s.type = NEXT_TYPE[s.type] || "N"; renderSheet(); },
  rbRmSet: (el) => { ui.rb.exercises[I(el, "e")].sets.splice(I(el, "s"), 1); renderSheet(); },
  rbAddSet: (el) => { const ss = ui.rb.exercises[I(el, "e")].sets, last = ss[ss.length - 1], x = newSet(); if (last) { x.type = last.type === "W" ? "N" : last.type; x.w = last.w; x.r = last.r; x.km = last.km; x.sec = last.sec; } ss.push(x); renderSheet(); },
  rbSS: (el) => { const i = I(el, "e"), E = ui.rb.exercises; if (E[i].ss && E[i + 1].ss === E[i].ss) E[i + 1].ss = null; else { const g = E[i].ss || uid(); E[i].ss = g; E[i + 1].ss = g; } renderSheet(); },
  rbUp: (el) => { const i = I(el, "e"), E = ui.rb.exercises; E.splice(i - 1, 0, E.splice(i, 1)[0]); renderSheet(); },
  rbDown: (el) => { const i = I(el, "e"), E = ui.rb.exercises; E.splice(i + 1, 0, E.splice(i, 1)[0]); renderSheet(); },
  rbRmEx: (el) => { ui.rb.exercises.splice(I(el, "e"), 1); renderSheet(); },
  rbRest: (el) => { const we = ui.rb.exercises[I(el, "e")]; we.rest = REST_OPTS[(REST_OPTS.indexOf(we.rest || 0) + 1) % REST_OPTS.length] || null; renderSheet(); },
  rbKind: (el) => { const we = ui.rb.exercises[I(el, "e")]; we.kind = we.kind === "posture" ? "yates" : "posture"; renderSheet(); },
  /* history, week, body, BP */
    goWeek: () => { ui.sec = "me"; ui.stTab = "week"; ui.weekOff = 0; render(); window.scrollTo(0, 0); },
  go: (el) => { closeSheet(); ui.arm = null; ui.more = null; ui.sec = el.dataset.v === "stats" ? "me" : el.dataset.v; ui.setPage = null; render(); window.scrollTo(0, 0); },
  home: () => {
    if (ui.sec === "settings" && ui.setPage) { ui.setPage = null; ui.secForm = {}; render(); window.scrollTo(0, 0); return; }
    if (ui.picking && ui.currentUnlocked && meta.currentId) { ui.picking = false; ui.adding = false; ui.unlockId = null; ui.sec = "home"; render(); window.scrollTo(0, 0); return; }
    closeSheet(); ui.arm = null; ui.more = null; ui.sec = "home"; ui.setPage = null; render(); window.scrollTo(0, 0);
  },
  stTab: (el) => { ui.stTab = el.dataset.v; ui.arm = null; render(); },
  weekNav: (el) => { ui.weekOff = Math.max(0, (ui.weekOff || 0) + I(el, "v")); render(); },
  openW: (el) => { ui.openW = ui.openW === el.dataset.id ? null : el.dataset.id; render(); },
  dismissSummary: () => { ui.summary = null; render(); },
  delW: (el) => twoTap("delw" + el.dataset.id, () => { update((d) => { d.workouts = d.workouts.filter((x) => x.id !== el.dataset.id); }); if (ui.summary && ui.summary.id === el.dataset.id) ui.summary = null; render(); }),
  saveBody: () => {
    const bi = ui.bodyIn; if (!bi.date) { toast("Pick a date"); return; }
    const e = { id: uid(), date: bi.date }; let any = false;
    BM.forEach((b) => { const v = num(bi[b[0]] || ""); if (v != null) { e[b[0]] = v; any = true; } });
    if (bi.notes) e.notes = bi.notes;
    if (!any) { toast("Enter at least one measurement"); return; }
    update((d) => { d.body.push(e); }); ui.bodyIn = { date: isoDay(Date.now()) }; toast("Saved"); render();
  },
  bodyMetric: (el) => { ui.bodyMetric = el.dataset.v; render(); },
  delBody: (el) => twoTap("delb" + el.dataset.id, () => { update((d) => { d.body = d.body.filter((x) => x.id !== el.dataset.id); }); render(); }),
  saveBP: () => {
    const b = ui.bpIn, sys = num(b.sys || ""), dia = num(b.dia || "");
    if (!b.date || sys == null || dia == null) { toast("Enter date, systolic and diastolic"); return; }
    update((d) => { d.bp.push({ id: uid(), date: b.date, time: b.time || "", sys, dia, pulse: num(b.pulse || ""), irregular: false, notes: b.notes || "" }); });
    ui.bpIn = null; toast("Reading saved"); render();
  },
  importBP: () => { ui.fileMode = "bp"; $("#fileIn").accept = ".csv,text/csv,text/plain"; $("#fileIn").click(); },
  bpDays: (el) => { ui.bpDays = I(el, "v"); render(); },
  bpAll: () => { ui.bpAll = true; render(); },
  delBP: (el) => twoTap("delbp" + el.dataset.id, () => { update((d) => { d.bp = d.bp.filter((x) => x.id !== el.dataset.id); }); render(); }),
  /* exercises */
  exPart: (el) => { ui.exPart = el.dataset.v; render(); },
  newExOpen: () => { ui.newEx = { name: ui.exQ, part: ui.exPart !== "All" ? ui.exPart : "Other", type: "weight" }; render(); },
  exDetail: (el) => { ui.exId = el.dataset.id; ui.metric = ""; ui.sheet = "exDetail"; render(); $("#sheetInner").scrollTop = 0; },
  metric: (el) => { ui.metric = el.dataset.v; renderSheet(); },
  sheetClose: () => { closeSheet(); render(); },
  delEx: () => twoTap("delex", () => { const id = ui.exId; update((d) => { d.exercises = d.exercises.filter((x) => x.id !== id); }); closeSheet(); render(); }),
  /* first-run setup */
  /* profile, security, features */
  createProfile: () => { createProfileFromForm(false); },
  importForNew: () => { createProfileFromForm(true); },
  addProfile: () => { ui.adding = true; ui.unlockId = null; ui.picker = { name: "", dob: "", stay: true, admin: "", admin2: "" }; render(); },
  pickUnlock: (el) => { ui.unlockId = el.dataset.id; ui.adding = false; ui.picker = Object.assign({}, ui.picker, { code: "", dob: "", stay: true }); render(); },
  pickCancel: () => { ui.adding = false; ui.unlockId = null; if (ui.currentUnlocked && meta.currentId) { ui.picking = false; ui.sec = "home"; } render(); },
  pickerBack: () => { ui.picking = false; ui.adding = false; ui.unlockId = null; ui.sec = "home"; render(); },
  unlockGo: () => {
    const f = ui.picker || {};
    const entered = f.code || f.dob || "";
    openProfile(ui.unlockId, entered, f.stay !== false);
  },
  switchProfile: () => { if (db && meta.currentId) save(); ui.picking = true; ui.adding = false; ui.unlockId = null; ui.setPage = null; render(); window.scrollTo(0, 0); },
  logOut: () => {
    if (db && meta.currentId) save();
    meta.currentId = null; meta.stayOnProfile = false; saveMeta();
    ui.picking = true; ui.currentUnlocked = false; ui.unlockId = null; ui.setPage = null; ui.sec = "home";
    db = defaults();
    render(); window.scrollTo(0, 0);
  },
  setPage: (el) => { ui.setPage = el.dataset.v; ui.secForm = {}; render(); window.scrollTo(0, 0); },
  featToggle: (el) => {
    const k = el.dataset.k;
    update((d) => {
      d.settings.features = d.settings.features || defaultFeatures();
      d.settings.features[k] = !feat(k);
      if (k === "stoic") d.settings.stoic = d.settings.features.stoic;
    });
    render();
  },
  dismissNudge: (el) => {
    const k = el.dataset.k;
    update((d) => {
      if (k === "install") d.settings.installNudgeDismissed = true;
      if (k === "backup") d.settings.backupNudgeDismissed = true;
    });
    render();
  },
  openInstall: () => { ui.sec = "install"; render(); window.scrollTo(0, 0); },
  openBackup: () => { ui.sec = "backup"; render(); window.scrollTo(0, 0); },
  useZ2Hint: () => {
    const hint = z2Hint(); if (!hint) return;
    update((d) => { d.settings.z2lo = hint.lo; d.settings.z2hi = hint.hi; });
    toast("Zone 2 range set to " + hint.lo + "–" + hint.hi + " bpm");
    render();
  },
  changeCode: () => {
    const f = ui.secForm || {};
    (async () => {
      const ok = await verifyProfileCode(db, f.current);
      if (!ok) return toast("The current date of birth or code does not match");
      const a = only6(f.next), b = only6(f.next2);
      if (!a) return toast("Choose a new 6-digit code");
      if (a !== b) return toast("The new code and its confirmation do not match");
      const rec = await makePinRecord(a);
      update((d) => { d.profile = d.profile || defaultProfile(); d.profile.pin = rec; });
      ui.secForm = {};
      toast("Profile code changed. The digits are not stored.");
      render();
    })();
  },
  resetCode: () => {
    const f = ui.secForm || {};
    (async () => {
      if (!meta.adminPin || !meta.adminPin.hash) return toast("No device admin PIN is set on this device");
      const pin = only6(f.admin);
      if (!pin || !(await verifyHash(meta.adminPin, pin))) return toast("That device admin PIN does not match");
      update((d) => { d.profile = d.profile || defaultProfile(); d.profile.pin = null; });
      ui.secForm = {};
      toast("Code reset to this profile’s date of birth");
      render();
    })();
  },
  changeAdmin: () => {
    const f = ui.secForm || {};
    (async () => {
      if (!meta.adminPin || !meta.adminPin.hash) return toast("No device admin PIN is set on this device");
      const cur = only6(f.adminCur);
      if (!cur || !(await verifyHash(meta.adminPin, cur))) return toast("The current admin PIN does not match");
      const a = only6(f.adminNew), b = only6(f.adminNew2);
      if (!a) return toast("Choose a new 6-digit admin PIN");
      if (a !== b) return toast("The new admin PIN and its confirmation do not match");
      meta.adminPin = await makePinRecord(a);
      saveMeta();
      ui.secForm = {};
      toast("Device admin PIN changed. The digits are not stored.");
      render();
    })();
  },
  emailResetStub: () => { requestEmailReset(); },

  /* kit */
  kitNew: () => { ui.kitEdit = { id: uid(), name: "", notes: "", kind: "attachment", exIds: [] }; render(); },
  kitEdit: (el) => { const k = (db.kit || []).find((x) => x.id === el.dataset.id); if (k) { ui.kitEdit = clone(k); render(); } },
  kitCancel: () => { ui.kitEdit = null; render(); },
  kitSave: () => {
    const k = ui.kitEdit; if (!k || !(k.name || "").trim()) { toast("Give the item a name"); return; }
    k.name = k.name.trim(); k.notes = (k.notes || "").trim(); k.exIds = k.exIds || [];
    update((d) => { d.kit = d.kit || []; const i = d.kit.findIndex((x) => x.id === k.id); if (i >= 0) d.kit[i] = k; else d.kit.push(k); });
    ui.kitEdit = null; toast("Kit saved"); render();
  },
  kitDel: (el) => twoTap("delkit" + el.dataset.id, () => { update((d) => { d.kit = (d.kit || []).filter((x) => x.id !== el.dataset.id); }); render(); }),
  kitSuggest: () => {
    ensureProgExercises();
    update((d) => {
      d.kit = d.kit || [];
      suggestedKit().forEach((s) => { if (!d.kit.some((k) => k.id === s.id)) d.kit.push(clone(s)); });
    });
    toast("Example kit added — edit or remove any item"); render();
  },
  kitUnlink: (el) => { if (!ui.kitEdit) return; ui.kitEdit.exIds = (ui.kitEdit.exIds || []).filter((id) => id !== el.dataset.id); render(); },
  kitPickEx: () => { ui.pick = { q: "", part: "All", sel: (ui.kitEdit && ui.kitEdit.exIds) ? ui.kitEdit.exIds.slice() : [], target: "kit", mk: { name: "", part: "Other", type: "weight" } }; ui.sheet = "picker"; render(); },
  /* settings */
  setRest: (el) => { update((d) => { d.settings.rest = I(el, "v"); }); render(); },
  toggle: (el) => { const k = el.dataset.k; update((d) => { d.settings[k] = !d.settings[k]; }); syncWakeLock(); render(); },
  newBlock: () => { update((d) => { d.settings.blockStart = isoDay(monday(Date.now())); }); toast("New block starts " + fmtD(monday(Date.now()))); render(); },
  exportJSON: async () => { await shareFile("MOT-Arete.backup." + fmtD(Date.now()) + ".json", buildJSON(), "application/json"); update((d) => { d.settings.lastBackup = Date.now(); }); render(); },
  copyJSON: () => copyText(buildJSON()),
  importFile: () => { ui.fileMode = "json"; $("#fileIn").accept = "application/json,.json,text/plain"; $("#fileIn").click(); },
  pasteMerge: () => restore(ui.paste, "merge"),
  pasteReplace: () => twoTap("pasterep", () => restore(ui.paste, "replace")),
  exportCSV: () => shareFile("MOT-Arete.workouts." + fmtD(Date.now()) + ".csv", buildCSV(), "text/csv"),
  exportBodyCSV: () => shareFile("MOT-Arete.body." + fmtD(Date.now()) + ".csv", buildBodyCSV(), "text/csv"),
  exportBPCSV: () => shareFile("MOT-Arete.bp." + fmtD(Date.now()) + ".csv", "date,time,systolic,diastolic,pulse,notes\r\n" + (db.bp || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((b) => [b.date, b.time, b.sys, b.dia, b.pulse, b.notes].map(csvCell).join(",")).join("\r\n"), "text/csv"),
  checkUpdate: async () => { try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); toast("Checked. Any update loads next time you open the app."); } catch (e) { toast("Offline: try again with signal"); } },
  wipe: () => twoTap("wipe", () => { wipeAllLocal().then(() => { toast("All data deleted"); render(); }); }),
};
const mkObj = (el) => (el.dataset.scope === "pick" ? ui.pick.mk : ui.newEx);
/* Add the ticked exercises from the picker to the workout or the routine being built. */
function pickCommit(asSS) {
  const p = ui.pick; if (!p.sel.length) return;
  const g = asSS && p.sel.length > 1 ? uid() : null;
  if (p.target === "kit") {
    if (ui.kitEdit) ui.kitEdit.exIds = Array.from(new Set((ui.kitEdit.exIds || []).concat(p.sel)));
    ui.pick = null; ui.sheet = null; render(); return;
  }
  if (p.target === "builder") {
    p.sel.forEach((id) => { const ex = exOf(id), n = ex.type === "weight" ? 3 : 1, sets = []; for (let k = 0; k < n; k++) sets.push(newSet()); ui.rb.exercises.push({ exId: id, ss: g, rest: null, notes: null, lo: null, hi: null, kind: null, sets }); });
    ui.pick = null; ui.sheet = "builder"; render(); return;
  }
  editActive((a) => p.sel.forEach((id) => {
    const ex = exOf(id), prev = lastSession(id);
    // as many sets as last time (warm-ups kept as warm-ups), else 3 working sets
    const sets = prev ? prev.map((s) => ({ ...newSet(), type: s.type === "W" ? "W" : "N" })) : Array.from({ length: ex.type === "weight" ? 3 : 1 }, () => newSet());
    a.exercises.push({ exId: id, ss: g, rest: null, notes: null, sets });
  }));
  closeSheet(); render();
}

/* =====================================================================
   INPUT HANDLERS (data-in="name") — update state, no full re-render
   ===================================================================== */
const IN = {
  wname: (el) => editActive((a) => { a.name = el.value; }),
  wnotes: (el) => editActive((a) => { a.notes = el.value; }),
  wfield: (el) => editActive((a) => { const v = num(el.value); if (v == null) delete a[el.dataset.k]; else a[el.dataset.k] = Math.round(v); }),
  wtext: (el) => editActive((a) => { a[el.dataset.k] = el.value; }),
  set: (el) => { const v = num(el.value); editActive((a) => setF(a.exercises[I(el, "e")].sets[I(el, "s")], el.dataset.k, v)); },
  rb: (el) => { ui.rb[el.dataset.k] = el.value; },
  rbex: (el) => { const k = el.dataset.k, we = ui.rb.exercises[I(el, "e")]; we[k] = k === "lo" || k === "hi" ? (num(el.value) != null ? Math.round(num(el.value)) : null) : el.value; },
  rbset: (el) => { setF(ui.rb.exercises[I(el, "e")].sets[I(el, "s")], el.dataset.k, num(el.value)); },
  body: (el) => { ui.bodyIn[el.dataset.k] = el.value; },
  bp: (el) => { ui.bpIn[el.dataset.k] = el.value; },
  setting: (el) => { const k = el.dataset.k; update((d) => {
    if (k === "deloadEvery") d.settings[k] = Math.max(2, Math.round(num(el.value) || 6));
    else if (k === "z2lo" || k === "z2hi") d.settings[k] = Math.max(40, Math.round(num(el.value) || (k === "z2lo" ? 115 : 128)));
    else if (k === "z2target") d.settings[k] = Math.max(10, Math.round(num(el.value) || 210));
    else d.settings[k] = el.value;
  }); },
  toolsW: (el) => { ui.tools.w = el.value; const pos = el.selectionStart; renderSheet(); const n = document.querySelector('[data-in="toolsW"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } },
  exQ: (el) => { ui.exQ = el.value; $("#exListBox").innerHTML = exRows(exList(ui.exQ, ui.exPart), useCounts()); },
  pickQ: (el) => { ui.pick.q = el.value; $("#pickList").innerHTML = pickRows(exList(ui.pick.q, ui.pick.part), useCounts()); },
  mk: (el) => { mkObj(el)[el.dataset.k] = el.value; },
  paste: (el) => { ui.paste = el.value; },
  setup: (el) => { ui.setup = ui.setup || {}; ui.setup[el.dataset.k] = el.dataset.k === "loadProg" ? el.checked : el.value; },
  kitf: (el) => { if (ui.kitEdit) ui.kitEdit[el.dataset.k] = el.value; },
  picker: (el) => {
    ui.picker = ui.picker || {};
    const k = el.dataset.k;
    if (k === "stay") ui.picker.stay = el.checked;
    else {
      if (el.classList.contains("dob-in")) maskDobField(el);
      ui.picker[k] = el.value;
    }
  },
  prof: (el) => {
    const k = el.dataset.k;
    if (k === "dob") maskDobField(el);
    const raw = el.value;
    update((d) => {
      d.profile = d.profile || defaultProfile();
      if (k === "dob") {
        const iso = parseDob(raw);
        if (iso) d.profile.dob = iso;
      } else if (["height", "weight", "waist", "rhr"].includes(k)) d.profile[k] = num(raw);
      else d.profile[k] = raw;
      if (k === "name") d.settings.displayName = String(raw || "").trim();
    });
  },
  secForm: (el) => {
    ui.secForm = ui.secForm || {};
    if (el.classList.contains("dob-in")) maskDobField(el);
    ui.secForm[el.dataset.k] = el.value;
  },
  featNum: (el) => {
    const k = el.dataset.k, n = Math.max(1, Math.min(120, Math.round(num(el.value) || 5)));
    update((d) => { d.settings.features = d.settings.features || defaultFeatures(); d.settings.features[k] = n; });
  }
};

/* =====================================================================
   START-UP
   ===================================================================== */
function wire() {
  document.addEventListener("click", (e) => {
    unlockAudio();
    const tabBtn = e.target.closest("#tabs button");
    if (tabBtn) { ui.sec = "workout"; ui.tab = tabBtn.dataset.tab; ui.arm = null; ui.more = null; closeSheet(); render(); window.scrollTo(0, 0); return; }
    bumpActive();
    const el = e.target.closest("[data-act]");
    if (el && A[el.dataset.act] && !el.disabled) {
      const r = A[el.dataset.act](el);
      if (r && r.then) r.catch((err) => { console.error(err); toast("Something went wrong"); });
    }
  });
  document.addEventListener("touchstart", unlockAudio, { passive: true, once: true });
  document.addEventListener("input", (e) => { const el = e.target.closest("[data-in]"); if (el && IN[el.dataset.in]) IN[el.dataset.in](el); });
  // the Deload settings re-render when you leave the box
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (!el.dataset) return;
    if (el.dataset.in === "setting" || el.dataset.in === "prof" || el.dataset.in === "featNum") render();
    if (el.dataset.in === "picker" && el.dataset.k === "stay") render();
    if (el.dataset.in === "setup" && el.dataset.k === "loadProg") { ui.setup = ui.setup || {}; ui.setup.loadProg = el.checked; }
  });
  // select the whole value when tapping a number box, so typing replaces it
  document.addEventListener("focusin", (e) => { if (e.target.matches && e.target.matches(".set-row input")) setTimeout(() => e.target.select && e.target.select(), 0); });
  $("#fileIn").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const text = await f.text(); e.target.value = "";
    if (ui.fileMode === "bp" || /\.csv$/i.test(f.name)) { importBP(text); return; }
    if (!meta.currentId || !ui.currentUnlocked) { toast("Create or open a profile first, then import into it"); return; }
    restore(text, db.workouts.length || db.templates.length ? "merge" : "replace"); // merge is the safe default
  });
  document.addEventListener("visibilitychange", () => { syncWakeLock(); paintTimers(); });
  setInterval(paintTimers, 500);
}
function hideSplash() {
  document.body.classList.remove("splash-on");
  const el = document.getElementById("splash");
  if (!el || el.classList.contains("hide")) return;
  el.classList.add("hide");
  setTimeout(() => { el.classList.add("gone"); el.hidden = true; }, 450);
}
async function boot() {
  const t0 = Date.now();
  meta = await loadMeta();
  pendingLegacy = null;
  ui.picking = true;
  ui.currentUnlocked = false;
  if (!meta.profiles.length) {
    pendingLegacy = await readGymFrom(KEY, "motarete");
    if (pendingLegacy) pendingLegacy.settings.migratedFrom = pendingLegacy.settings.migratedFrom || KEY;
    if (!pendingLegacy) pendingLegacy = await loadLegacy();
    db = defaults();
    if (pendingLegacy && pendingLegacy.settings && pendingLegacy.settings.displayName) {
      ui.picker = Object.assign({ stay: true }, ui.picker || {}, { name: pendingLegacy.settings.displayName });
    }
  } else if (meta.stayOnProfile && meta.currentId) {
    const data = await loadProfileData(meta.currentId);
    if (data) {
      db = data;
      if (feat("sharedDevice")) {
        db = defaults();
        ui.picking = true;
        ui.currentUnlocked = false;
      } else {
        loadRest();
        ui.picking = false;
        ui.currentUnlocked = true;
        ui.sec = "home";
      }
    } else { db = defaults(); }
  } else {
    db = defaults();
    meta.currentId = null;
  }
  wire();
  const waitMs = Math.max(0, 1000 - (Date.now() - t0));
  const finish = () => {
    hideSplash();
    render();
    syncWakeLock();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => { /* needs https */ });
  };
  setTimeout(finish, waitMs);
  setInterval(tickAutoLock, 5000);
  document.addEventListener("pointerdown", bumpActive, { passive: true });
  document.addEventListener("keydown", bumpActive);
}
boot();
