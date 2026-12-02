// أغنيتك — minimal server: serves index.html and turns lyrics into a sung song via the ElevenLabs Music API.
// Needs Node 18+ (built-in fetch). No npm packages.
// Run:  OPENAI_API_KEY=sk-... ELEVENLABS_API_KEY=... node server.js   → open http://localhost:3000
// Lyrics come from OpenAI (/api/lyrics); the sung song from ElevenLabs (/api/song). Keys stay on the server only.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const KEY = process.env.ELEVENLABS_API_KEY;
const MODEL = process.env.MUSIC_MODEL || 'music_v2';   // music_v1 is deprecated (removal 31 Jan 2027)

// Describe the SOUND of Sudanese music, not just the word "Sudanese".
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

// Customers see normal Arabic spelling; the singer gets Sudanese pronunciation spelling.
// Rule of thumb for Khartoum speech: ق → گ (g), ث → ت, ذ → د. Review exceptions with a Sudanese speaker.
const toSudaneseSound = s => String(s).replace(/ق/g, 'گ').replace(/ث/g, 'ت').replace(/ذ/g, 'د');

// ---------- Lyrics: OpenAI (ChatGPT) Responses API ----------
const OPENAI_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.2-sol';   // balanced model; gpt-6-luna is cheaper
const STYLE_AR = { haqiba: 'حقيبة', seera: 'أغاني السيرة للعرس', dalooka: 'دلوكة / أغاني البنات', pop: 'بوب سوداني', hamasa: 'حماسة (مدح وفخر)' };
const OCC_AR = { wedding: 'عرس', engage: 'خطوبة', bday: 'عيد ميلاد', eid: 'العيد', grad: 'تخريج', ghurba: 'حنين وغربة', mother: 'عيد الأم' };
const REL_AR = { mum: 'أمه/أمها', wife: 'زوجته', fiance: 'خطيبته', husband: 'زوجها', sib: 'أخوه/أخته', friend: 'صاحبه' };

const LYRIC_RULES = `You are an expert Sudanese poet. You write personal gift songs in authentic Khartoum Sudanese Arabic dialect — never Egyptian, Gulf or Classical Arabic.
Rules:
1. Strong, consistent rhyme (قافية) in every verse; short lines that are easy to sing or chant.
2. Use Sudanese imagery and vocabulary, but write NEW lines — never copy lines from an existing song.
3. Structure with tags: [Verse], [Chorus] with the chorus answer in (brackets), [Verse], [Bridge], [Chorus]. For حماسة the bridge is a call-and-response chant ("… منو؟ (الاسم!)").
4. Normal Arabic spelling (keep ق، ث، ذ) with تشكيل on the name and difficult words.
5. Use the personal details given; praise and love only: no tribes, weapons, war, politics, religion-based judgement, or insults.
6. Length: about 2–3 minutes when sung (16–24 lines).
Return ONLY JSON, no other text: {"versions": ["lyrics 1", "lyrics 2", "lyrics 3"]} — three clearly different versions, each with a different rhyme.`;

async function makeLyrics(b) {
  const brief = [
    `الاسم: ${String(b.name || '').slice(0, 60)}`,
    `العلاقة بالمُهدي: ${REL_AR[b.relation] || 'عزيز'}`,
    `المناسبة: ${OCC_AR[b.occasion] || 'مناسبة سعيدة'}`,
    `نوع الأغنية: ${STYLE_AR[b.style] || 'بوب سوداني'}`,
    `الصوت: ${b.voice === 'm' ? 'رجالي' : 'نسائي'}`,
    `تفاصيل شخصية: ${String(b.story || 'لا توجد').slice(0, 1500)}`
  ].join('\n');
  const res = await fetch((process.env.OPENAI_BASE_URL || 'https://api.openai.com') + '/v1/responses', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + OPENAI_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: OPENAI_MODEL, instructions: LYRIC_RULES, input: brief })
  });
  if (!res.ok) throw new Error('OpenAI ' + res.status + ': ' + (await res.text()).slice(0, 500));
  const data = await res.json();
  const text = data.output_text ||
    (data.output || []).flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('');
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const versions = (json.versions || []).map(v => String(v).trim()).filter(Boolean).slice(0, 3);
  if (!versions.length) throw new Error('no lyrics returned');
  return versions;
}

// ---------- Spoken preview in a cloned Sudanese voice (ElevenLabs Text to Speech) ----------
// No ready-made Sudanese voice exists in the big TTS services, so you clone a real Sudanese
// speaker (with written consent) in ElevenLabs and put the voice IDs here.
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

function plan({ lyrics, style, voice }) {
  const lines = toSudaneseSound(lyrics || '').split('\n').map(s => s.trim()).filter(s => s && !/^\[/.test(s)).slice(0, 16);
  if (!lines.length) throw new Error('no lyrics');
  const styles = [...GLOBAL, ...(STYLES[style] || STYLES.pop), voice === 'm' ? 'male lead vocal' : 'female lead vocal'];
  const verse = lines.slice(0, Math.ceil(lines.length / 2));
  const chorus = lines.slice(Math.ceil(lines.length / 2));
  const chunks = [
    { text: '[Intro] {instrumental, traditional Sudanese percussion and oud}', duration_ms: 8000, positive_styles: styles, negative_styles: NEGATIVE },
    { text: '[Verse]\n' + verse.join('\n'), duration_ms: 30000, positive_styles: styles, negative_styles: NEGATIVE },
    { text: '[Chorus]\n' + (chorus.length ? chorus : verse).join('\n'), duration_ms: 30000, positive_styles: [...styles, 'uplifting chorus'], negative_styles: NEGATIVE },
    { text: '[Outro] {gentle ending}', duration_ms: 7000, positive_styles: styles, negative_styles: NEGATIVE }
  ];
  return { chunks };
}

async function makeSong(body) {
  const res = await fetch((process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io') + '/v1/music?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_id: MODEL, composition_plan: plan(body) })
  });
  if (!res.ok) throw new Error('ElevenLabs ' + res.status + ': ' + (await res.text()).slice(0, 500));
  return { audio: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') || 'audio/mpeg' };
}

http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/lyrics') {
      if (!OPENAI_KEY) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('OPENAI_API_KEY is not set on the server'); }
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 20000) throw new Error('request too large'); }
      const versions = await makeLyrics(JSON.parse(raw));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ versions }));
    }
    if (req.method === 'POST' && req.url === '/api/speak') {
      if (!KEY || !(VOICE_F || VOICE_M)) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Sudanese voice is not set up on the server'); }
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 20000) throw new Error('request too large'); }
      const { audio, type } = await speak(JSON.parse(raw));
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': audio.length });
      return res.end(audio);
    }
    if (req.method === 'POST' && req.url === '/api/song') {
      if (!KEY) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('ELEVENLABS_API_KEY is not set on the server'); }
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 20000) throw new Error('request too large'); }
      const { audio, type } = await makeSong(JSON.parse(raw));
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': audio.length });
      return res.end(audio);
    }
    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/index.html'))) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    }
    res.writeHead(404); res.end('not found');
  } catch (e) {
    console.error(e);
    res.writeHead(e.status || 500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(String(e.message || e));
  }
}).listen(PORT, () => console.log('أغنيتك running on http://localhost:' + PORT + (KEY ? '' : '  (no ElevenLabs key: demo tune only)') + (OPENAI_KEY ? '' : '  (no OpenAI key: template lyrics only)')));
