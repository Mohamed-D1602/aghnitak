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
| Site | `index.html` | Four steps: the person and occasion → the story (qualities, phrases, memories, places, names, AI follow-up questions, story-strength meter) → the music (style, mood, tempo, voice) → lyrics, preview, order; WhatsApp sharing |
| Orders | `server.js` → `/api/order`, `/s/<id>`, `/admin` | Saves every order with all details; creates a shareable song page; `/admin` (password: `ADMIN_PASSWORD`) lists orders with the full brief for making songs by hand |
| Follow-up questions | `server.js` → `/api/questions` | ChatGPT asks 3 personal questions to bring out more song-worthy details |
| Lyrics | `server.js` → `/api/lyrics` | OpenAI Responses API writes 3 versions in Sudanese dialect |
| Song | `server.js` → `/api/song` | ElevenLabs Music sings the lyrics; ق→گ, ث→ت, ذ→د spelling for Sudanese pronunciation |
| Spoken preview | `server.js` → `/api/speak` | Reads the lyrics in a **cloned Sudanese voice** (ElevenLabs Text to Speech). The phone's built-in voices are never used, because none of them is Sudanese |

Styles: حقيبة، أغاني السيرة، دلوكة، بوب سوداني، حماسة.

## Sudanese voice (spoken preview)

No major text-to-speech service offers a Sudanese Arabic voice, so the app uses your own:

1. Record a Sudanese speaker (female and/or male) reading Sudanese text, in a quiet room, with **written consent** to clone their voice and use it commercially.
2. In ElevenLabs → Voices → create a voice clone from the recordings.
3. Copy each voice's ID and set `ELEVENLABS_VOICE_ID_F` and `ELEVENLABS_VOICE_ID_M` (or one `ELEVENLABS_VOICE_ID`).

Without a voice ID the reading option is hidden rather than using a wrong accent. `ELEVENLABS_TTS_MODEL` defaults to `eleven_v4`.

Optional settings: `ADMIN_PASSWORD` (opens /admin), `DATA_DIR` (where orders and songs are saved, default `./data`), `OPENAI_MODEL` (default `gpt-6.2-sol`), `MUSIC_MODEL` (default `music_v2`), `PORT`.

## Tests

35 end-to-end tests on a phone-sized browser, using stand-ins for OpenAI and ElevenLabs (no cost, no keys):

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
