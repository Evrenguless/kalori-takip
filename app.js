'use strict';

/* ============================================================
   Sabitler
   ============================================================ */
const LS_KEY = 'kaloriTakip.v1';
const LS_SETTINGS = 'kaloriTakip.settings';
const KCAL_PER_KG = 7700; // 1 kg vücut yağı ≈ 7700 kcal

const MEALS = [
  { id: 'kahvalti', name: 'Kahvaltı', short: 'Kahvaltı', icon: '🍳', share: 0.25 },
  { id: 'ogle', name: 'Öğle yemeği', short: 'Öğle', icon: '🍲', share: 0.35 },
  { id: 'ara', name: 'Ara öğün', short: 'Ara', icon: '🍎', share: 0.10 },
  { id: 'aksam', name: 'Akşam yemeği', short: 'Akşam', icon: '🍽️', share: 0.30 },
];

const ACTIVITY_LEVELS = [
  { v: 1.2, n: 'Hareketsiz' },
  { v: 1.375, n: 'Az hareketli (haftada 1–3 gün)' },
  { v: 1.55, n: 'Orta hareketli (haftada 3–5 gün)' },
  { v: 1.725, n: 'Çok hareketli (haftada 6–7 gün)' },
  { v: 1.9, n: 'Aşırı hareketli (fiziksel iş)' },
];

// Günlük planlanan açık: 250–2500 kcal, alt sınır yok (tercih kullanıcının)
const PACES = Array.from({ length: 10 }, (_, i) => {
  const v = (i + 1) * 250;
  const kg = (v * 7 / 7700).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { v, n: `${v.toLocaleString('tr-TR')} kcal/gün açık — ~${kg} kg/hafta` };
});

const ACT_ICON = { w: '🚶', r: '🏃', b: '🚴', s: '🏊', g: '🏋️', y: '🧘', p: '🤸', m: '🪜', h: '🧹' };
const actIcon = a => ACT_ICON[a.id[0]] || '🔥';

const SVG = (p, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
const ICON = {
  home: SVG('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  chart: SVG('<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>'),
  user: SVG('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>'),
  settings: SVG('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
  plus: SVG('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.6"'),
  mic: SVG('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  camera: SVG('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  search: SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
};

const NAV = [
  { id: 'today', label: 'Günlük', icon: ICON.home },
  { id: 'profile', label: 'Profil', icon: ICON.user },
  { id: 'settings', label: 'Ayarlar', icon: ICON.settings },
];

/* ============================================================
   Durum
   ============================================================ */
function loadJSON(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key)); if (v && typeof v === 'object') return { ...def, ...v }; } catch (e) { /* bozuk veri */ }
  return { ...def };
}
const DEFAULT_STATE = { profile: null, days: {}, weights: [] };
const DEFAULT_SETTINGS = { groqKey: '', model: '', visionModel: '', models: [] };
// Aynı cihazda birden fazla kişi: her kişinin verisi ayrı anahtarda, Groq ayarı ortak.
// İlk kişi eski anahtarı ('default') kullanır; böylece önceki sürümün verisi korunur.
const LS_PEOPLE = 'kaloriTakip.people';
const stateKey = id => (id === 'default' ? LS_KEY : `${LS_KEY}.${id}`);
let people = loadJSON(LS_PEOPLE, { active: 'default', list: [] });
let state = loadJSON(stateKey(people.active), DEFAULT_STATE);
let settings = loadJSON(LS_SETTINGS, DEFAULT_SETTINGS);
const savePeople = () => localStorage.setItem(LS_PEOPLE, JSON.stringify(people));
function syncPerson() {
  if (!state.profile) return;
  const me = people.list.find(x => x.id === people.active);
  if (me) me.name = state.profile.name; else people.list.push({ id: people.active, name: state.profile.name });
  savePeople();
}
const save = () => { localStorage.setItem(stateKey(people.active), JSON.stringify(state)); syncPerson(); };
const saveSettings = () => localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
syncPerson();

const ui = {
  tab: 'today', date: todayStr(), meal: guessMeal(),
  sheet: null, sheetMode: 'db', query: '', cat: '', picked: null,
  actId: 'w4', actMin: '', actSteps: '', wVal: '',
  mi: {}, groqStatus: null, listeningMeal: null, prevPerson: null,
};

const AVATAR_COLORS = ['#1f9d55', '#7c4dff', '#e8590c', '#1c7ed6', '#d6336c', '#0ca678'];
function avatarColor(id) { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AVATAR_COLORS[h % AVATAR_COLORS.length]; }
const initial = name => (String(name || '?').trim()[0] || '?').toLocaleUpperCase('tr');
function switchPerson(id) {
  people.active = id; savePeople();
  state = loadJSON(stateKey(id), DEFAULT_STATE);
  ui.mi = {}; ui.date = todayStr(); ui.tab = state.profile ? 'today' : 'profile';
  closeSheet(); render(); scrollTo(0, 0);
}

/* ============================================================
   Yardımcılar
   ============================================================ */
function localDate(d) { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }
function todayStr() { return localDate(new Date()); }
function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return localDate(d); }
function prettyDate(s, opts = { day: 'numeric', month: 'long', weekday: 'long' }) { return new Date(s + 'T12:00:00').toLocaleDateString('tr-TR', opts); }
function relDate(s) {
  const t = todayStr();
  if (s === t) return 'Bugün';
  if (s === addDays(t, -1)) return 'Dün';
  if (s === addDays(t, 1)) return 'Yarın';
  return prettyDate(s, { day: 'numeric', month: 'short' });
}
function guessMeal() { const h = new Date().getHours(); return h < 11 ? 'kahvalti' : h < 15 ? 'ogle' : h < 18 ? 'ara' : 'aksam'; }
const fmt = n => Math.round(n).toLocaleString('tr-TR');
const fmt1 = n => (Math.round(n * 10) / 10).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt2 = n => (Math.round(n * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n, f = fmt) => (n > 0 ? '+' : n < 0 ? '−' : '') + f(Math.abs(n));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; };
const pos = v => Math.max(0, +v || 0);
const isDesktop = () => matchMedia('(min-width: 900px)').matches;
const mealById = id => MEALS.find(m => m.id === id) || MEALS[0];
const pkcal = f => f.kcal * f.g / 100;

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ============================================================
   Hesaplamalar
   ============================================================ */
function weightOn(date) {
  const ws = state.weights.filter(w => w.date <= date);
  if (ws.length) return ws[ws.length - 1].kg;
  if (state.weights.length) return state.weights[0].kg;
  return state.profile ? state.profile.weight : 70;
}
function setWeight(date, kg) {
  state.weights = state.weights.filter(w => w.date !== date);
  state.weights.push({ date, kg });
  state.weights.sort((a, b) => a.date.localeCompare(b.date));
}

function metrics(date = ui.date) {
  const p = state.profile, w = weightOn(date);
  const h = p.height, a = p.age, male = p.sex === 'm', hm = h / 100;
  const bmr = 10 * w + 6.25 * h - 5 * a + (male ? 5 : -161);                                   // Mifflin-St Jeor
  const bmrHB = male ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * a : 447.593 + 9.247 * w + 3.098 * h - 4.330 * a;
  const tdee = bmr * p.activity;
  const bmi = w / (hm * hm);
  const bodyFat = clamp(1.2 * bmi + 0.23 * a - 10.8 * (male ? 1 : 0) - 5.4, 3, 60);             // Deurenberg
  const losing = p.targetWeight < w - 0.05, gaining = p.targetWeight > w + 0.05;
  const minCal = male ? 1500 : 1200;
  const rawTarget = tdee - (losing ? p.deficit : gaining ? -300 : 0);
  const target = Math.max(0, rawTarget);
  const proteinG = 1.6 * w;
  let bmiClass;
  if (bmi < 18.5) bmiClass = ['Zayıf', 'warn'];
  else if (bmi < 25) bmiClass = ['Normal', 'good'];
  else if (bmi < 30) bmiClass = ['Fazla kilolu', 'warn'];
  else if (bmi < 35) bmiClass = ['Obez (1. derece)', 'bad'];
  else if (bmi < 40) bmiClass = ['Obez (2. derece)', 'bad'];
  else bmiClass = ['Morbid obez', 'bad'];
  return {
    w, bmr, bmrHB, tdee, bmi, bmiClass, bodyFat, leanMass: w * (1 - bodyFat / 100),
    idealMin: 18.5 * hm * hm, idealMax: 24.9 * hm * hm, devine: (male ? 50 : 45.5) + 2.3 * (h / 2.54 - 60),
    minCal, target, plannedDeficit: tdee - target,
    proteinG, waterL: w * 0.035, fiberG: tdee / 1000 * 14, losing, gaining,
  };
}

function getDay(date, create = false) {
  if (!state.days[date] && create) state.days[date] = { foods: [], acts: [], water: 0 };
  return state.days[date] || { foods: [], acts: [], water: 0 };
}
function dayTotals(day) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, burn: 0, minutes: 0 };
  day.foods.forEach(x => { t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.f += x.f; });
  day.acts.forEach(x => { t.burn += x.kcal; t.minutes += x.minutes; });
  return t;
}
function dayDeficit(date) { const t = dayTotals(getDay(date)); return metrics(date).tdee + t.burn - t.kcal; }
function loggedDates() { return Object.keys(state.days).filter(d => state.days[d].foods.length > 0).sort(); }

/** Net kalori = (MET − 1) × kg × saat: dinlenme harcaması TDEE içinde zaten sayılı. */
function activityKcal(met, kg, minutes) { const h = minutes / 60; return { gross: met * kg * h, net: Math.max(0, met - 1) * kg * h }; }
const stepLengthM = () => state.profile.height * 0.415 / 100;
function portionNutrition(food, grams) { const k = grams / 100; return { kcal: food.kcal * k, p: food.p * k, c: food.c * k, f: food.f * k }; }

function overallStats() {
  const today = todayStr();
  const dates = loggedDates().filter(d => d <= today);
  let intake = 0, burn = 0, deficit = 0;
  dates.forEach(d => { const t = dayTotals(getDay(d)); intake += t.kcal; burn += t.burn; deficit += dayDeficit(d); });
  const completed = dates.filter(d => d < today).slice(-7);
  const avg7 = completed.length ? completed.reduce((s, d) => s + dayDeficit(d), 0) / completed.length : null;
  return { dates, intake, burn, deficit, avg7, completedCount: completed.length };
}

/* ============================================================
   Yerel metin ayrıştırıcı (Groq bağlı değilken)
   ============================================================ */
const NUM_WORDS = { yarim: 0.5, ceyrek: 0.25, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
const stem = w => (w.length <= 4 ? w : w.slice(0, Math.max(4, w.length - 2)));
function foodTokens(f) {
  if (!f._tok) {
    const [main, paren = ''] = f.name.split('(');
    const words = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length >= 3);
    f._tok = { main: words(main), paren: words(paren) };
  }
  return f._tok;
}
// Miktar/ölçü kelimeleri eşleştirmede yok sayılır
const STOP_WORDS = new Set(['adet', 'tane', 'dilim', 'kase', 'kasik', 'kasigi', 'bardak', 'bardagi', 'porsiyon', 'tabak', 'avuc',
  'gram', 'buyuk', 'kucuk', 'orta', 'boy', 'yarim', 'ceyrek', 'tam', 'bir', 'iki', 'uc', 'dort', 'bes', 'alti', 'yedi', 'sekiz',
  'dokuz', 'bucuk', 'yemek', 'ince', 'belli', 'fincan', 'kupa', 'kutu', 'paket', 'top', 'biraz', 'kadar', 'tabagi']);
/** strict: yazılan anlamlı kelimelerden yemekte karşılığı olmayan her biri puan düşürür
 *  (ör. "lahana sarması" artık "yaprak sarma" ile eşleşmez). */
function matchScore(f, words, strict = false) {
  const t = foodTokens(f);
  const hit = tok => words.some(w => w.startsWith(stem(tok)));
  let score = 0, mainHits = 0;
  t.main.forEach(tok => { if (hit(tok)) { score += stem(tok).length * 2; mainHits++; } else score -= 3; });
  t.paren.forEach(tok => { if (hit(tok)) score += stem(tok).length; });
  if (strict) {
    const toks = t.main.concat(t.paren);
    words.forEach(w => { if (!toks.some(tok => w.startsWith(stem(tok)))) score -= 6; });
  }
  return mainHits ? score : -Infinity;
}
function bestFood(words) {
  let best = null, bestScore = 0;
  FOODS.forEach(f => { const s = matchScore(f, words, true); if (s > bestScore) { best = f; bestScore = s; } });
  return best;
}
function localParse(text) {
  const segs = text.split(/[,;\n+&]| ve | ile /i).map(s => s.trim()).filter(Boolean);
  return segs.map(seg => {
    let s = norm(seg);
    let qty = 1, grams = null;
    const g = s.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|gram|ml)\b/);
    if (g) { grams = num(g[1]); s = s.replace(g[0], ' '); }
    const n = s.match(/^\s*(\d+(?:[.,]\d+)?)/);
    if (n) { qty = num(n[1]); s = s.slice(n[0].length); }
    else { const w0 = s.trim().split(/\s+/)[0]; if (NUM_WORDS[w0] != null) { qty = NUM_WORDS[w0]; s = s.trim().slice(w0.length); } }
    if (/^\s*bucuk\b/.test(s)) { qty += 0.5; s = s.replace(/^\s*bucuk/, ''); }
    const words = s.split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP_WORDS.has(w));
    const f = bestFood(words);
    if (!f) return { id: uid(), name: seg, amount: 'veritabanında bulunamadı — kaloriyi gir', grams: 0, base: { kcal: 0, p: 0, c: 0, f: 0 }, kcal: 0, conf: '', unknown: true };
    const gr = grams ?? qty * f.g;
    const nut = portionNutrition(f, gr);
    return { id: uid(), name: f.name, amount: grams ? `${fmt(gr)} g` : `${String(qty).replace('.', ',')} × ${f.por}`, grams: gr, base: nut, kcal: nut.kcal, conf: 'yerel' };
  });
}
function refFoodsFor(text) {
  const words = norm(text).split(/[^a-z0-9]+/).filter(w => w.length >= 3);
  return FOODS.map(f => [f, matchScore(f, words)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x[0]);
}

/* ============================================================
   Groq ile tahmin
   ============================================================ */
const FOOD_PROMPT = `Sen deneyimli bir Türk diyetisyensin. Kullanıcının yediklerini kalemlere ayır ve her kalemin besin değerlerini tahmin et.
Kurallar:
- Türk mutfağındaki standart porsiyonları kullan (1 dilim ekmek ≈ 30 g, 1 kase çorba ≈ 250 g, 1 su bardağı ≈ 200 ml, 1 yemek kaşığı ≈ 15 g, 1 porsiyon ana yemek ≈ 200-250 g).
- Miktar belirtilmemişse 1 standart porsiyon varsay.
- Kullanıcı mesajındaki "Referans" listesinde aynı yemek varsa onun 100 g değerlerini kullan.
- Değerler yenmeye hazır hal içindir; pişirme yağını ve şekeri hesaba kat.
- Kalem adlarını Türkçe yaz. Yemek olmayan şeyleri atla.
Yalnızca şu biçimde JSON döndür:
{"items":[{"name":"ad","amount":"miktar açıklaması","grams":0,"kcal":0,"protein":0,"carb":0,"fat":0,"confidence":"yüksek|orta|düşük"}],"note":"gerekirse tek cümlelik not, yoksa boş"}`;

function normalizeAiItems(items) {
  if (!Array.isArray(items)) throw new Error('Yapay zekâ yemek listesi döndürmedi, tekrar dene.');
  return items.filter(i => i && i.name).map(i => {
    const base = { kcal: pos(i.kcal), p: pos(i.protein), c: pos(i.carb), f: pos(i.fat) };
    return { id: uid(), name: String(i.name).slice(0, 80), amount: String(i.amount || '').slice(0, 80), grams: pos(i.grams), base, kcal: base.kcal, conf: String(i.confidence || '').toLowerCase() };
  });
}

async function ensureGroq() {
  if (!settings.groqKey) throw new Error('Groq anahtarı yok.');
  if (!settings.model) await connectGroq();
  if (!settings.model) throw new Error('Kullanılabilir Groq modeli bulunamadı. Ayarlar\'dan kontrol et.');
}

async function connectGroq() {
  const list = await groqModels(settings.groqKey);
  settings.models = list;
  if (!list.includes(settings.model)) settings.model = groqPick(list, GROQ_TEXT_PREF, id => !/vision|scout/.test(id));
  if (!list.includes(settings.visionModel)) settings.visionModel = groqPick(list, GROQ_VISION_PREF, id => /vision|llama-4/.test(id));
  saveSettings();
  return list;
}

async function aiEstimateText(text) {
  await ensureGroq();
  const refs = refFoodsFor(text).map(f => `${f.name}: ${f.kcal} kcal, P ${f.p} g, K ${f.c} g, Y ${f.f} g (${f.por} ≈ ${f.g} g)`).join('\n');
  const out = await groqJSON(settings.groqKey, settings.model, [
    { role: 'system', content: FOOD_PROMPT },
    { role: 'user', content: `Yediklerim: ${text}\n\nReferans (100 g başına):\n${refs || '—'}` },
  ]);
  return { items: normalizeAiItems(out.items), note: out.note || '' };
}

async function aiEstimatePhoto(dataUrl, hint) {
  await ensureGroq();
  if (!settings.visionModel) throw new Error('Hesabında görsel tanıyabilen bir Groq modeli bulunamadı.');
  const out = await groqJSON(settings.groqKey, settings.visionModel, [
    { role: 'user', content: [
      { type: 'text', text: `${FOOD_PROMPT}\n\nBu fotoğraftaki yemekleri tanı; porsiyonları tabak, kaşık gibi görsel ipuçlarından tahmin et.${hint ? `\nKullanıcının notu: ${hint}` : ''}` },
      { type: 'image_url', image_url: { url: dataUrl } },
    ] },
  ]);
  return { items: normalizeAiItems(out.items), note: out.note || '' };
}

function resizeImage(file, max = 1024) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Fotoğraf okunamadı.')); };
    img.src = url;
  });
}

/* ============================================================
   Grafikler
   ============================================================ */
function chartWidth() { return Math.round(clamp((app.clientWidth || 360) - (isDesktop() ? 120 : 40), 300, 640)); }

function intakeChart(dates) {
  const W = chartWidth(), H = 220, L = 40, R = 6, T = 12, B = 26;
  const data = dates.map(d => { const t = dayTotals(getDay(d)); return { d, kcal: t.kcal, burn: t.burn, target: metrics(d).tdee + t.burn }; });
  const max = Math.max(1, ...data.map(x => Math.max(x.kcal, x.target))) * 1.1;
  const bw = (W - L - R) / data.length;
  const y = v => T + (H - T - B) * (1 - v / max);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Son günlerde alınan kalori">`;
  [0, 0.5, 1].forEach(k => { const v = max * k / 1.1; s += `<line class="ch-grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ch-label" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`; });
  data.forEach((x, i) => {
    const x0 = L + i * bw;
    if (x.kcal > 0) s += `<rect class="ch-bar ${x.kcal > x.target ? 'over' : ''}" x="${x0 + bw * 0.16}" y="${y(x.kcal)}" width="${bw * 0.68}" height="${y(0) - y(x.kcal)}" rx="${Math.min(5, bw * 0.2)}"><title>${prettyDate(x.d, { day: 'numeric', month: 'short' })}: ${fmt(x.kcal)} kcal alındı, gereken ${fmt(x.target)} kcal, açık ${signed(x.target - x.kcal)} kcal</title></rect>`;
    s += `<line class="ch-target" x1="${x0 + bw * 0.08}" x2="${x0 + bw * 0.92}" y1="${y(x.target)}" y2="${y(x.target)}" stroke-width="2" stroke-dasharray="3 3"/>`;
    s += `<text class="ch-label" x="${x0 + bw / 2}" y="${H - 8}" text-anchor="middle">${new Date(x.d + 'T12:00:00').getDate()}</text>`;
  });
  return s + '</svg>';
}

function weightChart() {
  const ws = state.weights;
  if (ws.length < 2) return '<div class="empty-box"><div class="big">⚖️</div>Grafik için en az iki farklı günde kilo kaydı gerekiyor.</div>';
  const W = chartWidth(), H = 210, L = 40, R = 8, T = 16, B = 26;
  const target = state.profile.targetWeight;
  const vals = ws.map(w => w.kg).concat([target]);
  const min = Math.min(...vals) - 1, max = Math.max(...vals) + 1;
  const t0 = new Date(ws[0].date).getTime(), t1 = new Date(ws[ws.length - 1].date).getTime();
  const x = d => L + (W - L - R) * ((new Date(d).getTime() - t0) / Math.max(1, t1 - t0));
  const y = v => T + (H - T - B) * (1 - (v - min) / (max - min));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Kilo değişimi">`;
  for (let k = 0; k <= 3; k++) { const v = min + (max - min) * k / 3; s += `<line class="ch-grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ch-label" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt1(v)}</text>`; }
  s += `<line class="ch-goal" x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}" stroke-dasharray="6 4" stroke-width="1.5"/><text class="ch-goal-label" x="${W - R}" y="${y(target) - 6}" text-anchor="end">Hedef ${fmt1(target)} kg</text>`;
  const pts = ws.map(w => `${x(w.date)},${y(w.kg)}`);
  s += `<polygon class="ch-area" points="${x(ws[0].date)},${y(min)} ${pts.join(' ')} ${x(ws[ws.length - 1].date)},${y(min)}"/>`;
  s += `<polyline class="ch-line" stroke-width="2.5" points="${pts.join(' ')}"/>`;
  ws.forEach(w => { s += `<circle class="ch-dot" cx="${x(w.date)}" cy="${y(w.kg)}" r="4"><title>${prettyDate(w.date, { day: 'numeric', month: 'short' })}: ${fmt1(w.kg)} kg</title></circle>`; });
  s += `<text class="ch-label" x="${L}" y="${H - 8}">${prettyDate(ws[0].date, { day: 'numeric', month: 'short' })}</text><text class="ch-label" x="${W - R}" y="${H - 8}" text-anchor="end">${prettyDate(ws[ws.length - 1].date, { day: 'numeric', month: 'short' })}</text>`;
  return s + '</svg>';
}

/* ============================================================
   Görünümler
   ============================================================ */
const app = document.getElementById('app');

function render() {
  const hasProfile = !!state.profile;
  if (!hasProfile && ui.tab !== 'settings') ui.tab = 'profile';
  const navHtml = NAV.map(n => `<button data-action="tab" data-tab="${n.id}" class="${ui.tab === n.id ? 'active' : ''}" ${!hasProfile && !['profile', 'settings'].includes(n.id) ? 'disabled' : ''}>${n.icon}<span>${n.label}</span></button>`).join('');
  document.getElementById('topnav').innerHTML = navHtml;
  document.getElementById('bottomnav').innerHTML = navHtml;
  document.getElementById('datenav').classList.toggle('hidden', !(hasProfile && ui.tab === 'today'));
  document.getElementById('dateText').textContent = relDate(ui.date);
  document.getElementById('datePick').value = ui.date;
  document.getElementById('fab').classList.toggle('hidden', !(hasProfile && ui.tab === 'today'));
  const pb = document.getElementById('personBtn');
  pb.classList.toggle('hidden', !people.list.length);
  const pname = state.profile?.name || 'Yeni kişi';
  pb.innerHTML = `<span class="avatar" style="background:${avatarColor(people.active)}">${esc(initial(state.profile?.name || '+'))}</span><span class="pname">${esc(pname)}</span>`;

  if (ui.tab === 'today') app.innerHTML = viewToday();
  else if (ui.tab === 'settings') app.innerHTML = viewSettings();
  else app.innerHTML = viewProfile();
}

/* ---------- Günlük ---------- */
function viewToday() {
  const m = metrics(), day = getDay(ui.date), t = dayTotals(day), pd = progressData();
  const slot = (n, html) => `<div class="slot" style="order:${n}">${html}</div>`;
  // Mobilde tek sütun ve "order" sırası: özet → öğünler → sonuçlar → hedef → aktivite → su → kilo → tahmin → grafikler → geçmiş
  return `<div class="layout today">
    <div class="col-main">
      ${slot(1, heroHtml(m, t))}
      ${slot(2, mealsHtml(m, day))}
      ${slot(3, resultsHtml(m, day, t))}
      ${slot(4, journeyHtml(pd))}
      ${slot(9, chartsHtml(pd))}
    </div>
    <div class="col-side">
      ${slot(5, activityHtml(m, day, t))}
      ${slot(6, waterHtml(m, day))}
      ${slot(7, weightHtml(m))}
      ${slot(8, projectionHtml(pd))}
      ${slot(10, historyHtml(pd))}
    </div>
  </div>`;
}

function heroHtml(m, t) {
  // Kalori hedefi yok: ölçüt "alman gereken" (metabolizma + egzersiz) ile aldığın arasındaki açık; hedef kilo.
  const p = state.profile, need = m.tdee + t.burn, deficit = need - t.kcal, over = deficit < 0;
  const hasFood = getDay(ui.date).foods.length > 0;
  const size = isDesktop() ? 176 : 156, r = size / 2 - 11, c = 2 * Math.PI * r;
  const pct = clamp(t.kcal / need, 0, 1);
  const leftKg = m.w - p.targetWeight;
  const kc = t.kcal || 1;
  const macro = (name, val, frac) => `<div><div class="hm-label"><span>${name}</span></div>
    <div class="hm-bar"><div style="width:${clamp(frac * 100, 0, 100)}%"></div></div>
    <div class="hm-val">${val}</div></div>`;
  return `<section class="hero ${hasFood && over ? 'over' : ''}">
    <div class="hero-top">
      <div><div class="hello">Merhaba ${esc(p.name)} 👋</div><div class="hero-date">${prettyDate(ui.date)}</div></div>
      <div class="hero-pill">🎯 ${fmt1(p.targetWeight)} kg${Math.abs(leftKg) >= 0.05 ? ` · ${fmt1(Math.abs(leftKg))} kg kaldı` : ''}</div>
    </div>
    <div class="hero-main">
      <div class="hero-stat"><span>Aldığın</span><b>${fmt(t.kcal)}</b><small>kcal</small></div>
      <div class="ring" style="width:${size}px;height:${size}px">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="13"/>
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"
            stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
        </svg>
        <div class="ring-center">${hasFood
          ? `<b>${fmt(Math.abs(deficit))}</b><span>${over ? 'kcal fazla' : 'kcal açık'}</span><span class="ring-sub">≈ ${fmt(Math.abs(deficit) / KCAL_PER_KG * 1000)} g yağ</span>`
          : '<b>—</b><span>yemek ekleyince<br>açık hesaplanır</span>'}</div>
      </div>
      <div class="hero-stat"><span>Gereken</span><b>${fmt(need)}</b><small>kcal${t.burn ? ` · egzersiz +${fmt(t.burn)}` : ''}</small></div>
    </div>
    <div class="hero-macros">
      ${macro('Protein', `${fmt(t.p)}<small> / ${fmt(m.proteinG)} g</small>`, t.p / m.proteinG)}
      ${macro('Karbonhidrat', `${fmt(t.c)} g<small> · %${fmt(t.c * 4 / kc * 100)}</small>`, t.c * 4 / kc)}
      ${macro('Yağ', `${fmt(t.f)} g<small> · %${fmt(t.f * 9 / kc * 100)}</small>`, t.f * 9 / kc)}
    </div>
  </section>`;
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const MEAL_PH = {
  kahvalti: 'Ne yedin? ör. 2 yumurta, 1 dilim peynir, 5 zeytin',
  ogle: 'Ne yedin? ör. 1 kase mercimek çorbası, tavuk dürüm',
  ara: 'Ne yedin? ör. 1 elma, 1 avuç badem',
  aksam: 'Ne yedin? ör. kuru fasulye, pilav, ayran',
};

function mealsHtml(m, day) {
  const total = day.foods.reduce((s, f) => s + f.kcal, 0);
  return `<section class="card">
    <div class="card-head"><h3>Öğünler</h3><span class="badge">${fmt(total)} kcal</span></div>
    <div class="meals">${MEALS.map(meal => mealHtml(meal, m, day)).join('')}</div>
    ${settings.groqKey ? '' : `<div class="tip warn" style="margin:12px 0 0">⚠️ <b>Yapay zekâ bu cihazda bağlı değil.</b> Şu an sadece uygulamadaki ~110 yemeklik listeden hesaplanıyor. Her yemeği bulması için <a href="#" data-action="tab" data-tab="settings">Ayarlar'dan Groq anahtarını gir</a> (her cihaz ve tarayıcıda bir kez).</div>`}
    <p class="muted small" style="margin:12px 2px 0">${settings.groqKey ? '✨ Yazdıkların yapay zekâ (Groq) ile hesaplanır. ' : ''}Enter'a basınca öğüne eklenir. Bir kaloriyi düzeltmek için üstüne dokun.</p>
  </section>`;
}

function mealHtml(meal, m, day) {
  const items = day.foods.filter(f => f.meal === meal.id);
  const sum = items.reduce((s, f) => s + f.kcal, 0);
  const s = ui.mi[meal.id];
  return `<div class="meal" id="meal-${meal.id}">
    <div class="meal-head">
      <span class="meal-icon">${meal.icon}</span>
      <div class="grow"><div class="meal-title">${meal.name}</div>${items.length ? `<div class="muted small">${items.length} kalem</div>` : ''}</div>
      <div class="meal-total"><b>${fmt(sum)}</b> <span class="pend" id="pend-${meal.id}">${pendingBadge(meal.id)}</span><small>kcal</small></div>
    </div>
    ${items.length ? `<div class="entries">${items.map(f => `<div class="entry">
      <div class="grow"><div class="entry-name">${f.src === 'ai' ? '<span title="Yapay zekâ tahmini">✨</span> ' : ''}${esc(f.name)}</div>
        <div class="muted small">${f.amount ? esc(f.amount) + ' · ' : ''}P ${fmt(f.p)} · K ${fmt(f.c)} · Y ${fmt(f.f)}</div></div>
      <button class="entry-kcal" data-action="editKcal" data-id="${f.id}" title="Kaloriyi düzelt">${fmt(f.kcal)}</button>
      <button class="icon-btn sm" data-action="delFood" data-id="${f.id}" aria-label="Sil">✕</button></div>`).join('')}</div>` : ''}
    <div class="meal-input">
      <input type="text" id="in-${meal.id}" data-meal-input="${meal.id}" placeholder="${MEAL_PH[meal.id]}" value="${esc(s?.text || '')}" autocomplete="off" enterkeyhint="done" aria-label="${meal.name}: ne yedin?">
      ${SR ? `<button class="icon-btn round ${ui.listeningMeal === meal.id ? 'recording' : ''}" data-action="mic" data-meal="${meal.id}" title="Sesle söyle" aria-label="Sesle söyle">${ICON.mic}</button>` : ''}
      ${settings.groqKey && settings.visionModel ? `<label class="icon-btn round" title="Fotoğraftan hesapla" aria-label="Fotoğraftan hesapla">${ICON.camera}<input type="file" accept="image/*" data-photo-meal="${meal.id}" hidden></label>` : ''}
    </div>
    <div id="prev-${meal.id}">${mealPreviewHtml(meal.id)}</div>
  </div>`;
}

function previewTotal(s) { return (s?.items || []).reduce((a, i) => a + i.kcal, 0); }
function pendingBadge(mealId) { const t = previewTotal(ui.mi[mealId]); return t > 0 ? `+${fmt(t)}` : ''; }

function mealPreviewHtml(mealId) {
  const s = ui.mi[mealId];
  if (!s || (!s.items && !s.busy && !s.error)) return '';
  const items = s.items || [];
  return `<div class="mp">
    ${s.photo ? `<img class="mp-photo" src="${s.photo}" alt="Yemek fotoğrafı">` : ''}
    ${items.length ? `<div class="mp-chips">${items.map((it, i) => `<span class="mp-chip ${it.unknown ? 'unknown' : ''}">${esc(it.name)}${it.amount && !it.unknown ? ` <small>${esc(it.amount)}</small>` : ''} <b>${it.unknown ? (s.busy ? '…' : '?') : fmt(it.kcal)}</b><button data-action="chipRemove" data-meal="${mealId}" data-idx="${i}" aria-label="Çıkar">×</button></span>`).join('')}</div>` : ''}
    <div class="mp-foot">
      <span class="mp-total">≈ <b>${fmt(previewTotal(s))}</b> kcal</span>
      <span class="mp-src">${s.busy ? '<span class="spinner dark"></span> AI hesaplıyor…' : s.source === 'ai' ? '✨ AI tahmini' : 'listeden tahmin'}</span>
      <button class="btn primary btn-sm" data-action="mealCommit" data-meal="${mealId}">Ekle ↵</button>
    </div>
    ${s.error ? `<div class="mp-err">${esc(s.error)} Listeden tahmin gösteriliyor.</div>` : ''}
    ${!s.busy && items.some(i => i.unknown) ? (settings.groqKey
      ? '<div class="mp-err" style="color:var(--orange)">“?” işaretli kalemler bulunamadı ve eklenmeyecek. Daha açık yazmayı dene (ör. “1 porsiyon karnıyarık”).</div>'
      : '<div class="mp-err" style="color:var(--orange)">“?” işaretli yemekler uygulamanın listesinde yok. Yapay zekâ ile bulunması için <a href="#" data-action="tab" data-tab="settings">Ayarlar\'dan Groq\'u bağla</a>.</div>') : ''}
  </div>`;
}

function updateMealPreview(mealId) {
  const el = document.getElementById('prev-' + mealId);
  if (el) el.innerHTML = mealPreviewHtml(mealId);
  const b = document.getElementById('pend-' + mealId);
  if (b) b.textContent = pendingBadge(mealId);
}

function activityHtml(m, day, t) {
  return `<section class="card">
    <div class="card-head"><div><h3>Yürüyüş ve aktivite</h3><p class="muted small">${t.minutes ? `${fmt(t.minutes)} dk · ${fmt(t.burn)} kcal net` : 'Açığına net kalori olarak eklenir'}</p></div>
      <button class="btn btn-sm" data-action="openAct">+ Ekle</button></div>
    ${day.acts.length ? day.acts.map(a => `<div class="act-entry"><span class="act-ic">${actIcon(a)}</span>
      <div class="grow"><div style="font-weight:600">${esc(a.name)}</div><div class="muted small">${fmt(a.minutes)} dk${a.steps ? ` · ${fmt(a.steps)} adım` : ''}${a.km ? ` · ${fmt1(a.km)} km` : ''} · brüt ${fmt(a.gross)} kcal</div></div>
      <span class="entry-kcal">${fmt(a.kcal)} kcal</span><button class="icon-btn sm" data-action="delAct" data-id="${a.id}" aria-label="Sil">✕</button></div>`).join('')
    : `<div class="empty-box"><div class="big">🚶</div>Bugün yürüdün mü? 30 dk tempolu yürüyüş ≈ <b>${fmt(activityKcal(4.3, m.w, 30).net)} kcal</b></div>`}
  </section>`;
}

function waterHtml(m, day) {
  const goal = Math.max(6, Math.round(m.waterL / 0.25));
  const n = day.water || 0;
  return `<section class="card">
    <div class="card-head"><div><h3>💧 Su</h3><p class="muted small">${n} / ${goal} bardak · ${fmt1(n * 0.25)} / ${fmt1(m.waterL)} L</p></div>
      ${n ? '<button class="icon-btn sm" data-action="water" data-n="-1" aria-label="Bir bardak çıkar">−</button>' : ''}</div>
    <div class="cups">${Array.from({ length: goal }, (_, i) => `<button class="cup ${i < n ? 'full' : ''}" data-action="water" data-set="${i + 1}" aria-label="${i + 1}. bardak"></button>`).join('')}</div>
  </section>`;
}

function weightHtml(m) {
  const p = state.profile, diff = m.w - p.startWeight;
  const rec = state.weights.find(w => w.date === ui.date);
  return `<section class="card">
    <div class="card-head"><h3>⚖️ Kilo</h3><button class="btn btn-sm" data-action="openWeight">${rec ? 'Güncelle' : 'Kilo gir'}</button></div>
    <div class="weight-big">${fmt1(m.w)} <small>kg</small></div>
    <div class="muted small">Başlangıçtan ${signed(diff, fmt1)} kg · hedefe ${fmt1(Math.abs(m.w - p.targetWeight))} kg · VKİ ${fmt1(m.bmi)}</div>
  </section>`;
}

/* ---------- İlerleme ---------- */
/** Günün sonucu. Hiç yemek girilmemişse "0 kcal yedim" varsayılmaz: açık gösterilmez, tahmin plana göre yapılır. */
function resultsHtml(m, day, t) {
  const hasFood = day.foods.length > 0;
  const isToday = ui.date === todayStr();
  const need = m.tdee + t.burn;              // bugün harcanan = kiloyu korumak için alınması gereken
  const deficit = need - t.kcal;
  const basis = hasFood ? deficit : m.plannedDeficit;
  const wk = Math.abs(basis * 7 / KCAL_PER_KG), mo = Math.abs(basis * 30 / KCAL_PER_KG);
  const verb = basis >= 0 ? 'verirsin' : 'alırsın';
  const headline = hasFood
    ? `${isToday ? 'Bugünkü' : 'Bu günkü'} gibi devam edersen <b>haftada ${fmt2(wk)} kg</b>, <b>ayda ${fmt1(mo)} kg</b> ${verb}.`
    : `Henüz yemek girmedin. Planına uyarsan (günde ${fmt(m.plannedDeficit)} kcal açık) <b>haftada ${fmt2(wk)} kg</b>, <b>ayda ${fmt1(mo)} kg</b> ${verb}.`;
  const fatG = Math.abs(deficit) / KCAL_PER_KG * 1000;
  const cls = !hasFood ? '' : deficit < 0 ? 'bad' : 'good';
  return `<section class="card">
    <div class="card-head"><h3>📊 ${isToday ? 'Bugünün' : 'Günün'} sonucu</h3></div>
    <div class="headline ${basis >= 0 ? 'good' : 'bad'}">${basis >= 0 ? '📉' : '📈'} ${headline}</div>
    <div class="kpis k3" style="margin-top:12px">
      <div class="kpi"><div class="l">⚡ Alman gereken kalori</div><div class="v">${fmt(need)} <small>kcal</small></div>
        <div class="h">Kilonu korumak için. Metabolizman ${fmt(m.tdee)}${t.burn ? ` + egzersiz ${fmt(t.burn)}` : ''}</div></div>
      <div class="kpi"><div class="l">🍽️ Aldığın kalori</div><div class="v">${fmt(t.kcal)} <small>kcal</small></div>
        <div class="h">${hasFood ? `Gerekenin %${fmt(t.kcal / need * 100)} kadarı` : 'Henüz yemek girilmedi'}</div></div>
      <div class="kpi ${cls}"><div class="l">🔥 Kalori açığı</div><div class="v">${hasFood ? `${signed(deficit)} <small>kcal</small>` : '—'}</div>
        <div class="h">${hasFood ? `${fmt(need)} gereken − ${fmt(t.kcal)} alınan` : 'Yemek ekleyince hesaplanır'}</div></div>
      <div class="kpi ${cls}"><div class="l">⚖️ ${!hasFood || deficit >= 0 ? 'Bugün yaktığın yağ' : 'Bugün depoladığın yağ'}</div><div class="v">${hasFood ? `${fmt(fatG)} <small>g</small>` : '—'}</div>
        <div class="h">${hasFood ? `Açığın kilo karşılığı (${fmt2(fatG / 1000)} kg)` : 'Açık ÷ 7700'}</div></div>
      <div class="kpi"><div class="l">📅 Bu hızla 1 haftada</div><div class="v ${basis >= 0 ? 'pos' : 'neg'}">${fmt2(wk)} <small>kg ${verb}</small></div>
        <div class="h">${hasFood ? 'bu günkü açıkla' : 'plana göre'}</div></div>
      <div class="kpi"><div class="l">🗓️ Bu hızla 1 ayda</div><div class="v ${basis >= 0 ? 'pos' : 'neg'}">${fmt1(mo)} <small>kg ${verb}</small></div>
        <div class="h">${hasFood ? 'bu günkü açıkla' : 'plana göre'}</div></div>
    </div>
    ${hasFood && isToday && new Date().getHours() < 20 ? '<p class="muted small" style="margin:10px 2px 0">Gün henüz bitmedi: akşam yemeğini ekledikçe açık küçülür ve gerçek değerine oturur.</p>' : ''}
  </section>`;
}

/** Tahmini varış, gerçekleşen günlük açıkların ortalamasıyla hesaplanır (plan kullanılmaz).
 *  Biten günler varsa son 7'sinin ortalaması; yalnızca bugün kayıtlıysa bugünkü açık. */
function progressData() {
  const p = state.profile, today = todayStr(), m = metrics(today), st = overallStats();
  const startW = p.startWeight, curW = m.w, target = p.targetWeight;
  const total = startW - target;
  const pct = total !== 0 ? clamp((startW - curW) / total * 100, 0, 100) : 100;
  const leftKg = curW - target;
  const todayLogged = st.dates.includes(today);
  let rate = null, rateLabel = '';
  if (st.avg7 != null) { rate = st.avg7; rateLabel = `son ${st.completedCount} günde gerçekleşen ortalama açık`; }
  else if (todayLogged) { rate = dayDeficit(today); rateLabel = 'bugün oluşan açık (gün bitince netleşir)'; }
  let eta;
  if (Math.abs(leftKg) < 0.05) eta = 'Hedefe ulaştın 🎉';
  else if (rate == null) eta = 'Yemek girdikçe hesaplanacak';
  else if (leftKg > 0 && rate > 0) { const d = Math.ceil(leftKg * KCAL_PER_KG / rate); eta = `~${fmt(d)} gün · ${prettyDate(addDays(today, d), { day: 'numeric', month: 'long', year: 'numeric' })}`; }
  else if (leftKg > 0) eta = 'Şu anki açıkla hedefe yaklaşılmıyor';
  else eta = '—';
  return { p, today, m, st, startW, curW, target, pct, leftKg, rate, rateLabel, eta, estKg: st.deficit / KCAL_PER_KG };
}

function journeyHtml(d) {
  const { st } = d;
  return `<section class="card goal-card">
    <div class="card-head"><h3>🎯 Hedefe yolculuk</h3><span class="badge">${d.leftKg > 0 ? `${fmt1(d.leftKg)} kg kaldı` : 'Hedefte'}</span></div>
    <div class="pct">%${fmt(d.pct)}</div>
    <div class="goal-bar"><div style="width:${d.pct}%"></div></div>
    <div class="goal-legend"><span>Başlangıç ${fmt1(d.startW)} kg</span><span>Şu an ${fmt1(d.curW)} kg</span><span>Hedef ${fmt1(d.target)} kg</span></div>
    <div class="tip" style="margin:12px 0">Tahmini varış: <b>${d.eta}</b>${d.rate != null ? `<br><span class="small muted">${d.rateLabel}: ${signed(d.rate)} kcal/gün</span>` : ''}</div>
    <div class="kpis k3">
      <div class="kpi"><div class="l">📒 Takip edilen gün</div><div class="v">${st.dates.length}</div></div>
      <div class="kpi"><div class="l">🍽️ Toplam alınan</div><div class="v">${fmt(st.intake)} <small>kcal</small></div></div>
      <div class="kpi"><div class="l">🚶 Toplam yakılan</div><div class="v">${fmt(st.burn)} <small>kcal</small></div></div>
      <div class="kpi ${st.dates.length ? (st.deficit >= 0 ? 'good' : 'bad') : ''}"><div class="l">🔥 Toplam açık</div><div class="v">${signed(st.deficit)} <small>kcal</small></div></div>
      <div class="kpi ${st.dates.length ? (d.estKg >= 0 ? 'good' : 'bad') : ''}"><div class="l">📉 Açığa göre kayıp</div><div class="v">${fmt2(d.estKg)} <small>kg</small></div><div class="h">toplam açık ÷ 7700</div></div>
      ${(() => { const ws = state.weights, last = ws[ws.length - 1];
        return ws.length < 2
          ? `<div class="kpi"><div class="l">⚖️ Tartıya göre değişim</div><div class="v">—</div><div class="h">Tartıldığın günlerde kilonu gir (haftada 1–2 kez yeter); ilk tartıyla farkı burada görürsün.</div></div>`
          : `<div class="kpi ${d.curW <= d.startW ? 'good' : 'bad'}"><div class="l">⚖️ Tartıya göre değişim</div><div class="v">${signed(d.curW - d.startW, fmt1)} <small>kg</small></div><div class="h">${fmt1(d.startW)} → ${fmt1(d.curW)} kg · son tartı ${prettyDate(last.date, { day: 'numeric', month: 'short' })}</div></div>`; })()}
    </div>
  </section>`;
}

function projectionHtml(d) {
  const { st, m, curW, today } = d;
  const todayHasFood = getDay(today).foods.length > 0;
  const row = (label, x) => `<tr><td>${label}</td><td>${signed(x)}</td><td class="${x >= 0 ? 'pos' : 'neg'}">${signed(-x * 7 / KCAL_PER_KG, fmt2)}</td><td class="${x >= 0 ? 'pos' : 'neg'}">${signed(-x * 30 / KCAL_PER_KG, fmt1)}</td><td>${fmt1(curW - x * 30 / KCAL_PER_KG)}</td></tr>`;
  return `<section class="card"><h3 style="margin-bottom:8px">📈 Bu hızla gidersem?</h3>
    <div class="table-wrap"><table><thead><tr><th>Senaryo</th><th>Açık</th><th>1 hafta</th><th>1 ay</th><th>1 ay sonra</th></tr></thead><tbody>
      ${todayHasFood ? row('Bugünkü gidişat', dayDeficit(today)) : ''}
      ${st.avg7 != null ? row(`Son ${st.completedCount} gün`, st.avg7) : ''}
      ${row('Plan', m.plannedDeficit)}
    </tbody></table></div>
    <p class="muted small" style="margin:8px 0 0">Açık kcal, diğerleri kg. Yemek girilmeyen günler hesaba katılmaz.</p></section>`;
}

function chartsHtml(d) {
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(d.today, i - 13));
  return `<div class="stack-16">
    <section class="card"><h3 style="margin-bottom:10px">Son 14 gün — alınan kalori</h3>${intakeChart(last14)}
      <div class="legend"><span><i style="background:var(--brand)"></i>gerekenin altında (açık)</span><span><i style="background:var(--orange)"></i>gerekenin üstünde</span><span>- - - alman gereken</span></div></section>
    <section class="card"><h3 style="margin-bottom:10px">Kilo değişimi</h3>${weightChart()}</section>
  </div>`;
}

function historyHtml(d) {
  const hist = d.st.dates.slice().reverse().slice(0, 30);
  return `<section class="card"><h3 style="margin-bottom:8px">🗂️ Geçmiş günler</h3>
    ${hist.length ? `<div class="table-wrap"><table><thead><tr><th>Tarih</th><th>Gereken</th><th>Alınan</th><th>Yakılan</th><th>Açık</th></tr></thead><tbody>
      ${hist.map(x => { const t = dayTotals(getDay(x)), def = dayDeficit(x);
        return `<tr><td><a href="#" data-action="goDate" data-date="${x}">${prettyDate(x, { day: 'numeric', month: 'short', weekday: 'short' })}</a></td><td>${fmt(metrics(x).tdee)}</td><td>${fmt(t.kcal)}</td><td>${fmt(t.burn)}</td><td class="${def >= 0 ? 'pos' : 'neg'}">${signed(def)}</td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="muted small" style="margin:8px 0 0">Değerler kcal'dir. <b>Gereken:</b> metabolizmanın o günkü kilona göre ihtiyacı. <b>Açık</b> = gereken + yakılan − alınan. Güne dokunarak o günü açabilirsin.</p>` : '<div class="empty-box"><div class="big">📒</div>Henüz kayıtlı gün yok.</div>'}
  </section>`;
}

/* ---------- Profil ---------- */
function profileForm() {
  const p = state.profile || { name: '', surname: '', age: '', sex: 'm', height: '', weight: '', targetWeight: '', activity: 1.2, deficit: 500 };
  const w = state.profile ? Math.round(weightOn(todayStr()) * 10) / 10 : p.weight;
  return `<form id="profileForm">
    <div class="form-grid">
      <label class="field">Ad<input name="name" required value="${esc(p.name)}" autocomplete="given-name"></label>
      <label class="field">Soyad<input name="surname" value="${esc(p.surname)}" autocomplete="family-name"></label>
      <label class="field">Yaş<input name="age" type="number" inputmode="numeric" min="14" max="100" required value="${p.age}"></label>
      <label class="field">Cinsiyet<select name="sex"><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Erkek</option><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Kadın</option></select></label>
      <label class="field">Boy (cm)<input name="height" type="number" inputmode="numeric" min="120" max="230" required value="${p.height}"></label>
      <label class="field">Kilo (kg)<input name="weight" type="number" inputmode="decimal" step="0.1" min="30" max="300" required value="${w}"></label>
      <label class="field">Hedef kilo (kg)<input name="targetWeight" type="number" inputmode="decimal" step="0.1" min="30" max="300" required value="${p.targetWeight}"></label>
      <label class="field">Günlük kalori açığı<select name="deficit">${PACES.map(a => `<option value="${a.v}" ${+p.deficit === a.v ? 'selected' : ''}>${a.n}</option>`).join('')}</select></label>
      <label class="field full">Hareket düzeyi<select name="activity">${ACTIVITY_LEVELS.map(a => `<option value="${a.v}" ${+p.activity === a.v ? 'selected' : ''}>${a.n} (×${String(a.v).replace('.', ',')})</option>`).join('')}</select></label>
    </div>
    <p class="muted small">Yürüyüşlerini uygulamaya ayrıca gireceksen “Hareketsiz” seç; böylece aynı hareket iki kez sayılmaz.</p>
    <button class="btn primary block" type="submit">${state.profile ? 'Kaydet' : 'Hesapla ve başla →'}</button>
  </form>`;
}

function viewProfile() {
  if (!state.profile) {
    const adding = people.list.length > 0;
    return `<div class="welcome">
      <div class="welcome-hero"><div class="logo">${adding ? '👤' : '🥗'}</div><h2>${adding ? 'Yeni kişi ekle' : "Kalori Takip'e hoş geldin"}</h2>
        <p>${adding ? 'Bu kişinin öğünleri, kilosu ve hedefleri diğerlerinden ayrı tutulur.' : 'Bilgilerini gir; bazal metabolizman, günlük harcaman ve sana özel kalori hedefin anında hesaplansın.'}</p>
        ${adding ? '<button class="btn ghost" data-action="cancelAdd" style="margin-top:8px">← Vazgeç</button>' : ''}</div>
      <div class="features"><div><b>🔥</b>BMR &amp; TDEE</div><div><b>✨</b>Yapay zekâ ile kalori</div><div><b>📈</b>Hedef takibi</div></div>
      <section class="card">${profileForm()}</section></div>`;
  }
  const p = state.profile, m = metrics(todayStr());
  const met = (ic, label, value, desc, cls = '') => `<div class="metric ${cls}"><div class="ic">${ic}</div><div class="label">${label}</div><div class="value">${value}</div><div class="desc">${desc}</div></div>`;
  const bmiPos = clamp((m.bmi - 15) / (40 - 15) * 100, 0, 100);
  const weeks = m.plannedDeficit > 0 ? Math.abs(m.w - p.targetWeight) * KCAL_PER_KG / m.plannedDeficit / 7 : null;
  return `<div class="page-head"><h2>${esc(p.name)} ${esc(p.surname)}</h2><p>${p.age} yaş · ${p.sex === 'm' ? 'Erkek' : 'Kadın'} · ${p.height} cm · ${fmt1(m.w)} kg</p></div>
  <div class="layout">
    <div class="col-main">
      <section class="card">
        <div class="card-head"><h3>Vücut kitle indeksi</h3><span class="badge">${m.bmiClass[0]}</span></div>
        <div style="font-size:34px;font-weight:800;letter-spacing:-.03em">${fmt1(m.bmi)}</div>
        <div class="bmi-scale"><i style="left:${bmiPos}%"></i></div>
        <div class="goal-legend"><span>Zayıf</span><span>Normal</span><span>Fazla</span><span>Obez</span></div>
        <p class="muted small" style="margin:8px 0 0">Boyuna göre sağlıklı kilo aralığın <b>${fmt1(m.idealMin)}–${fmt1(m.idealMax)} kg</b>.</p>
      </section>
      <section class="card"><h3 style="margin-bottom:12px">Senin için hesaplananlar</h3>
        <div class="metrics">
          ${met('🎯', 'Hedef kilo', `${fmt1(p.targetWeight)} kg`, `Şu an ${fmt1(m.w)} kg · ${fmt1(Math.abs(m.w - p.targetWeight))} kg kaldı.`, 'hl')}
          ${met('📉', 'Planladığın günlük açık', `${fmt(m.plannedDeficit)} kcal`, `Bu açıkla haftada ~${fmt2(m.plannedDeficit * 7 / KCAL_PER_KG)} kg. Sınır değil; yalnızca yemek girilmeyen günlerde tahmin için kullanılır.`)}
          ${met('🔥', 'Bazal metabolizma (BMR)', `${fmt(m.bmr)} kcal`, 'Hiç hareket etmeden yaktığın kalori (Mifflin-St Jeor).')}
          ${met('⚡', 'Günlük harcama (TDEE)', `${fmt(m.tdee)} kcal`, `BMR × ${String(p.activity).replace('.', ',')}. Kiloyu korumak için gereken.`)}
          ${met('🧮', 'BMR (Harris-Benedict)', `${fmt(m.bmrHB)} kcal`, 'Karşılaştırma için ikinci formül.')}
          ${met('📏', 'İdeal kilo (Devine)', `${fmt1(m.devine)} kg`, 'Klinikte kullanılan klasik formül.')}
          ${met('🧈', 'Tahmini yağ oranı', `%${fmt1(m.bodyFat)}`, 'VKİ, yaş ve cinsiyetten (Deurenberg); ±%4–5.')}
          ${met('💪', 'Yağsız kütle', `${fmt1(m.leanMass)} kg`, 'Kas, kemik, organ ve su.')}
          ${met('🥚', 'Protein ihtiyacı', `${fmt(m.proteinG)} g`, 'Kilo verirken kas korumak için 1,6 g/kg.')}
          ${met('💧', 'Su ihtiyacı', `${fmt1(m.waterL)} L`, 'Kilo başına ~35 ml.')}
          ${met('🥦', 'Lif hedefi', `${fmt(m.fiberG)} g`, '1000 kcal başına 14 g.')}
          ${met('🏁', 'Hedefe süre', weeks != null ? `~${fmt(weeks)} hafta` : '—', `Planlanan hızla ${fmt1(Math.abs(m.w - p.targetWeight))} kg için.`)}
        </div>
      </section>
    </div>
    <div class="col-side"><section class="card"><h3 style="margin-bottom:12px">Bilgilerini güncelle</h3>${profileForm()}</section></div>
  </div>`;
}

/* ---------- Ayarlar ---------- */
function viewSettings() {
  const s = settings, st = ui.groqStatus;
  const modelSel = (id, val, filter) => `<select id="${id}">${(s.models.length ? s.models.filter(filter) : [val]).filter(Boolean).map(mm => `<option ${mm === val ? 'selected' : ''}>${esc(mm)}</option>`).join('') || '<option value="">—</option>'}</select>`;
  return `<div class="page-head"><h2>Ayarlar</h2><p>Yapay zekâ bağlantısı ve verilerin</p></div>
  <div class="layout">
    <div class="col-main">
      <section class="card">
        <div class="card-head"><div><h3>✨ Groq yapay zekâ</h3><p class="muted small">Yazdığın ya da fotoğrafını çektiğin yemeklerin kalorisini tahmin eder, kişisel öğün önerisi verir.</p></div>
          <span class="badge ${s.groqKey ? 'ai' : ''}">${s.groqKey ? 'Bağlı' : 'Bağlı değil'}</span></div>
        <ol class="steps">
          <li><a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a> adresinde ücretsiz hesap aç.</li>
          <li>“Create API Key” ile anahtar oluştur ve aşağıya yapıştır.</li>
        </ol>
        <label class="field" style="margin-top:12px">API anahtarı
          <input id="groqKey" type="password" placeholder="gsk_…" value="${esc(s.groqKey)}" autocomplete="off" spellcheck="false"></label>
        <div class="row-end">
          ${s.groqKey ? '<button class="btn danger" data-action="groqRemove">Bağlantıyı kaldır</button>' : ''}
          <button class="btn primary" data-action="groqSave">${st === 'loading' ? '<span class="spinner"></span> Test ediliyor' : 'Kaydet ve test et'}</button>
        </div>
        ${st && st !== 'loading' ? `<div class="status ${st.ok ? 'ok' : 'err'}">${st.ok ? '✓' : '⚠️'} ${esc(st.msg)}</div>` : ''}
        ${s.groqKey && s.models.length ? `<div class="form-grid" style="margin-top:14px">
          <label class="field full">Metin modeli${modelSel('groqModel', s.model, id => !/vision/.test(id))}</label>
          <label class="field full">Fotoğraf modeli${modelSel('groqVision', s.visionModel, id => /vision|llama-4/.test(id))}</label>
        </div>` : ''}
        <p class="muted small" style="margin-top:12px">🔒 Anahtar bu cihazdaki tüm kişiler için ortaktır, yalnızca bu cihazda saklanır ve sadece api.groq.com'a gönderilir. Yazdığın yemekler, fotoğraflar ve profil özetin (yaş, kilo, hedef) tahmin için Groq'a iletilir.</p>
      </section>
    </div>
    <div class="col-side">
      <section class="card"><h3 style="margin-bottom:6px">💾 Verilerin</h3>
        <p class="muted small">Veriler bu tarayıcıda, kişi başına ayrı tutulur. Başka cihaza taşımak için yedek al, diğer cihazda geri yükle. Aşağıdaki işlemler yalnızca şu anki kişiyi (<b>${esc(state.profile?.name || '—')}</b>) etkiler.</p>
        <div style="display:grid;gap:8px;margin-top:10px">
          <button class="btn" data-action="exportData" ${state.profile ? '' : 'disabled'}>⬇️ Yedeği indir (JSON)</button>
          <label class="btn">⬆️ Yedekten geri yükle<input type="file" accept="application/json,.json" id="importFile" hidden></label>
          ${state.profile ? '<button class="btn danger" data-action="resetAll">🗑️ Bu kişinin verilerini sil</button>' : ''}
        </div>
      </section>
    </div>
  </div>`;
}

/* ============================================================
   Alt sayfalar (sheet)
   ============================================================ */
const sheetRoot = document.getElementById('sheetRoot');
const CATS = [...new Set(FOODS.map(f => f.cat))];

function openSheet(sheet) { ui.sheet = sheet; ui.picked = null; renderSheet(); }
function closeSheet() { ui.sheet = null; renderSheet(); }

function renderSheet() {
  document.body.classList.toggle('sheet-open', !!ui.sheet);
  if (!ui.sheet) { sheetRoot.innerHTML = ''; return; }
  const head = title => `<div class="sheet-head"><h3>${title}</h3><button class="icon-btn" data-action="closeSheet" aria-label="Kapat">✕</button></div>`;
  let inner = '';
  const type = ui.sheet.type;
  if (type === 'people') {
    inner = head('Kim kullanıyor?') + `<div class="people">${people.list.map(x => `<button class="person-row ${x.id === people.active ? 'on' : ''}" data-action="switchPerson" data-id="${x.id}">
        <span class="avatar" style="background:${avatarColor(x.id)}">${esc(initial(x.name))}</span><span class="grow">${esc(x.name)}</span>${x.id === people.active ? '<span>✓</span>' : ''}</button>`).join('')}</div>
      <button class="btn block" data-action="addPerson">＋ Yeni kişi ekle</button>
      <p class="muted small" style="margin:0">Her kişinin öğünleri, kilosu ve hedefleri ayrı tutulur. Herkes kendi telefonunda kullanıyorsa buna gerek yok; her cihazın verisi zaten ayrıdır.</p>`;
  } else if (type === 'menu') {
    inner = head('Ne eklemek istiyorsun?') + `<div class="menu-grid">
      <button data-action="openFood" data-meal="${ui.meal}"><span>🍽️</span>Yemek</button>
      <button data-action="openAct"><span>🚶</span>Aktivite</button>
      <button data-action="openWeight"><span>⚖️</span>Kilo</button>
      <button data-action="focusAi"><span>✨</span>Yazarak ekle</button></div>`;
  } else if (type === 'food') {
    inner = head('Yemek ekle') + `
      <div class="seg">${MEALS.map(x => `<button class="${x.id === ui.sheet.meal ? 'on' : ''}" data-action="sheetMeal" data-meal="${x.id}">${x.icon} ${x.short}</button>`).join('')}</div>
      <div class="seg">${[['db', 'Listeden seç'], ['manual', 'Elle gir']].map(([k, l]) => `<button class="${ui.sheetMode === k ? 'on' : ''}" data-action="sheetMode" data-mode="${k}">${l}</button>`).join('')}</div>
      ${ui.sheetMode === 'db' ? `
        <div class="search-box">${ICON.search}<input id="sheetSearch" type="search" placeholder="Yemek ara… (ör. mercimek, simit)" value="${esc(ui.query)}" autocomplete="off"></div>
        <div class="chips">${['', ...CATS].map(c => `<button class="chip ${ui.cat === c ? 'on' : ''}" data-action="sheetCat" data-cat="${esc(c)}">${c || 'Tümü'}</button>`).join('')}</div>
        <div class="food-list" id="sheetResults"></div>` : `
        <div class="form-grid">
          <label class="field full">Yemek adı<input id="cName" placeholder="ör. Annemin böreği"></label>
          <label class="field">Kalori (kcal)<input id="cKcal" type="number" inputmode="numeric" min="0"></label>
          <label class="field">Protein (g)<input id="cP" type="number" inputmode="decimal" min="0" placeholder="isteğe bağlı"></label>
          <label class="field">Karbonhidrat (g)<input id="cC" type="number" inputmode="decimal" min="0" placeholder="isteğe bağlı"></label>
          <label class="field">Yağ (g)<input id="cF" type="number" inputmode="decimal" min="0" placeholder="isteğe bağlı"></label>
        </div>
        <button class="btn primary block" data-action="addCustom">Ekle</button>
        <p class="muted small" style="margin:0">Kalorisini bilmiyorsan ana sayfadaki ✨ “Ne yedin?” kutusuna yaz.</p>`}`;
  } else if (type === 'act') {
    const a = ACTIVITIES.find(x => x.id === ui.actId);
    inner = head('Aktivite ekle') + `
      <div class="act-grid">${ACTIVITIES.map(x => `<button class="act-chip ${x.id === ui.actId ? 'on' : ''}" data-action="pickAct" data-id="${x.id}"><span>${actIcon(x)}</span>${x.name}</button>`).join('')}</div>
      <div class="form-grid">
        <label class="field ${a.walk ? '' : 'full'}">Süre (dakika)<input id="actMin" type="number" inputmode="numeric" min="1" value="${esc(ui.actMin)}" placeholder="ör. 45"></label>
        ${a.walk ? `<label class="field">veya adım sayısı<input id="actSteps" type="number" inputmode="numeric" min="1" value="${esc(ui.actSteps)}" placeholder="ör. 6000"></label>` : ''}
      </div>
      <div class="chips">${[15, 30, 45, 60, 90].map(n => `<button class="chip" data-action="actQuick" data-min="${n}">${n} dk</button>`).join('')}</div>
      <div class="act-preview" id="actPreview"></div>
      <div class="sheet-footer"><button class="btn primary block" data-action="addAct">Ekle</button></div>`;
  } else if (type === 'weight') {
    const cur = state.weights.find(w => w.date === ui.date)?.kg ?? weightOn(ui.date);
    if (!ui.wVal) ui.wVal = String(Math.round(cur * 10) / 10);
    inner = head('Kilo kaydı') + `<p class="muted" style="margin:0">${prettyDate(ui.date)}</p>
      <div class="weight-input"><button data-action="wStep" data-d="-0.1" aria-label="Azalt">−</button>
        <input id="wVal" type="number" inputmode="decimal" step="0.1" value="${esc(ui.wVal)}" aria-label="Kilo (kg)"><button data-action="wStep" data-d="0.1" aria-label="Arttır">+</button></div>
      <p class="muted small" style="margin:0;text-align:center">Haftada 1–2 kez, sabah aç karnına tartılmak en tutarlı sonucu verir.</p>
      <button class="btn primary block" data-action="saveWeight">Kaydet</button>`;
  }
  sheetRoot.innerHTML = `<div class="sheet-backdrop" data-action="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${inner}</div>`;
  if (type === 'food' && ui.sheetMode === 'db') { renderFoodResults(); if (isDesktop()) document.getElementById('sheetSearch').focus(); }
  if (type === 'act') updateActPreview();
}

function renderFoodResults() {
  const box = document.getElementById('sheetResults');
  if (!box) return;
  const q = norm(ui.query.trim());
  let list = FOODS.filter(f => (!ui.cat || f.cat === ui.cat) && (!q || norm(f.name).includes(q)));
  if (q) list.sort((a, b) => norm(a.name).indexOf(q) - norm(b.name).indexOf(q));
  list = list.slice(0, 60);
  box.innerHTML = list.length ? list.map(foodRow).join('')
    : `<div class="empty-state">“${esc(ui.query)}” bulunamadı.<br><a href="#" data-action="sheetMode" data-mode="manual">Elle ekle</a> ya da ✨ kutusuna yazarak yapay zekâya hesaplat.</div>`;
}

function foodRow(f) {
  const open = ui.picked?.id === f.id;
  let picker = '';
  if (open) {
    const pk = ui.picked;
    picker = `<div class="food-picker">
      <div class="pick-row">
        <div class="stepper"><button data-action="qty" data-d="-1" aria-label="Azalt">−</button><input id="pickQty" inputmode="decimal" value="${pk.qty}" aria-label="Miktar"><button data-action="qty" data-d="1" aria-label="Arttır">+</button></div>
        <div class="seg"><button class="${pk.unit === 'por' ? 'on' : ''}" data-action="unit" data-unit="por">${f.por}</button><button class="${pk.unit === 'g' ? 'on' : ''}" data-action="unit" data-unit="g">gram</button></div>
      </div>
      <div class="pick-sum" id="pickSum">${pickSumText()}</div>
      <button class="btn primary block" data-action="addPicked">${mealById(ui.sheet.meal).short} öğününe ekle</button>
    </div>`;
  }
  return `<div class="food-row ${open ? 'open' : ''}">
    <button class="food-main" data-action="pick" data-id="${f.id}"><div class="grow"><div class="name">${esc(f.name)}</div><div class="muted small">${f.por} (${f.g} g) · ${f.cat}</div></div><b>${fmt(pkcal(f))}</b><span class="muted small">kcal</span></button>
    ${picker}</div>`;
}
function pickedGrams() {
  const f = FOODS.find(x => x.id === ui.picked.id), q = num(ui.picked.qty) || 0;
  return { f, q, grams: ui.picked.unit === 'g' ? q : q * f.g };
}
function pickSumText() {
  const { f, grams } = pickedGrams(), n = portionNutrition(f, grams);
  return `${fmt(n.kcal)} kcal<small>${fmt(grams)} g · P ${fmt(n.p)} · K ${fmt(n.c)} · Y ${fmt(n.f)}</small>`;
}

function readActivity() {
  const a = ACTIVITIES.find(x => x.id === ui.actId);
  let minutes = num(ui.actMin);
  const steps = a.walk ? num(ui.actSteps) : NaN;
  let km = null;
  if (a.walk && steps > 0) { km = steps * stepLengthM() / 1000; if (!(minutes > 0)) minutes = km / a.speed * 60; }
  else if (a.walk && minutes > 0) km = a.speed * minutes / 60;
  if (!(minutes > 0)) return null;
  const k = activityKcal(a.met, weightOn(ui.date), minutes);
  return { a, minutes, steps: steps > 0 ? steps : null, km, kcal: k.net, gross: k.gross };
}
function updateActPreview() {
  const el = document.getElementById('actPreview');
  if (!el) return;
  const r = readActivity();
  el.innerHTML = r ? `<b>${fmt(r.kcal)} kcal</b>net yakım · brüt ${fmt(r.gross)} kcal · ${fmt(r.minutes)} dk${r.km ? ` · ${fmt1(r.km)} km` : ''}`
    : '<span class="muted">Süre ya da adım sayısı gir, yakılan kalori anında hesaplansın.</span>';
}

/* ============================================================
   İşlemler
   ============================================================ */
function addFoodEntry(meal, name, amount, n, src = 'db') {
  getDay(ui.date, true).foods.push({ id: uid(), meal, name, amount, kcal: n.kcal, p: n.p, c: n.c, f: n.f, src });
  save();
}

/* ---------- Öğün başına anlık tahmin ---------- */
const mi = id => (ui.mi[id] ||= { text: '', items: null, source: '', busy: false, error: '', req: 0, photo: null, timer: null, pending: null });

function onMealInput(mealId, text) {
  const s = mi(mealId);
  s.text = text; s.error = ''; s.photo = null; s.req++;
  clearTimeout(s.timer); s.timer = null;
  if (!text.trim()) { s.items = null; s.busy = false; updateMealPreview(mealId); return; }
  s.items = localParse(text); s.source = 'local';
  if (settings.groqKey) { s.busy = true; s.timer = setTimeout(() => runMealAI(mealId), 700); }
  updateMealPreview(mealId);
}

function runMealAI(mealId) {
  const s = mi(mealId), req = ++s.req, text = s.text;
  s.timer = null; s.busy = true; updateMealPreview(mealId);
  s.pending = aiEstimateText(text)
    .then(r => { if (req === s.req) { s.items = r.items; s.source = 'ai'; } })
    .catch(e => { if (req === s.req) { s.error = e.message; s.source = 'local'; } })
    .finally(() => { if (req === s.req) { s.busy = false; s.pending = null; updateMealPreview(mealId); } });
  return s.pending;
}

async function runMealPhoto(mealId, file) {
  const s = mi(mealId), req = ++s.req;
  clearTimeout(s.timer); s.timer = null;
  s.error = ''; s.busy = true; s.items = null; updateMealPreview(mealId);
  s.pending = (async () => {
    try {
      s.photo = await resizeImage(file);
      const r = await aiEstimatePhoto(s.photo, s.text.trim());
      if (req === s.req) { s.items = r.items; s.source = 'ai'; }
    } catch (e) { if (req === s.req) s.error = e.message; }
    if (req === s.req) { s.busy = false; s.pending = null; updateMealPreview(mealId); }
  })();
}

async function commitMeal(mealId) {
  const s = ui.mi[mealId];
  if (!s || s.committing || (!s.text.trim() && !s.items)) return;
  s.committing = true;
  if (s.timer) { clearTimeout(s.timer); await runMealAI(mealId); }
  else if (s.pending) await s.pending;
  s.committing = false;
  const items = (s.items || []).filter(i => !i.unknown && i.kcal > 0);
  if (!items.length) { toast('Kalorisi hesaplanabilen yemek bulunamadı'); return; }
  items.forEach(it => {
    const k = it.base.kcal > 0 ? it.kcal / it.base.kcal : 0;
    const n = it.base.kcal > 0 ? { kcal: it.kcal, p: it.base.p * k, c: it.base.c * k, f: it.base.f * k } : { kcal: it.kcal, p: 0, c: 0, f: 0 };
    addFoodEntry(mealId, it.name, it.amount || (it.grams ? `${fmt(it.grams)} g` : ''), n, s.source === 'ai' ? 'ai' : 'db');
  });
  delete ui.mi[mealId];
  toast(`✓ ${mealById(mealId).name}: +${fmt(items.reduce((a, i) => a + i.kcal, 0))} kcal`);
  render();
  if (isDesktop()) document.getElementById('in-' + mealId)?.focus();
}

let recognition = null;
function toggleMic(mealId) {
  if (ui.listeningMeal && recognition) { recognition.stop(); return; }
  recognition = new SR();
  recognition.lang = 'tr-TR'; recognition.interimResults = false; recognition.continuous = false;
  const startText = mi(mealId).text;
  recognition.onresult = e => {
    const said = Array.from(e.results).map(r => r[0].transcript).join(' ');
    const text = (startText.trim() ? startText.trim() + ', ' : '') + said;
    const inp = document.getElementById('in-' + mealId); if (inp) inp.value = text;
    onMealInput(mealId, text);
  };
  recognition.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Mikrofon kullanılamadı'); };
  recognition.onend = () => { ui.listeningMeal = null; document.querySelectorAll('[data-action="mic"]').forEach(b => b.classList.remove('recording')); };
  ui.listeningMeal = mealId;
  document.querySelector(`[data-action="mic"][data-meal="${mealId}"]`)?.classList.add('recording');
  try { recognition.start(); } catch (e) { ui.listeningMeal = null; }
}

async function handleAction(el, e) {
  const a = el.dataset.action;
  const m = state.profile ? metrics() : null;
  switch (a) {
    case 'tab': e.preventDefault(); ui.tab = el.dataset.tab; closeSheet(); render(); scrollTo(0, 0); break;
    case 'closeSheet': closeSheet(); break;
    case 'openFood': ui.sheetMode = 'db'; ui.query = ''; ui.cat = ''; openSheet({ type: 'food', meal: el.dataset.meal || ui.meal }); break;
    case 'openAct': ui.actMin = ''; ui.actSteps = ''; openSheet({ type: 'act' }); break;
    case 'openWeight': ui.wVal = ''; openSheet({ type: 'weight' }); break;
    case 'focusAi': closeSheet(); { const inp = document.getElementById('in-' + ui.meal); inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => inp.focus(), 300); } break;
    case 'sheetMeal': ui.sheet.meal = el.dataset.meal; renderSheet(); break;
    case 'sheetMode': e.preventDefault(); ui.sheetMode = el.dataset.mode; renderSheet(); break;
    case 'sheetCat': ui.cat = el.dataset.cat; document.querySelectorAll('.chips .chip[data-action="sheetCat"]').forEach(c => c.classList.toggle('on', c.dataset.cat === ui.cat)); ui.picked = null; renderFoodResults(); break;
    case 'pick': ui.picked = ui.picked?.id === el.dataset.id ? null : { id: el.dataset.id, unit: 'por', qty: 1 }; renderFoodResults(); break;
    case 'qty': {
      const step = ui.picked.unit === 'g' ? 10 : 0.5;
      ui.picked.qty = Math.max(step, Math.round(((num(ui.picked.qty) || 0) + step * +el.dataset.d) * 100) / 100);
      document.getElementById('pickQty').value = ui.picked.qty; document.getElementById('pickSum').innerHTML = pickSumText(); break;
    }
    case 'unit': {
      const f = FOODS.find(x => x.id === ui.picked.id);
      ui.picked.unit = el.dataset.unit; ui.picked.qty = ui.picked.unit === 'g' ? f.g : 1; renderFoodResults(); break;
    }
    case 'addPicked': {
      const { f, q, grams } = pickedGrams();
      if (!(grams > 0)) return toast('Geçerli bir miktar gir');
      const amount = ui.picked.unit === 'g' ? `${fmt(grams)} g` : `${String(q).replace('.', ',')} × ${f.por} (${fmt(grams)} g)`;
      addFoodEntry(ui.sheet.meal, f.name, amount, portionNutrition(f, grams));
      toast(`✓ ${f.name} eklendi`); ui.picked = null; closeSheet(); render(); break;
    }
    case 'addCustom': {
      const name = document.getElementById('cName').value.trim(), kcal = num(document.getElementById('cKcal').value);
      if (!name || !(kcal >= 0)) return toast('Yemek adı ve kalori gir');
      const v = id => num(document.getElementById(id).value) || 0;
      addFoodEntry(ui.sheet.meal, name, 'elle girildi', { kcal, p: v('cP'), c: v('cC'), f: v('cF') }, 'manual');
      toast(`✓ ${name} eklendi`); closeSheet(); render(); break;
    }
    case 'delFood': { const d = getDay(ui.date); d.foods = d.foods.filter(f => f.id !== el.dataset.id); save(); render(); break; }
    case 'pickAct': ui.actId = el.dataset.id; renderSheet(); break;
    case 'actQuick': ui.actMin = el.dataset.min; document.getElementById('actMin').value = ui.actMin; updateActPreview(); break;
    case 'addAct': {
      const r = readActivity();
      if (!r) return toast('Süre ya da adım sayısı gir');
      getDay(ui.date, true).acts.push({ id: uid(), aid: r.a.id, name: r.a.name, met: r.a.met, minutes: r.minutes, steps: r.steps, km: r.km, kcal: r.kcal, gross: r.gross });
      save(); toast(`✓ ${fmt(r.kcal)} kcal yakım eklendi`); closeSheet(); render(); break;
    }
    case 'delAct': { const d = getDay(ui.date); d.acts = d.acts.filter(x => x.id !== el.dataset.id); save(); render(); break; }
    case 'wStep': { const v = (num(ui.wVal) || weightOn(ui.date)) + +el.dataset.d; ui.wVal = (Math.round(v * 10) / 10).toFixed(1); document.getElementById('wVal').value = ui.wVal; break; }
    case 'saveWeight': {
      const kg = num(ui.wVal);
      if (!(kg > 25 && kg < 350)) return toast('Geçerli bir kilo gir');
      setWeight(ui.date, kg); save(); toast('✓ Kilo kaydedildi'); closeSheet(); render(); break;
    }
    case 'water': {
      const d = getDay(ui.date, true);
      if (el.dataset.set) { const n = +el.dataset.set; d.water = (d.water || 0) === n ? n - 1 : n; }
      else d.water = Math.max(0, (d.water || 0) + +el.dataset.n);
      save(); render(); break;
    }
    case 'mic': toggleMic(el.dataset.meal); break;
    case 'mealCommit': commitMeal(el.dataset.meal); break;
    case 'chipRemove': {
      const s = ui.mi[el.dataset.meal];
      if (!s?.items) return;
      s.items.splice(+el.dataset.idx, 1);
      if (!s.items.length) { delete ui.mi[el.dataset.meal]; const inp = document.getElementById('in-' + el.dataset.meal); if (inp) inp.value = ''; }
      updateMealPreview(el.dataset.meal); break;
    }
    case 'editKcal': {
      const f = getDay(ui.date).foods.find(x => x.id === el.dataset.id);
      if (!f) return;
      const v = num(prompt(`${f.name} için kalori (kcal):`, Math.round(f.kcal)));
      if (!(v >= 0)) return;
      const k = f.kcal > 0 ? v / f.kcal : 0;
      Object.assign(f, { kcal: v, p: f.p * k, c: f.c * k, f: f.f * k });
      save(); render(); toast('✓ Kalori güncellendi'); break;
    }
    case 'goDate': e.preventDefault(); ui.date = el.dataset.date; ui.tab = 'today'; render(); scrollTo(0, 0); break;
    case 'groqSave': {
      const key = document.getElementById('groqKey').value.trim();
      if (!key) return toast('API anahtarını yapıştır');
      if (key !== settings.groqKey) { settings.groqKey = key; settings.model = ''; settings.visionModel = ''; settings.models = []; }
      ui.groqStatus = 'loading'; render();
      try {
        const list = await connectGroq();
        ui.groqStatus = { ok: true, msg: `Bağlantı başarılı. ${list.length} model bulundu; metin için ${settings.model || '—'} kullanılacak.` };
      } catch (err) { ui.groqStatus = { ok: false, msg: err.message }; }
      saveSettings(); render(); break;
    }
    case 'groqRemove': settings = { ...DEFAULT_SETTINGS }; saveSettings(); ui.groqStatus = null; render(); toast('Groq bağlantısı kaldırıldı'); break;
    case 'exportData': {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob); link.download = `kalori-takip-${norm(state.profile.name).replace(/[^a-z0-9]+/g, '-')}-${todayStr()}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000); break;
    }
    case 'resetAll':
      if (confirm(`${state.profile?.name || 'Bu kişi'} için profil, öğün, aktivite ve kilo kayıtları kalıcı olarak silinecek. Diğer kişiler ve Groq ayarı etkilenmez. Emin misin?`)) {
        localStorage.removeItem(stateKey(people.active));
        people.list = people.list.filter(x => x.id !== people.active);
        switchPerson(people.list[0]?.id || 'default');
        toast('Veriler silindi');
      }
      break;
    case 'switchPerson': switchPerson(el.dataset.id); break;
    case 'addPerson': ui.prevPerson = people.active; switchPerson(uid()); break;
    case 'cancelAdd': switchPerson(ui.prevPerson && people.list.some(x => x.id === ui.prevPerson) ? ui.prevPerson : people.list[0].id); break;
  }
}

/* ============================================================
   Olay dinleyicileri
   ============================================================ */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (el && !el.disabled) handleAction(el, e);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.mealInput) onMealInput(t.dataset.mealInput, t.value);
  else if (t.id === 'sheetSearch') { ui.query = t.value; ui.picked = null; renderFoodResults(); }
  else if (t.id === 'pickQty') { ui.picked.qty = t.value; document.getElementById('pickSum').innerHTML = pickSumText(); }
  else if (t.id === 'actMin') { ui.actMin = t.value; updateActPreview(); }
  else if (t.id === 'actSteps') { ui.actSteps = t.value; updateActPreview(); }
  else if (t.id === 'wVal') ui.wVal = t.value;
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.photoMeal && t.files[0]) { runMealPhoto(t.dataset.photoMeal, t.files[0]); t.value = ''; }
  else if (t.id === 'groqModel') { settings.model = t.value; saveSettings(); toast('Metin modeli güncellendi'); }
  else if (t.id === 'groqVision') { settings.visionModel = t.value; saveSettings(); toast('Fotoğraf modeli güncellendi'); }
  else if (t.id === 'importFile' && t.files[0]) {
    t.files[0].text().then(txt => {
      const d = JSON.parse(txt);
      if (!d || typeof d.days !== 'object' || !Array.isArray(d.weights)) throw new Error();
      if (!confirm('Bu cihazdaki mevcut veriler yedekteki verilerle değiştirilecek. Devam edilsin mi?')) return;
      state = { ...DEFAULT_STATE, ...d }; save(); ui.tab = state.profile ? 'today' : 'profile'; render(); toast('✓ Yedek geri yüklendi');
    }).catch(() => toast('Geçersiz yedek dosyası'));
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ui.sheet) closeSheet();
  if (e.key === 'Enter' && e.target.dataset?.mealInput) { e.preventDefault(); commitMeal(e.target.dataset.mealInput); }
  if (e.key === 'Enter' && e.target.id === 'pickQty') document.querySelector('[data-action="addPicked"]')?.click();
  if (e.key === 'Enter' && e.target.id === 'wVal') document.querySelector('[data-action="saveWeight"]')?.click();
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'profileForm') return;
  e.preventDefault();
  const fd = new FormData(e.target);
  const prof = {
    name: fd.get('name').trim(), surname: fd.get('surname').trim(), age: num(fd.get('age')), sex: fd.get('sex'),
    height: num(fd.get('height')), weight: num(fd.get('weight')), targetWeight: num(fd.get('targetWeight')),
    activity: num(fd.get('activity')), deficit: num(fd.get('deficit')),
  };
  if ([prof.age, prof.height, prof.weight, prof.targetWeight].some(v => !(v > 0))) return toast('Tüm sayısal alanları doldur');
  const isNew = !state.profile;
  prof.startWeight = isNew ? prof.weight : state.profile.startWeight;
  state.profile = prof;
  if (isNew || Math.abs(weightOn(todayStr()) - prof.weight) > 0.001) setWeight(todayStr(), prof.weight);
  save();
  toast(isNew ? 'Hoş geldin! Hedeflerin hesaplandı' : '✓ Profil güncellendi');
  if (isNew) ui.tab = 'today';
  render(); scrollTo(0, 0);
});

document.getElementById('fab').innerHTML = ICON.plus;
document.getElementById('fab').onclick = () => openSheet({ type: 'menu' });
document.getElementById('personBtn').onclick = () => openSheet({ type: 'people' });
document.getElementById('prevDay').onclick = () => { ui.date = addDays(ui.date, -1); render(); };
document.getElementById('nextDay').onclick = () => { ui.date = addDays(ui.date, 1); render(); };
document.getElementById('datePick').onchange = e => { if (e.target.value) { ui.date = e.target.value; render(); } };
document.querySelector('.date-label').addEventListener('click', () => { try { document.getElementById('datePick').showPicker(); } catch (err) { /* desteklenmiyor */ } });

let lastWide = isDesktop();
addEventListener('resize', () => { if (isDesktop() !== lastWide) { lastWide = isDesktop(); render(); } });

/* Mobil klavye: açıkken alt menüyü gizle, alt sayfayı klavyenin üstüne taşı, odaktaki alanı ortala */
let maxInnerH = innerHeight;
function onViewport() {
  const vv = window.visualViewport;
  maxInnerH = Math.max(maxInnerH, innerHeight);
  const kb = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
  const open = !isDesktop() && (kb > 120 || innerHeight < maxInnerH - 150);
  document.documentElement.style.setProperty('--kb', `${kb}px`);
  document.documentElement.style.setProperty('--vvh', `${vv ? vv.height : innerHeight}px`);
  document.body.classList.toggle('kb-open', open);
  if (open) revealFocused();
}
function revealFocused() {
  const el = document.activeElement;
  if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || isDesktop()) return;
  clearTimeout(revealFocused.t);
  revealFocused.t = setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
}
window.visualViewport?.addEventListener('resize', onViewport);
window.visualViewport?.addEventListener('scroll', onViewport);
addEventListener('resize', onViewport);
document.addEventListener('focusin', () => setTimeout(revealFocused, 320));
document.addEventListener('focusout', () => setTimeout(onViewport, 100));

render();
