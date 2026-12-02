# أغنيتك — Aghnitak

Personalised gift songs in Sudanese Arabic: the customer enters a name, an occasion and a few memories, gets lyrics written in Sudanese dialect, hears a preview and orders the full song.

**Status:** prototype. Payments are not connected yet.

## Try it

- **Demo (no keys needed):** open `index.html`, or the GitHub Pages link. The lyrics come from templates and the music is a simple tune made in the browser.
- **Full version (AI lyrics + sung song):** run the server with your own keys:

```bash
OPENAI_API_KEY=sk-... ELEVENLABS_API_KEY=... node server.js
# open http://localhost:3000
```

Keys stay on the server and never reach the browser. Never commit them: put them in a `.env` file (ignored by git) or your host's settings.

## How it works

| Part | File | What it does |
| --- | --- | --- |
| Site | `index.html` | Three steps: details → story and style → lyrics, preview, pay; WhatsApp sharing |
| Lyrics | `server.js` → `/api/lyrics` | OpenAI Responses API writes 3 versions in Sudanese dialect |
| Song | `server.js` → `/api/song` | ElevenLabs Music sings the lyrics; ق→گ, ث→ت, ذ→د spelling for Sudanese pronunciation |

Styles: حقيبة، أغاني السيرة، دلوكة، بوب سوداني، حماسة.

Optional settings: `OPENAI_MODEL` (default `gpt-6.2-sol`), `MUSIC_MODEL` (default `music_v2`), `PORT`.

## Tests

27 end-to-end tests on a phone-sized browser, using stand-ins for OpenAI and ElevenLabs (no cost, no keys):

```bash
npm install
npx playwright install chromium
npm test
```

## Before launch

- [ ] Stripe (or a merchant-of-record service) for payments
- [ ] Real song pages for the WhatsApp share link
- [ ] Written confirmation of commercial terms from the music supplier
- [ ] Privacy policy and terms of sale
