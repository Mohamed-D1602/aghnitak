// Full end-to-end test of أغنيتك: runs the real server against mock OpenAI/ElevenLabs
// and drives the site in a phone-sized headless browser.
// Run from the project folder:  node tests/e2e.test.js   (needs: npm i playwright && npx playwright install chromium)
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'aghnitak-'));
const { chromium } = require('playwright');
const mocks = require('./mocks');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'screens');
const MOCK_PORT = 4010, APP_PORT = 3100, BARE_PORT = 3101;
const results = [];
const mock = { calls: [], failOpenAI: false, failMusic: false };

async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('  PASS  ' + name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('  FAIL  ' + name + '\n        ' + e.message); }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function startApp(port, env) {
  const p = spawn('node', ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(port), ...env } });
  return new Promise((resolve, reject) => {
    p.stdout.on('data', d => { if (String(d).includes('running')) resolve(p); });
    p.stderr.on('data', d => process.env.DEBUG && console.error(String(d)));
    setTimeout(() => reject(new Error('server did not start')), 5000);
  });
}

async function fillStep1(page, name = 'أَحْمَد') {
  await page.fill('#name', name);
  await page.click('[data-group="rel"] >> text=أخوي');
  await page.click('[data-group="occ"] >> text="عرس"');
  await page.click('[data-next="2"]');
}
async function fillStep2(page) {
  await page.click('[data-group="qual"] >> text=كريم');
  await page.click('[data-group="qual"] >> text=سند');
  await page.fill('#phrase', 'الله كريم يا زول');
  await page.fill('#loves', 'الكورة والشاي باللبن');
  await page.fill('#story', 'دايماً بيساعد أهلو، بيقولوا عليهو الكريم');
  await page.click('[data-next="3"]');
  await page.click('[data-group="style"] >> text=حماسة');
  await page.click('[data-group="voice"] >> text=صوت رجالي');
  await page.click('[data-next="4"]');
  await page.waitForSelector('#s3:not([hidden])');
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const mockSrv = await mocks.start(MOCK_PORT, mock);
  const app = await startApp(APP_PORT, {
    OPENAI_API_KEY: 'test-openai', ELEVENLABS_API_KEY: 'test-eleven',
    ELEVENLABS_VOICE_ID_F: 'sudanese-f', ELEVENLABS_VOICE_ID_M: 'sudanese-m', ADMIN_PASSWORD: 'test-admin', DATA_DIR,
    OPENAI_BASE_URL: `http://localhost:${MOCK_PORT}`, ELEVENLABS_BASE_URL: `http://localhost:${MOCK_PORT}`
  });
  const bare = await startApp(BARE_PORT, { OPENAI_API_KEY: '', ELEVENLABS_API_KEY: '', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'aghnitak-bare-')) });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ar' };
  const URL = `http://localhost:${APP_PORT}/`;
  const START = URL + '?lang=ar';   // shared links carry the language; the welcome screen is tested separately

  console.log('\n1. Page and layout');
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  const consoleErrors = [];
  // Google Fonts can't load inside this test sandbox (no internet); that is not a site error.
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource: net::ERR_(TUNNEL|NAME|INTERNET|CONNECTION)/.test(m.text())) consoleErrors.push(m.text()); });
  page.on('pageerror', e => consoleErrors.push(e.message));
  page.on('dialog', d => d.accept());

  await test('page loads with Arabic title and right-to-left layout', async () => {
    const r = await page.goto(START);
    assert(r.status() === 200, 'status ' + r.status());
    assert((await page.title()).includes('أغنيتك'), 'title wrong');
    assert(await page.getAttribute('html', 'dir') === 'rtl', 'not RTL');
    await page.screenshot({ path: path.join(SHOTS, '1-details.png'), fullPage: true });
  });
  await test('no sideways scrolling on a small 360px phone', async () => {
    const p2 = await (await browser.newContext({ ...phone, viewport: { width: 360, height: 740 } })).newPage();
    await p2.goto(START);
    const w = await p2.evaluate(() => document.documentElement.scrollWidth);
    assert(w <= 360, 'page is ' + w + 'px wide');
    await p2.context().close();
  });
  await test('play icon points right and the price reads "$10.00" (not mirrored by Arabic layout)', async () => {
    assert((await page.innerHTML('#ico')).includes('M7 5v14l11-7z'), 'play icon points the wrong way');
    assert(await page.getAttribute('#price', 'dir') === 'ltr' && (await page.textContent('#price')) === '$10.00', 'price not protected from mirroring');
  });
  await test('buttons are big enough to tap (at least 44px tall)', async () => {
    const small = await page.$$eval('#s1 button, #s1 input', els => els.filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => e.textContent.trim() || e.id));
    assert(!small.length, 'too small: ' + small.join(', '));
  });

  console.log('\n2. Step 1: details and validation');
  await test('empty name is rejected with a clear message', async () => {
    await page.click('[data-next="2"]');
    assert((await page.textContent('#err1')).includes('اكتب الاسم'), 'no name error');
    assert(await page.isVisible('#s1'), 'moved on without a name');
  });
  await test('name without he/she, relationship and occasion is rejected', async () => {
    await page.fill('#name', 'أحمد');
    await page.click('[data-next="2"]');
    assert((await page.textContent('#err1')).includes('اختار'), 'no choice error');
  });
  await test('choosing "أخوي" sets "هو" automatically, and a wedding asks for the partner\'s name', async () => {
    await page.click('[data-group="rel"] >> text=أخوي');
    assert(await page.getAttribute('[data-group="gender"] >> text=هو', 'aria-pressed') === 'true', 'gender not set');
    await page.click('[data-group="occ"] >> text="عرس"');
    assert(await page.isVisible('#occDetail'), 'wedding detail question not shown');
    assert((await page.textContent('#occDetailLabel')).includes('العريس'), 'wrong detail label');
    await page.fill('#occDetail', 'العروس سلمى');
    await page.fill('#nick', 'حمودي');
    await page.fill('#from', 'من أخواتو');
  });
  await test('valid details move to step 2 with the name in the heading', async () => {
    await page.fill('#name', 'أَحْمَد');
    await page.click('[data-next="2"]');
    assert(await page.isVisible('#s2'), 'step 2 not shown');
    assert((await page.textContent('#s2title')).includes('أَحْمَد'), 'name missing from heading');
    assert((await page.textContent('#step-pill')).includes('٢'), 'step pill not updated');
  });
  await test('back button returns to step 1 and keeps the name', async () => {
    await page.click('#back');
    assert(await page.isVisible('#s1'), 'not back on step 1');
    assert(await page.inputValue('#name') === 'أَحْمَد', 'name lost');
    await page.click('[data-next="2"]');
  });
  await test('story strength meter rises as real details are added', async () => {
    const before = await page.$eval('#meterBar', e => parseFloat(e.style.width));
    await page.click('[data-group="qual"] >> text=كريم');
    await page.click('[data-group="qual"] >> text=سند');
    await page.fill('#phrase', 'الله كريم يا زول');
    await page.fill('#memory', 'اتربينا سوا في العمارات');
    await page.fill('#loves', 'الكورة والشاي باللبن');
    await page.fill('#hometown', 'العمارات');
    const after = await page.$eval('#meterBar', e => parseFloat(e.style.width));
    assert(after > before + 30, `meter ${before} → ${after}`);
    assert((await page.textContent('#meterText')) !== 'ضعيفة', 'meter label did not change');
  });
  await test('qualities allow at most 5 choices', async () => {
    for (const q of ['حنين', 'شجاع', 'صبور', 'قوي']) await page.click(`[data-group="qual"] >> text=${q}`);
    const n = await page.$$eval('[data-group="qual"] [aria-pressed="true"]', e => e.length);
    assert(n === 5, n + ' chosen');
  });
  await test('"ask me questions" adds 3 personal follow-up questions from the AI', async () => {
    await page.click('#askMore');
    await page.waitForSelector('#aiq2');
    assert((await page.textContent('#aiQs')).includes('أحمد'), 'questions not personal');
    await page.fill('#aiq0', 'لمّن يشوف الهلال كسب');
    await page.screenshot({ path: path.join(SHOTS, '2-story.png'), fullPage: true });
  });
  await test('step 3 offers styles including حماسة, mood and tempo', async () => {
    await page.click('[data-next="3"]');
    assert(await page.isVisible('[data-group="style"] >> text=حماسة'), 'hamasa missing');
    assert(await page.isVisible('[data-group="mood"] >> text=حنين وشوق'), 'mood missing');
    assert(await page.isVisible('[data-group="tempo"] >> text=سريع'), 'tempo missing');
    assert(await page.getAttribute('[data-group="style"] >> text=حماسة', 'aria-pressed') === 'true', 'groom wedding should default to hamasa');
    await page.click('#back');
  });

  await test('choosing "هي" switches every label and quality to the feminine form', async () => {
    const p = await (await browser.newContext(phone)).newPage();
    await p.goto(START);
    await p.fill('#name', 'سَلْمى');
    await p.click('[data-group="gender"] >> text="هي"');
    await p.click('[data-group="rel"] >> text=صاحبي/صاحبتي');
    await p.click('[data-group="occ"] >> text=تخريج');
    await p.click('[data-next="2"]');
    const t = await p.textContent('#s2');
    for (const w of ['أكتر صفاتها', 'بتقولها', 'أول ذكرى معاها', 'حاجات بتحبها', 'حلّتها أو مدينتها', 'بتتمنى ليها', 'كريمة', 'شاطرة ومجتهدة'])
      assert(t.includes(w), 'missing feminine wording: ' + w);
    for (const w of ['أكتر صفاته (', 'بيحبها', 'بيقولها'])
      assert(!t.includes(w), 'masculine wording left: ' + w);
    assert((await p.getAttribute('#wish', 'placeholder')).includes('ليها'), 'placeholder not feminine');
    assert((await p.textContent('#s2title')).includes('عنها'), 'title not feminine');
    await p.click('#back'); await p.click('[data-group="gender"] >> text="هو"'); await p.click('[data-next="2"]');
    assert((await p.textContent('#s2')).includes('أكتر صفاته ('), 'did not switch back to masculine');
    await p.context().close();
  });

  console.log('\n3. Step 3: AI lyrics (OpenAI)');
  mock.calls = [];
  await test('lyrics are written by the AI and shown without [Verse] tags', async () => {
    await page.click('[data-next="3"]');
    await page.click('[data-group="tempo"] >> text=سريع');
    await page.click('[data-group="voice"] >> text=صوت رجالي');
    await page.click('[data-next="4"]');
    await page.waitForSelector('#s3:not([hidden])');
    const text = await page.textContent('#lyrics');
    assert(text.includes('يا أحمد يا ضو العين'), 'AI lyrics not shown: ' + text.slice(0, 60));
    assert(!text.includes('[Verse]'), 'section tags visible to customer');
    assert((await page.textContent('#ptitle')) === 'يا أحمد يا ضو العين', 'player title wrong');
    await page.screenshot({ path: path.join(SHOTS, '3-preview.png'), fullPage: true });
  });
  await test('server sent the right details to OpenAI', async () => {
    const c = mock.calls.find(x => x.url.startsWith('/v1/responses'));
    assert(c, 'OpenAI not called');
    assert(c.headers.authorization === 'Bearer test-openai', 'API key not sent');
    assert(c.body.model === 'gpt-6.2-sol', 'model ' + c.body.model);
    assert(c.body.instructions.includes('Sudanese'), 'rules missing');
    for (const w of ['أَحْمَد', 'حمودي', 'ذكر (هو)', 'أخو المُهدي', 'عرس', 'العروس سلمى', 'من أخواتو', 'كريم', 'الله كريم يا زول', 'العمارات', 'الكورة', 'الهلال كسب', 'حماسة', 'سريع', 'رجالي'])
      assert(c.body.input.includes(w), 'missing in brief: ' + w);
  });
  await test('customer can edit the lyrics', async () => {
    await page.click('#edit');
    await page.fill('#lyricsEdit', 'سطر جديد يا أحمد\nسطر تاني');
    await page.click('#edit');
    assert((await page.textContent('#lyrics')).startsWith('سطر جديد'), 'edit not saved');
    assert((await page.textContent('#ptitle')) === 'سطر جديد يا أحمد', 'title not updated');
  });
  await test('"different melody" moves through the AI versions and stops after 2 free tries', async () => {
    await page.click('#regen');
    assert((await page.textContent('#lyrics')).includes('نسخة تانية'), 'version 2 not shown');
    assert((await page.textContent('#regen')).includes('١'), 'counter not ١');
    await page.click('#regen');
    assert((await page.textContent('#lyrics')).includes('نسخة تالتة'), 'version 3 not shown');
    assert(await page.isDisabled('#regen'), 'button still active after free tries');
  });

  console.log('\n4. Song preview (ElevenLabs)');
  mock.calls = [];
  await test('play asks the server for a sung song and plays it', async () => {
    await page.click('#play');
    await page.waitForFunction(() => document.querySelector('#play').getAttribute('aria-label') === 'إيقاف', null, { timeout: 8000 });
    await sleep(1200);
    const prog = await page.$eval('#prog', e => parseFloat(e.style.width));
    assert(prog > 0, 'progress bar did not move');
  });
  await test('song request uses Sudanese pronunciation spelling, hamasa style and a male voice', async () => {
    const c = mock.calls.find(x => x.url.startsWith('/v1/music'));
    assert(c, 'ElevenLabs not called');
    assert(c.headers['xi-api-key'] === 'test-eleven', 'API key not sent');
    const texts = c.body.composition_plan.chunks.map(k => k.text).join('\n');
    const styles = c.body.composition_plan.chunks[1].positive_styles;
    assert(texts.includes('نسخة تالتة'), 'current lyrics not sent');
    assert(styles.includes('Sudanese hamasa praise song'), 'hamasa style missing');
    assert(styles.includes('male lead vocal'), 'male voice missing');
    assert(styles.includes('fast upbeat tempo'), 'tempo not sent to the singer');
    assert(c.body.composition_plan.chunks[1].negative_styles.includes('Egyptian music'), 'negative styles missing');
  });
  await test('pause stops the song', async () => {
    await page.click('#play');
    assert(await page.getAttribute('#play', 'aria-label') === 'تشغيل', 'did not pause');
  });
  await test('Arabic ق→گ conversion is applied for the singer', async () => {
    mock.calls = [];
    await page.click('#edit'); await page.fill('#lyricsEdit', 'قلبي معاك يا أحمد\nهذا الفرح'); await page.click('#edit');
    await page.click('#play');
    await page.waitForFunction(() => document.querySelector('#play').getAttribute('aria-label') === 'إيقاف', null, { timeout: 8000 });
    await page.click('#play');
    const texts = mock.calls.find(x => x.url.startsWith('/v1/music')).body.composition_plan.chunks.map(k => k.text).join('\n');
    assert(texts.includes('گلبي') && texts.includes('هدا'), 'spelling not converted: ' + texts.slice(0, 80));
    assert((await page.textContent('#lyrics')).includes('قلبي'), 'customer should still see normal spelling');
  });

  console.log('\n4b. Spoken preview in a Sudanese voice');
  await test('demo reading uses the cloned Sudanese voice (male voice ID for a male song), never the phone voice', async () => {
    const p = await (await browser.newContext(phone)).newPage();
    await p.addInitScript(() => { window.__phoneVoiceUsed = false; if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__phoneVoiceUsed = true; }; });
    mock.failMusic = true; mock.calls = [];
    await p.goto(START); await fillStep1(p); await fillStep2(p);
    await p.click('#play');
    await p.waitForFunction(() => document.querySelector('#pstatus').textContent.includes('مش متاحة'), null, { timeout: 8000 });
    await sleep(800);
    const tts = mock.calls.find(x => x.url.startsWith('/v1/text-to-speech/'));
    assert(tts, 'Sudanese voice not requested');
    assert(tts.url.includes('sudanese-m'), 'wrong voice: ' + tts.url);
    assert(tts.body.model_id === 'eleven_v4', 'model ' + tts.body.model_id);
    assert(tts.body.text.includes('گلبي'), 'Sudanese spelling not applied to spoken text');
    assert(!tts.body.text.includes('['), 'section tags sent to the voice');
    assert(!(await p.evaluate(() => window.__phoneVoiceUsed)), 'phone voice was used');
    mock.failMusic = false; await p.context().close();
  });
  await test('without a Sudanese voice set up, the reading option hides instead of using a wrong accent', async () => {
    const p = await (await browser.newContext(phone)).newPage();
    mock.failMusic = true; mock.failVoice = true;
    await p.goto(START); await fillStep1(p); await fillStep2(p);
    await p.click('#play');
    await p.waitForFunction(() => document.querySelector('#singRow').hidden, null, { timeout: 8000 });
    mock.failMusic = false; mock.failVoice = false; await p.context().close();
  });

  console.log('\n5. Pay and share');
  let songUrl = '';
  await test('ordering saves the order and shares a real song page link on WhatsApp', async () => {
    await page.click('#pay');
    await page.waitForSelector('#s4:not([hidden])');
    const href = decodeURIComponent(await page.getAttribute('#wa', 'href'));
    assert(href.startsWith('https://wa.me/?text='), 'bad WhatsApp link: ' + href);
    const m = /(http:\/\/localhost:\d+\/s\/[A-Za-z0-9_-]+)/.exec(href);
    assert(m, 'no song page link in message: ' + href);
    songUrl = m[1];
    assert(await page.isVisible('#songLink'), 'song page button hidden');
    await page.screenshot({ path: path.join(SHOTS, '4-done.png'), fullPage: true });
  });
  await test('the song page shows the name, the lyrics and plays the song', async () => {
    const p = await (await browser.newContext(phone)).newPage();
    await p.goto(songUrl);
    assert((await p.textContent('h1')).includes('أَحْمَد'), 'name missing');
    assert((await p.textContent('.l')).includes('قلبي معاك'), 'lyrics missing');
    const src = await p.getAttribute('audio', 'src');
    const a = await fetch(new (require('url').URL)(src, songUrl));
    assert(a.status === 200 && (await a.arrayBuffer()).byteLength > 1000, 'audio not served');
    await p.screenshot({ path: path.join(SHOTS, '5-song-page.png'), fullPage: true });
    await p.context().close();
  });
  await test('orders page is locked, and shows every detail with the password', async () => {
    const locked = await fetch(URL + 'admin');
    assert(locked.status === 401, 'admin open without password');
    const ok = await fetch(URL + 'admin', { headers: { Authorization: 'Basic ' + Buffer.from('admin:test-admin').toString('base64') } });
    const html = await ok.text();
    assert(ok.status === 200 && html.includes('العروس سلمى') && html.includes('الله كريم يا زول'), 'order details missing');
  });
  await test('"make a new song" starts again from step 1', async () => {
    await Promise.all([page.waitForNavigation(), page.click('#again')]);
    assert(await page.isVisible('#s1'), 'not back at start');
  });
  await test('no JavaScript errors during the whole journey', async () => {
    assert(!consoleErrors.length, consoleErrors.join(' | '));
  });

  console.log('\n6. Language choice and English');
  const en = await (await browser.newContext({ ...phone, locale: 'en-GB' })).newPage();
  en.on('pageerror', e => consoleErrors.push(e.message));
  en.on('dialog', d => d.accept());
  await test('a new visitor first chooses the language on a welcome screen', async () => {
    await en.goto(URL);
    assert(await en.isVisible('#s0') && !(await en.isVisible('#s1')), 'welcome screen not shown first');
    assert(await en.isVisible('[data-start="ar"]') && await en.isVisible('[data-start="en"]'), 'language buttons missing');
    await en.screenshot({ path: path.join(SHOTS, '0-welcome.png') });
    await en.click('[data-start="en"]');
    assert(await en.isVisible('#s1'), 'did not start');
  });
  await test('"Start in English" gives an English, left-to-right app', async () => {
    assert(await en.getAttribute('html', 'dir') === 'ltr' && await en.getAttribute('html', 'lang') === 'en', 'not LTR English');
    assert((await en.textContent('#s1 h1')).includes('A song with the name'), 'heading not English');
    assert((await en.textContent('#step-pill')) === 'Step 1 of 4', 'step pill ' + await en.textContent('#step-pill'));
    assert((await en.textContent('[data-group="rel"]')).includes('Mum'), 'options not English');
    const left = await en.evaluate(() => [...document.querySelectorAll('#s1 main *:not(.hint)')].filter(e => !e.children.length && /[؀-ۿ]/.test(e.textContent)).length);
    assert(!left, left + ' Arabic texts left on the English page');
  });
  await test('the language can still be changed on step 1, then stays fixed', async () => {
    await en.fill('#name', 'Amna');
    await en.click('#lang');
    assert(await en.getAttribute('html', 'dir') === 'rtl', 'did not switch to Arabic');
    await en.click('#lang');
    assert(await en.getAttribute('html', 'dir') === 'ltr' && await en.inputValue('#name') === 'Amna', 'did not switch back or lost the name');
    await en.click('[data-group="rel"] >> text=Mum');
    await en.click('[data-group="occ"] >> text=Mother’s Day');
    await en.click('[data-next="2"]');
    assert(await en.isHidden('#lang'), 'language button still there after step 1');
  });
  await test('English labels follow he/she, and the music step has no language question', async () => {
    assert((await en.textContent('#s2title')) === 'Tell us about her: Amna', 'title ' + await en.textContent('#s2title'));
    const t = await en.textContent('#s2 main');
    assert(t.includes('Her best qualities') && t.includes('Something she always says') && !t.includes('His best'), 'not feminine English');
    await en.click('[data-group="qual"] >> text=Patient');
    await en.fill('#phrase', 'Allah kareem');
    await en.click('[data-next="3"]');
    assert(!(await en.$('[data-group="songLang"]')), 'song language asked too early');
  });
  await test('starting in English gives an English song first, with no translation', async () => {
    mock.calls = [];
    await en.click('[data-next="4"]');
    await en.waitForSelector('#s3:not([hidden])');
    const c = mock.calls.filter(x => x.url.startsWith('/v1/responses'));
    assert(c.length === 1, c.length + ' lyric requests (should be 1)');
    assert(c[0].body.instructions.includes('in ENGLISH') && !c[0].body.instructions.includes('"translations"'), 'wrong rules for the English song');
    assert(await en.getAttribute('[data-view="en"]', 'aria-selected') === 'true', 'English tab not selected');
    assert(await en.isHidden('#transBox'), 'translation shown for an English song in the English app');
    assert(await en.isHidden('#singRow'), 'Sudanese reading offered for an English song');
    await en.screenshot({ path: path.join(SHOTS, '6-english-song.png'), fullPage: true });
  });
  await test('the English song is sung in English', async () => {
    mock.calls = [];
    await en.click('#play');
    await en.waitForFunction(() => document.querySelector('#play').getAttribute('aria-label') === 'Pause', null, { timeout: 8000 });
    const music = mock.calls.find(x => x.url.startsWith('/v1/music'));
    const st = music.body.composition_plan.chunks[1];
    assert(st.positive_styles.includes('sung in clear natural English'), 'not English singing');
    assert(!st.negative_styles.includes('English lyrics'), 'English lyrics still blocked');
    await en.click('#play');
  });
  await test('the العربي tab writes the Sudanese version on demand, with an English translation', async () => {
    mock.calls = [];
    await en.click('[data-view="ar"]');
    await en.waitForFunction(() => document.querySelector('#lyrics').textContent.includes('يا أحمد'), null, { timeout: 8000 });
    const c = mock.calls.filter(x => x.url.startsWith('/v1/responses'));
    assert(c.length === 1 && c[0].body.instructions.includes('Sudanese poet') && c[0].body.instructions.includes('"translations"'), 'did not ask for Sudanese lyrics + translation');
    assert(c[0].body.input.includes('عربي سوداني'), 'song language not in brief');
    assert(!(await en.isHidden('#transBox')) && (await en.textContent('#trans')).includes('Oh Ahmed'), 'translation missing');
  });
  await test('"Both" shows the two songs for $15 without writing them again', async () => {
    mock.calls = [];
    await en.click('[data-view="both"]');
    assert(!mock.calls.some(x => x.url.startsWith('/v1/responses')), 'lyrics written again');
    assert(!(await en.isHidden('#secondBox')), 'second song hidden');
    assert((await en.textContent('#lyrics2')).includes('يا أحمد'), 'Arabic song missing in Both');
    assert(!/[؀-ۿ]/.test(await en.textContent('#lyrics')), 'first song should be the English one');
    assert((await en.textContent('#price')) === '$15.00', 'bundle price ' + await en.textContent('#price'));
    assert((await en.textContent('#pay')).includes('Order both songs'), 'pay button text');
  });
  await test('ordering both gives one English song page with both songs', async () => {
    await en.click('#pay'); await en.waitForSelector('#s4:not([hidden])');
    assert((await en.textContent('#s4 h1')) === 'Your song is ready!', 'done page not English');
    const href = decodeURIComponent(await en.getAttribute('#wa', 'href'));
    assert(href.includes('I made you a song'), 'WhatsApp message not English');
    const link = /(http:\/\/localhost:\d+\/s\/[A-Za-z0-9_-]+)/.exec(href)[1];
    const html = await (await fetch(link)).text();
    assert(html.includes('dir="ltr"') && html.includes('A song for Amna'), 'song page not English');
    assert(html.includes('يا أحمد'), 'second song missing from the song page');
  });
  await test('if OpenAI is down, an English template song is used', async () => {
    mock.failOpenAI = true;
    const p = await (await browser.newContext({ ...phone, locale: 'en-GB' })).newPage();
    await p.goto(URL + '?lang=en');
    await p.fill('#name', 'Omar');
    await p.click('[data-group="rel"] >> text=Brother'); await p.click('[data-group="occ"] >> text=Birthday');
    await p.click('[data-next="2"]'); await p.click('[data-group="qual"] >> text=Generous');
    await p.click('[data-next="3"]');
    await p.click('[data-next="4"]'); await p.waitForSelector('#s3:not([hidden])');
    const text = await p.textContent('#lyrics');
    assert(text.includes('Omar') && text.includes('generous') && text.split('\n').filter(Boolean).length >= 12, 'English fallback missing: ' + text.slice(0, 80));
    assert(!/[؀-ۿ]/.test(text) && !/undefined|null|\[/.test(text), 'broken English template');
    mock.failOpenAI = false; await p.context().close();
  });
  await en.context().close();

  console.log('\n7. When services fail');
  await test('if OpenAI is down, template lyrics are used and the site keeps working', async () => {
    mock.failOpenAI = true;
    const p = await (await browser.newContext(phone)).newPage();
    p.on('dialog', d => d.accept());
    await p.goto(START); await fillStep1(p); await fillStep2(p);
    const text = await p.textContent('#lyrics');
    assert(text.includes('أَحْمَد') && text.split('\n').filter(Boolean).length >= 16, 'fallback song too short or missing the name');
    assert(text.includes('الله كريم يا زول') && text.includes('الشاي باللبن'), 'fallback song ignores the details');
    assert(!text.includes('[') && !/undefined|null/.test(text), 'broken template text');
    mock.failOpenAI = false; await p.context().close();
  });
  await test('if ElevenLabs is down, a clear message shows and the demo tune plays', async () => {
    mock.failMusic = true;
    const p = await (await browser.newContext(phone)).newPage();
    await p.goto(START); await fillStep1(p); await fillStep2(p);
    await p.click('#play');
    await p.waitForFunction(() => document.querySelector('#pstatus').textContent.includes('مش متاحة'), null, { timeout: 8000 }).catch(() => {});
    assert((await p.textContent('#pstatus')).includes('مش متاحة'), 'no failure message');
    assert(await p.getAttribute('#play', 'aria-label') === 'إيقاف', 'demo tune did not start');
    mock.failMusic = false; await p.context().close();
  });
  await test('opening index.html directly (no server) still works with the demo', async () => {
    const p = await (await browser.newContext(phone)).newPage();
    await p.goto('file://' + path.join(ROOT, 'index.html') + '?lang=ar'); await fillStep1(p); await fillStep2(p);
    await p.click('#play');
    assert((await p.textContent('#pstatus')).includes('server.js'), 'no file-mode note');
    await p.context().close();
  });

  console.log('\n8. Security and server');
  await test('a name containing HTML code is shown as text, not run', async () => {
    const p = await (await browser.newContext(phone)).newPage();
    await p.goto(START);
    await fillStep1(p, '<img src=x onerror="window.__xss=1">');
    assert(!(await p.evaluate(() => window.__xss)), 'injected code ran');
    assert((await p.textContent('#s2title')).includes('<img'), 'name not shown as text');
    await fillStep2(p); await p.click('#pay'); await p.waitForSelector('#s4:not([hidden])');
    const link = /(http:\/\/localhost:\d+\/s\/[A-Za-z0-9_-]+)/.exec(decodeURIComponent(await p.getAttribute('#wa', 'href')))[1];
    const html = await (await fetch(link)).text();
    assert(!html.includes('<img src=x') && html.includes('&lt;img'), 'song page does not escape the name');
    await p.context().close();
  });
  await test('API keys never reach the browser', async () => {
    const html = await (await fetch(URL)).text();
    assert(!html.includes('test-openai') && !html.includes('test-eleven'), 'key found in page');
  });
  await test('server without keys answers 503 instead of crashing', async () => {
    const a = await fetch(`http://localhost:${BARE_PORT}/api/lyrics`, { method: 'POST', body: '{}' });
    const b = await fetch(`http://localhost:${BARE_PORT}/api/song`, { method: 'POST', body: '{}' });
    const c = await fetch(`http://localhost:${BARE_PORT}/api/speak`, { method: 'POST', body: '{}' });
    assert(a.status === 503 && b.status === 503 && c.status === 503, `got ${a.status}, ${b.status}, ${c.status}`);
  });
  await test('bad requests are refused cleanly (unknown page, broken data, oversized data)', async () => {
    const nf = await fetch(URL + 'nope');
    const bad = await fetch(URL + 'api/lyrics', { method: 'POST', body: 'not json' });
    const big = await fetch(URL + 'api/song', { method: 'POST', body: JSON.stringify({ lyrics: 'ا'.repeat(50000) }) });
    assert(nf.status === 404, 'unknown page ' + nf.status);
    assert(bad.status === 400 && big.status === 500, `broken ${bad.status}, oversized ${big.status}`);
    const still = await fetch(URL);
    assert(still.status === 200, 'server died after bad requests');
  });

  await browser.close(); app.kill(); bare.kill(); mockSrv.close();
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} tests passed` + (failed.length ? `, ${failed.length} failed` : ''));
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
