// Kalori Takip — Groq aracı sunucusu (Cloudflare Worker)
// Ortak Groq anahtarı burada GİZLİ değişken (GROQ_KEY) olarak durur; kodda ve repoda yer almaz.
// Uygulama Groq'a bu Worker üzerinden bağlanır, böylece kimse anahtar girmez.
//
// Kurulum (Cloudflare panelinde):
//   1. Workers & Pages → Create → Worker → bu dosyanın içeriğini yapıştır → Deploy
//   2. Worker → Settings → Variables and Secrets → Add → Type: Secret, Name: GROQ_KEY, Value: gsk_…
//   3. Worker adresini (https://….workers.dev) groq.js içindeki GROQ_PROXY'ye yaz.

const UPSTREAM = 'https://api.groq.com/openai/v1';

// Sadece bu sitelerden gelen tarayıcı isteklerine izin verilir.
const ALLOWED_ORIGINS = [
  'https://evrenguless.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

// Yalnızca uygulamanın kullandığı iki uç noktaya izin verilir.
const ALLOWED = { 'GET /models': true, 'POST /chat/completions': true };
const MAX_BODY = 6 * 1024 * 1024; // fotoğraflar için ~6 MB

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(status, obj, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.includes(origin)) return json(403, { error: { message: 'Bu siteden erişime izin yok.' } });
    const h = cors(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });

    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (!ALLOWED[`${request.method} ${path}`]) return json(404, { error: { message: 'Bulunamadı.' } }, h);
    if (!env.GROQ_KEY) return json(500, { error: { message: 'Sunucuda GROQ_KEY tanımlı değil.' } }, h);

    let body;
    if (request.method === 'POST') {
      body = await request.text();
      if (body.length > MAX_BODY) return json(413, { error: { message: 'İstek çok büyük.' } }, h);
    }

    const res = await fetch(UPSTREAM + path, {
      method: request.method,
      headers: { Authorization: `Bearer ${env.GROQ_KEY}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body,
    });
    return new Response(res.body, {
      status: res.status,
      headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/json', ...h },
    });
  },
};
