// Stand-ins for OpenAI and ElevenLabs so the whole site can be tested without real keys or cost.
// Records every request so tests can check what the server sent.
const http = require('http');

const VERSIONS = [
  '[Verse]\nيا أحمد يا ضو العين\nقلبي معاك في الفرح\n\n[Chorus]\nأحمد يا الضكر (يا ود الأجاويد)',
  '[Verse]\nنسخة تانية يا أحمد\nيا الكريم يا ود الكرام',
  '[Verse]\nنسخة تالتة يا أحمد\nيا زين الشباب'
];

function wav(seconds = 3, rate = 8000) {           // a short quiet tone, valid audio for the browser
  const n = seconds * rate, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(i / 8) * 800), 44 + i * 2);
  return buf;
}

function start(port, state) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let body = ''; req.on('data', c => body += c);
      req.on('end', () => {
        const parsed = body ? JSON.parse(body) : null;
        state.calls.push({ url: req.url, headers: req.headers, body: parsed });
        if (req.url.startsWith('/v1/responses')) {
          if (state.failOpenAI) { res.writeHead(500); return res.end('mock openai down'); }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          const payload = /\{"questions"/.test(parsed.instructions || '')
            ? { questions: ['شنو أكتر حاجة بتضحّك أحمد؟', 'أصحابو بيوصفوه كيف؟', 'وين أحلى مكان بيحب يقعد فيه؟'] }
            : /"translations"/.test(parsed.instructions || '')
              ? { versions: VERSIONS, translations: ['[Verse]\nOh Ahmed, light of my eyes\nMy heart is with you in joy', 'Second version, Ahmed', 'Third version, Ahmed'] }
              : /in ENGLISH/.test(parsed.instructions || '')
                ? { versions: ['[Verse]\nAmna, you light up every day\nYou always know the words to say', 'Second English version', 'Third English version'] }
                : { versions: VERSIONS };
          return res.end(JSON.stringify({ output: [{ type: 'message', content: [{ type: 'output_text',
            text: 'Here you go: ' + JSON.stringify(payload) }] }] }));
        }
        if (req.url.startsWith('/v1/text-to-speech/')) {
          if (state.failVoice) { res.writeHead(500); return res.end('mock tts down'); }
          res.writeHead(200, { 'Content-Type': 'audio/wav' });
          return res.end(wav(2));
        }
        if (req.url.startsWith('/v1/music')) {
          if (state.failMusic) { res.writeHead(500); return res.end('mock elevenlabs down'); }
          res.writeHead(200, { 'Content-Type': 'audio/wav' });
          return res.end(wav());
        }
        res.writeHead(404); res.end();
      });
    }).listen(port, () => resolve(srv));
  });
}
module.exports = { start, VERSIONS };
