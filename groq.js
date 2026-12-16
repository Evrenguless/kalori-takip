'use strict';
// Groq API istemcisi (OpenAI uyumlu uç nokta).
// Ortak bağlantı: GROQ_PROXY, anahtarı gizli tutan Cloudflare Worker'ın adresidir (worker/groq-proxy.js).
// Anahtar kodda yer almaz. Kullanıcı Ayarlar'dan kendi anahtarını girerse doğrudan api.groq.com kullanılır.

const GROQ_BASE = 'https://api.groq.com/openai/v1';
const GROQ_PROXY = ''; // ör. 'https://kalori-groq.KULLANICI.workers.dev' — Worker kurulunca doldurulur

// Tercih sırası. Groq model listesi zamanla değiştiği için, bağlanırken hesabındaki
// güncel listeden ilk eşleşen seçilir; Ayarlar'dan elle de değiştirilebilir.
const GROQ_TEXT_PREF = [
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant',
];
const GROQ_VISION_PREF = [
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
];
const NON_CHAT = /whisper|tts|guard|playai|orpheus|distil|compound|prompt-guard/i;

async function groqFetch(key, path, body) {
  let res;
  const viaProxy = !key && GROQ_PROXY;
  try {
    res = await fetch((viaProxy ? GROQ_PROXY.replace(/\/+$/, '') : GROQ_BASE) + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(viaProxy ? {} : { Authorization: `Bearer ${key}` }), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error('Groq\'a ulaşılamadı. İnternet bağlantını kontrol et.');
  }
  if (!res.ok) {
    let msg = `Groq hatası (HTTP ${res.status})`;
    try { const j = await res.json(); if (j.error?.message) msg = j.error.message; } catch (e) { /* yoksay */ }
    if (res.status === 401) msg = viaProxy ? 'Ortak yapay zekâ bağlantısında sorun var (anahtar geçersiz).' : 'API anahtarı geçersiz. Ayarlar\'dan kontrol et.';
    if (res.status === 429) msg = 'Groq ücretsiz kullanım sınırına ulaşıldı, bir dakika sonra tekrar dene.';
    const err = new Error(msg); err.status = res.status; throw err;
  }
  return res.json();
}

async function groqModels(key) {
  const j = await groqFetch(key, '/models');
  return (j.data || []).filter(m => m.active !== false).map(m => m.id).filter(id => !NON_CHAT.test(id)).sort();
}

function groqPick(list, prefs, fallback) {
  for (const p of prefs) if (list.includes(p)) return p;
  return list.find(fallback) || '';
}

function parseJSONLoose(text) {
  try { return JSON.parse(text); } catch (e) { /* devam */ }
  const m = String(text).match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch (e) { /* devam */ } }
  throw new Error('Yapay zekâ yanıtı okunamadı, tekrar dene.');
}

/** Sohbet isteği gönderir ve JSON nesnesi döndürür. JSON modu desteklenmezse modsuz tekrar dener. */
async function groqJSON(key, model, messages, maxTokens = 1500) {
  const body = { model, messages, temperature: 0.2, max_tokens: maxTokens, response_format: { type: 'json_object' } };
  let j;
  try {
    j = await groqFetch(key, '/chat/completions', body);
  } catch (e) {
    if (e.status !== 400) throw e;
    delete body.response_format;
    j = await groqFetch(key, '/chat/completions', body);
  }
  return parseJSONLoose(j.choices?.[0]?.message?.content || '');
}
