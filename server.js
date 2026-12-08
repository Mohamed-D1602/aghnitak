// أغنيتك — server: serves the site, writes lyrics (OpenAI), sings them (ElevenLabs Music),
// reads them in a cloned Sudanese voice (ElevenLabs TTS), saves orders and serves shareable song pages.
// Needs Node 18+ (built-in fetch). No npm packages.
// Run:  OPENAI_API_KEY=sk-... ELEVENLABS_API_KEY=... ADMIN_PASSWORD=... node server.js   → http://localhost:3000
// Keys stay on the server only. Without keys the site still works with template lyrics and a demo tune.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const KEY = process.env.ELEVENLABS_API_KEY;
const MODEL = process.env.MUSIC_MODEL || 'music_v2';
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
for (const d of ['songs', 'orders']) fs.mkdirSync(path.join(DATA, d), { recursive: true });

// ---------- Music: describe the SOUND of Sudanese music, not just the word "Sudanese" ----------
const GLOBAL = [
  'authentic Sudanese song', 'strictly pentatonic melody', 'no quarter tones', 'sung in Sudanese Arabic dialect',
  'Sudanese accent, qaf pronounced as hard g', 'relaxed Sudanese vocal phrasing', 'chorus repeats the hook line'
];
const NEGATIVE = [
  'Egyptian music', 'Khaleeji music', 'Levantine music', 'maqam quarter tones', 'Egyptian or Gulf vocal ornamentation',
  'darbuka solo', 'autotune', 'English lyrics', 'rap', 'distorted guitars'
];
const STYLES = {
  haqiba:  ['Sudanese haqibah 1940s style', 'male lead with call-and-response male chorus', 'tambourine (riq) and handclaps', 'sparse, vocal-centred', 'warm vintage recording'],
  seera:   ['Sudanese wedding song (aghani al-sira)', 'dalooka drum', 'handclaps', 'women chorus', 'zaghareet ululations', 'joyful bouncy rhythm'],
  dalooka: ['Sudanese aghani al-banat', 'dalooka drum driving 6/8 rhythm', 'handclaps', 'women chorus answering every line'],
  pop:     ['classic Khartoum orchestra sound of the 1970s-80s', 'violin section playing the melody in unison', 'accordion and saxophone answering phrases', 'oud', 'electric bass', 'bongos and congas'],
  hamasa:  ['Sudanese hamasa praise song', 'proud and heroic', 'female lead chanting praise', 'women chorus answering every line', 'strong dalooka drum', 'handclaps', 'zaghareet', 'raw traditional wedding sound']
};
const MOOD_EN = { joy: 'joyful celebratory', pride: 'proud and heroic', longing: 'tender, nostalgic longing', romance: 'romantic and warm', fun: 'playful and fun', calm: 'calm, gentle and warm' };
const TEMPO_EN = { slow: 'slow tempo', mid: 'medium tempo', fast: 'fast upbeat tempo' };

// Customers see normal Arabic spelling; the singer gets Sudanese pronunciation spelling.
// Rule of thumb for Khartoum speech: ق → گ (g), ث → ت, ذ → د. Review exceptions with a Sudanese speaker.
const toSudaneseSound = s => String(s).replace(/ق/g, 'گ').replace(/ث/g, 'ت').replace(/ذ/g, 'د');

// ---------- Lyrics: OpenAI (ChatGPT) Responses API ----------
const OPENAI_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.2-sol';   // balanced model; gpt-6-luna is cheaper
const STYLE_AR = { haqiba: 'حقيبة', seera: 'أغاني السيرة للعرس', dalooka: 'دلوكة / أغاني البنات', pop: 'بوب سوداني', hamasa: 'حماسة (مدح وفخر)' };
const OCC_AR = { wedding: 'عرس', engage: 'خطوبة', bday: 'عيد ميلاد', eid: 'العيد', grad: 'تخريج', newborn: 'مولود جديد', success: 'نجاح أو ترقية',
  ghurba: 'حنين وغربة', mother: 'عيد الأم', love: 'حب بدون مناسبة', thanks: 'شكر وتقدير' };
const REL_AR = { mum: 'أمه/أمها (المُهدي ولدها أو بتها)', dad: 'أبوه (المُهدي ولده أو بته)', wife: 'زوجة المُهدي', husband: 'زوج المُهدية', fiance: 'خطيبة المُهدي',
  fiancem: 'خطيب المُهدية', son: 'ولد المُهدي', daughter: 'بت المُهدي', brother: 'أخو المُهدي', sister: 'أخت المُهدي', friend: 'صاحب/صاحبة المُهدي',
  grand: 'حبوبة أو جد المُهدي', self: 'المُهدي نفسه', other: 'زول عزيز', sib: 'أخو أو أخت المُهدي' };
const MOOD_AR = { joy: 'فرح', pride: 'حماسة وفخر', longing: 'حنين وشوق', romance: 'رومانسي', fun: 'مرح وضحك', calm: 'هادي ودافي' };
const TEMPO_AR = { slow: 'هادي', mid: 'متوسط', fast: 'سريع' };

const LYRIC_RULES = `You are an expert Sudanese poet. You write personal gift songs in authentic Khartoum Sudanese Arabic dialect — never Egyptian, Gulf or Classical Arabic.
Rules:
1. Strong, consistent rhyme (قافية) in every verse; short lines that are easy to sing or chant.
2. Use Sudanese imagery and vocabulary, but write NEW lines — never copy lines from an existing song.
3. Structure with tags: [Verse], [Chorus] with the chorus answer in (brackets), [Verse], [Bridge], [Chorus]. For حماسة the bridge is a call-and-response chant ("… منو؟ (الاسم!)").
4. Normal Arabic spelling (keep ق، ث، ذ) with تشكيل on the name and difficult words.
5. MAKE IT PERSONAL: weave in the real details given (the phrase they always say — ideally in the chorus — the memory, the moment, what they love, their town, the other names, the wish, the answers to follow-up questions). A listener who knows the person must recognise them. Never invent facts that contradict the details.
6. Grammar must match the person's gender (هو/هي) and the relationship.
7. Match the requested mood and tempo.
8. Praise and love only: no tribes, weapons, war, politics, religion-based judgement, or insults. Respect the "avoid" list strictly.
9. Length: about 2–3 minutes when sung (16–24 lines).
10. Every word must be Sudanese colloquial. Never use Classical/MSA words such as: سوف، لماذا، الذي، التي، إنني، هذا، هذه، ليس، أريد، كثيراً، جداً. Use instead: حـ/بـ، ليه، الـ، الـ، أنا، دا، دي، ما، عايز، كتير، شديد.
11. Use the name in the chorus, and the name or nickname at least 3 times. Put the phrase they always say in the chorus if one is given.
12. Each verse is 4 lines with one rhyme; the chorus is 2 lines, each answered by the chorus in (brackets).

Example of the quality and voice expected (a حماسة for a groom — for inspiration only, never reuse its lines):
[Verse]
أحمد أخوي يا النوّار
يا الضو البينوّر الدار
يا الكريم وسط الكُبار
كلمتك سدّ وما بتنهار
[Chorus]
أحمد يا الضكر… يا ود الأجاويد
(يا ود الأجاويد… يا ود الأجاويد)
الليلة عرسك والفرح عيد
(والفرح عيد… والفرح عيد)
[Bridge]
الضكر منو؟ (أحمد!)
الكريم منو؟ (أحمد!)

Return ONLY JSON, no other text: {"versions": ["lyrics 1", "lyrics 2", "lyrics 3"]} — three clearly different versions, each with a different rhyme.`;

const QUESTION_RULES = `You help a customer give personal details for a Sudanese gift song. Read what they wrote and ask exactly 3 short, warm follow-up questions in Sudanese Arabic dialect that would bring out specific, song-worthy details they have NOT given yet (a habit, a funny moment, how others describe the person, a place, a sound, a smell). Use the person's name, and match the grammar to their gender (هو/هي) given in the details. Never ask for addresses, phone numbers, money, health, religion, tribe or politics.
Return ONLY JSON: {"questions": ["...", "...", "..."]}`;

const clip = (v, n) => String(v || '').trim().slice(0, n);
function brief(b) {
  const L = [];
  const add = (k, v) => { v = clip(v, 600); if (v) L.push(`${k}: ${v}`); };
  add('الاسم', clip(b.name, 60));
  add('اسم الدلع أو اللقب', b.nickname);
  add('النوع', b.gender === 'f' ? 'أنثى (هي)' : b.gender === 'm' ? 'ذكر (هو)' : '');
  add('العلاقة', REL_AR[b.relation] || 'زول عزيز');
  add('المناسبة', OCC_AR[b.occasion] || 'مناسبة سعيدة');
  add('تفاصيل المناسبة', b.occasionDetail);
  add('الأغنية من', b.from);
  add('صفاته', Array.isArray(b.qualities) ? b.qualities.slice(0, 5).join('، ') : '');
  add('جملة دايماً بيقولها', b.phrase);
  add('كيف اتعرفوا / أول ذكرى', b.memory);
  add('موقف ما بيتنسى', b.moment);
  add('حاجات بيحبها', b.loves);
  add('حلته أو مدينته', b.hometown);
  add('أسماء تانية تجي في الأغنية', b.names);
  add('الأمنية', b.wish);
  add('تفاصيل تانية', b.story);
  if (Array.isArray(b.answers)) b.answers.slice(0, 3).forEach(x => add('سؤال: ' + clip(x.q, 150), x.a));
  add('نوع الأغنية', STYLE_AR[b.style] || 'بوب سوداني');
  add('الإحساس', MOOD_AR[b.mood]);
  add('الإيقاع', TEMPO_AR[b.tempo]);
  add('الصوت', b.voice === 'm' ? 'رجالي' : 'نسائي');
  add('حاجات ممنوعة في الأغنية', b.avoid);
  return L.join('\n');
}

async function openai(instructions, input) {
  const res = await fetch((process.env.OPENAI_BASE_URL || 'https://api.openai.com') + '/v1/responses', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + OPENAI_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: OPENAI_MODEL, instructions, input })
  });
  if (!res.ok) throw new Error('OpenAI ' + res.status + ': ' + (await res.text()).slice(0, 500));
  const data = await res.json();
  const text = data.output_text ||
    (data.output || []).flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('');
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}
async function makeLyrics(b) {
  const json = await openai(LYRIC_RULES, brief(b));
  const versions = (json.versions || []).map(v => String(v).trim()).filter(Boolean).slice(0, 3);
  if (!versions.length) throw new Error('no lyrics returned');
  return versions;
}
async function makeQuestions(b) {
  const json = await openai(QUESTION_RULES, brief(b));
  const qs = (json.questions || []).map(q => clip(q, 160)).filter(Boolean).slice(0, 3);
  if (!qs.length) throw new Error('no questions returned');
  return qs;
}

// ---------- Spoken preview in a cloned Sudanese voice (ElevenLabs Text to Speech) ----------
const VOICE_F = process.env.ELEVENLABS_VOICE_ID_F || process.env.ELEVENLABS_VOICE_ID;
const VOICE_M = process.env.ELEVENLABS_VOICE_ID_M || process.env.ELEVENLABS_VOICE_ID;
const TTS_MODEL = process.env.ELEVENLABS_TTS_MODEL || 'eleven_v4';

async function speak({ text, voice }) {
  const id = voice === 'm' ? VOICE_M : VOICE_F;
  if (!id) { const e = new Error('No Sudanese voice ID set (ELEVENLABS_VOICE_ID_F / _M)'); e.status = 503; throw e; }
  const clean = toSudaneseSound(String(text || '')).split('\n').filter(l => l.trim() && !/^\[/.test(l)).join('\n').slice(0, 1500);
  if (!clean) throw new Error('no text');
  const res = await fetch((process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io') + '/v1/text-to-speech/' + encodeURIComponent(id) + '?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clean, model_id: TTS_MODEL })
  });
  if (!res.ok) throw new Error('ElevenLabs TTS ' + res.status + ': ' + (await res.text()).slice(0, 500));
  return { audio: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') || 'audio/mpeg' };
}

function plan({ lyrics, style, voice, mood, tempo }) {
  const lines = toSudaneseSound(lyrics || '').split('\n').map(s => s.trim()).filter(s => s && !/^\[/.test(s)).slice(0, 16);
  if (!lines.length) throw new Error('no lyrics');
  const styles = [...GLOBAL, ...(STYLES[style] || STYLES.pop), voice === 'm' ? 'male lead vocal' : 'female lead vocal',
    ...(MOOD_EN[mood] ? [MOOD_EN[mood]] : []), ...(TEMPO_EN[tempo] ? [TEMPO_EN[tempo]] : [])];
  const verse = lines.slice(0, Math.ceil(lines.length / 2));
  const chorus = lines.slice(Math.ceil(lines.length / 2));
  return { chunks: [
    { text: '[Intro] {instrumental, traditional Sudanese percussion and oud}', duration_ms: 8000, positive_styles: styles, negative_styles: NEGATIVE },
    { text: '[Verse]\n' + verse.join('\n'), duration_ms: 30000, positive_styles: styles, negative_styles: NEGATIVE },
    { text: '[Chorus]\n' + (chorus.length ? chorus : verse).join('\n'), duration_ms: 30000, positive_styles: [...styles, 'uplifting chorus'], negative_styles: NEGATIVE },
    { text: '[Outro] {gentle ending}', duration_ms: 7000, positive_styles: styles, negative_styles: NEGATIVE }
  ] };
}

// Songs are saved by a hash of what was asked for, so the same request is never paid for twice
// and the order's song page can play it later.
async function makeSong(body) {
  const id = crypto.createHash('sha256').update(JSON.stringify([body.lyrics, body.style, body.voice, body.mood, body.tempo, MODEL])).digest('hex').slice(0, 24);
  const file = path.join(DATA, 'songs', id);
  if (fs.existsSync(file + '.bin')) return { id, audio: fs.readFileSync(file + '.bin'), type: fs.readFileSync(file + '.type', 'utf8') };
  const res = await fetch((process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io') + '/v1/music?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_id: MODEL, composition_plan: plan(body) })
  });
  if (!res.ok) throw new Error('ElevenLabs ' + res.status + ': ' + (await res.text()).slice(0, 500));
  const audio = Buffer.from(await res.arrayBuffer()), type = res.headers.get('content-type') || 'audio/mpeg';
  fs.writeFileSync(file + '.bin', audio); fs.writeFileSync(file + '.type', type);
  return { id, audio, type };
}

// ---------- Orders and song pages ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function saveOrder(b) {
  const id = crypto.randomBytes(6).toString('base64url');
  const order = { id, createdAt: new Date().toISOString(), status: 'new', paid: false, details: { ...b, lyrics: undefined, songId: undefined },
    lyrics: clip(b.lyrics, 4000), songId: /^[a-f0-9]{24}$/.test(b.songId || '') ? b.songId : '' };
  fs.writeFileSync(path.join(DATA, 'orders', id + '.json'), JSON.stringify(order, null, 2));
  return order;
}
const loadOrder = id => /^[A-Za-z0-9_-]{6,12}$/.test(id) && fs.existsSync(path.join(DATA, 'orders', id + '.json'))
  ? JSON.parse(fs.readFileSync(path.join(DATA, 'orders', id + '.json'), 'utf8')) : null;

const PAGE = (title, body) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="أغنية سودانية معمولة مخصوص بالاسم 🎶">
<link href="https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@500;700&family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
<style>body{margin:0;background:#EFE4D3;font-family:Tajawal,sans-serif;color:#2A1A14}.w{max-width:440px;margin:0 auto;min-height:100vh;background:#FBF6EE;padding:28px 20px;box-sizing:border-box}
h1{font-family:'Reem Kufi',sans-serif;color:#A33B20;margin:0 0 6px;font-size:28px}.sub{color:#6B5345;margin:0 0 20px}.card{background:#fff;border:1.5px solid #EADCC8;border-radius:18px;padding:16px;margin:16px 0}
p.l{white-space:pre-line;font-size:18px;line-height:1.9;margin:0}audio{width:100%;margin-top:6px}a.cta{display:block;text-align:center;background:#A33B20;color:#fff;padding:16px;border-radius:16px;text-decoration:none;font-weight:700;margin-top:18px}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid #EADCC8;padding:8px;text-align:right;vertical-align:top}th{color:#A33B20}pre{white-space:pre-wrap;font-family:inherit;margin:0}</style></head><body><div class="w">${body}</div></body></html>`;

function songPage(o) {
  const name = esc(o.details.name || '');
  const audio = o.songId && fs.existsSync(path.join(DATA, 'songs', o.songId + '.bin'))
    ? `<audio controls preload="metadata" src="/audio/${o.songId}"></audio>` : '<p class="sub">الأغنية بتوصلك خلال ٢٤ ساعة على نفس الرابط ده.</p>';
  return PAGE(`أغنية لـ${o.details.name || ''} 🎶`, `<h1>أغنية لـ${name} 🎶</h1>
<p class="sub">${o.details.from ? esc(o.details.from) + ' · ' : ''}معمولة مخصوص بالاسم في أغنيتك</p>
<div class="card">${audio}</div><div class="card"><p class="l">${esc(o.lyrics)}</p></div>
<a class="cta" href="/">اعمل أغنية لزول عزيز عليك</a>`);
}
function adminPage() {
  const files = fs.readdirSync(path.join(DATA, 'orders')).filter(f => f.endsWith('.json'));
  const orders = files.map(f => JSON.parse(fs.readFileSync(path.join(DATA, 'orders', f), 'utf8'))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = orders.map(o => `<tr><td>${esc(o.createdAt.slice(0, 16).replace('T', ' '))}<br><a href="/s/${o.id}">${o.id}</a></td>
<td><b>${esc(o.details.name || '')}</b><br>${esc(OCC_AR[o.details.occasion] || '')} · ${esc(STYLE_AR[o.details.style] || '')}<br>${o.songId ? 'فيها أغنية ✓' : 'محتاجة أغنية'}</td>
<td><details><summary>التفاصيل والكلمات</summary><pre>${esc(brief(o.details))}\n\n${esc(o.lyrics)}</pre></details></td></tr>`).join('');
  return PAGE('الطلبات — أغنيتك', `<h1>الطلبات</h1><p class="sub">${orders.length} طلب</p><table><tr><th>التاريخ</th><th>الطلب</th><th>كل التفاصيل</th></tr>${rows}</table>`);
}
const authorised = req => {
  if (!ADMIN_PASSWORD) return false;
  const m = /^Basic (.+)$/.exec(req.headers.authorization || '');
  if (!m) return false;
  const pass = Buffer.from(m[1], 'base64').toString().split(':').slice(1).join(':');
  return pass.length === ADMIN_PASSWORD.length && crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(ADMIN_PASSWORD));
};

async function readJson(req) {
  let raw = ''; for await (const c of req) { raw += c; if (raw.length > 40000) throw new Error('request too large'); }
  return JSON.parse(raw);
}
const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...extra }); res.end(body); };
const text = (res, code, msg) => send(res, code, 'text/plain; charset=utf-8', msg);

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (req.method === 'POST' && p === '/api/lyrics') {
      if (!OPENAI_KEY) return text(res, 503, 'OPENAI_API_KEY is not set on the server');
      return send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ versions: await makeLyrics(await readJson(req)) }));
    }
    if (req.method === 'POST' && p === '/api/questions') {
      if (!OPENAI_KEY) return text(res, 503, 'OPENAI_API_KEY is not set on the server');
      return send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ questions: await makeQuestions(await readJson(req)) }));
    }
    if (req.method === 'POST' && p === '/api/speak') {
      if (!KEY || !(VOICE_F || VOICE_M)) return text(res, 503, 'Sudanese voice is not set up on the server');
      const { audio, type } = await speak(await readJson(req));
      return send(res, 200, type, audio, { 'Content-Length': audio.length });
    }
    if (req.method === 'POST' && p === '/api/song') {
      if (!KEY) return text(res, 503, 'ELEVENLABS_API_KEY is not set on the server');
      const { id, audio, type } = await makeSong(await readJson(req));
      return send(res, 200, type, audio, { 'Content-Length': audio.length, 'X-Song-Id': id, 'Access-Control-Expose-Headers': 'X-Song-Id' });
    }
    if (req.method === 'POST' && p === '/api/order') {
      const o = saveOrder(await readJson(req));
      console.log('New order', o.id, o.details.name);
      return send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ id: o.id, url: '/s/' + o.id }));
    }
    if (req.method === 'GET' && p.startsWith('/s/')) {
      const o = loadOrder(p.slice(3));
      return o ? send(res, 200, 'text/html; charset=utf-8', songPage(o)) : text(res, 404, 'not found');
    }
    if (req.method === 'GET' && p.startsWith('/audio/')) {
      const id = p.slice(7), f = path.join(DATA, 'songs', id);
      if (!/^[a-f0-9]{24}$/.test(id) || !fs.existsSync(f + '.bin')) return text(res, 404, 'not found');
      const audio = fs.readFileSync(f + '.bin');
      return send(res, 200, fs.readFileSync(f + '.type', 'utf8'), audio, { 'Content-Length': audio.length });
    }
    if (req.method === 'GET' && p === '/admin') {
      if (!authorised(req)) return send(res, 401, 'text/plain; charset=utf-8', ADMIN_PASSWORD ? 'login required' : 'Set ADMIN_PASSWORD on the server to open the orders page', { 'WWW-Authenticate': 'Basic realm="aghnitak"' });
      return send(res, 200, 'text/html; charset=utf-8', adminPage());
    }
    if (req.method === 'GET' && p === '/health') return text(res, 200, 'ok');
    if (req.method === 'GET' && p === '/lyrics-templates.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      return fs.createReadStream(path.join(__dirname, 'lyrics-templates.js')).pipe(res);
    }
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    }
    text(res, 404, 'not found');
  } catch (e) {
    console.error(e);
    text(res, e.status || (e instanceof SyntaxError ? 400 : 500), String(e.message || e));
  }
}).listen(PORT, () => console.log('أغنيتك running on http://localhost:' + PORT +
  (KEY ? '' : '  (no ElevenLabs key: demo tune only)') + (OPENAI_KEY ? '' : '  (no OpenAI key: template lyrics only)') +
  (ADMIN_PASSWORD ? '' : '  (no ADMIN_PASSWORD: /admin closed)')));
