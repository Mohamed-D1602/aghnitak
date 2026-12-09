// أغنيتك — built-in Sudanese song templates. Used when the AI lyrics service is not available,
// and as the quality bar for the AI. Full songs (verse, chorus, verse, details, bridge, chorus),
// he/she aware, filled with the customer's own details. Lines in [brackets] are section tags.
(function (root) {
  const ONE_WORD = q => q && !/\s/.test(q);

  function build(d) {
    const f = d.gender === 'f';
    const g = (m, w) => (f ? w : m);
    const N = d.name || g('حبيبنا', 'حبيبتنا');
    const NK = d.nickname || N;
    const wedding = d.occasion === 'wedding' || d.occasion === 'engage';
    const star = wedding ? g('عريسنا', 'عروستنا') : g('حبيبنا', 'حبيبتنا');

    // Personal details stanza, all lines rhyme on ـين. Only the details given are used.
    const q = (d.qualities || []).filter(ONE_WORD).slice(0, 2);
    const details = [
      q.length === 2 ? `يا ال${q[0]} ويا ال${q[1]}… يا زينة الزينين` : q.length === 1 ? `يا ال${q[0]} يا زينة الزينين` : null,
      d.loves ? g(`يا البيحب ${d.loves} من سنين`, `يا البتحب ${d.loves} من سنين`) : null,
      d.hometown ? `يا فخر ${d.hometown} وناسها الطيبين` : null,
      wedding && d.occasionDetail ? `والليلة ${d.occasionDetail} جنبك… مبروك يا الحلوين` : null,
      d.names ? `و${d.names} ${g('معاك', 'معاكي')} فرحانين` : null,
      d.wish ? `و${d.wish}… يا رب العالمين` : null,
      d.from ? `الأغنية دي ${/^من\s/.test(d.from) ? d.from : 'من ' + d.from}… بحب سنين وسنين` : null
    ].filter(Boolean);
    const detailBlock = details.length ? ['', '[Verse]', ...details] : [];
    const phraseLines = d.phrase ? [g(`ودايماً بيقول: «${d.phrase}»`, `ودايماً بتقول: «${d.phrase}»`), `(«${d.phrase}»)`] : [];
    const song = (...parts) => parts.flat().join('\n').replace(/\n{3,}/g, '\n\n').trim();

    const occ = d.occasion, rel = d.relation, style = d.style;

    // ---------- حماسة ----------
    if (style === 'hamasa') {
      const bridge = q => ['', '[Bridge]', ...q.map(x => `${x}؟ (${NK}!)`), `${star} منو؟ (${NK}!)`];
      return [
        song('[Verse]', g(`${N} يا النوّار`, `${N} يا النوّارة`), g('يا الضو البينوّر الدار', 'يا الضو المالي الحارة'),
          g('يا الكريم وسط الكُبار', 'يا الكريمة بت الشطارة'), g('كلمتك سدّ وما بتنهار', 'كلمتك عزّ وجسارة'), '',
          '[Chorus]', g(`${N} يا الضكر… يا ود الأجاويد`, `${N} يا الدهب… يا بت الأجاويد`), g('(يا ود الأجاويد… يا ود الأجاويد)', '(يا بت الأجاويد… يا بت الأجاويد)'),
          wedding ? 'الليلة عرسك والفرح عيد' : 'الليلة فرحك والفرح عيد', '(والفرح عيد… والفرح عيد)', phraseLines, '',
          '[Verse]', g('يا سند أمك وأبوك', 'يا سند أمك وأبوكي'), g('والأهل كلهم بيعرفوك', 'والأهل كلهم بيعرفوكي'),
          g('لمّن الضيق يجي بيلاقوك', 'لمّن الضيق يجي بيلاقوكي'), g('وفي الفرح أول بيدعوك', 'وفي الفرح أول بيدعوكي'),
          detailBlock, bridge([g('الضكر منو', 'الجميلة منو'), g('الكريم منو', 'الكريمة منو'), g('سند أهلو منو', 'سند أهلها منو')]), '',
          '[Chorus]', g(`${N} يا الضكر… يا ود الأجاويد`, `${N} يا الدهب… يا بت الأجاويد`), g('(يا ود الأجاويد… يا ود الأجاويد)', '(يا بت الأجاويد… يا بت الأجاويد)')),
        song('[Verse]', g('يا الكريم يا ود الكِرام', 'يا الكريمة يا بت الكِرام'), 'بابك مفتوح على طول الأيام', 'إيدك سابقة الكلام', 'وراسك عالي وسط الزحام', '',
          '[Chorus]', g(`يا ${N} يا السيد… يا ضهر البلد`, `يا ${N} يا الست… يا ضهر البلد`), '(ضهر البلد… ضهر البلد)',
          g('الليلة فرحك يا الولد', 'الليلة فرحك يا بت البلد'), g('(يا الولد… يا الولد)', '(بت البلد… بت البلد)'), phraseLines, '',
          '[Verse]', g('يا الحنين على الصغير', 'يا الحنينة على الصغير'), g('يا البيوقّر الكبير', 'يا البتوقّر الكبير'), 'عندك الخير الكتير',
          g('وفرحنا بيك الليلة كبير', 'وفرحنا بيكي الليلة كبير'), detailBlock,
          bridge([g('منو الما بيخذل أهلو', 'منو الما بتخذل أهلها'), g('منو الكلمتو بتمشي', 'منو الكلمتها بتمشي')]), '',
          '[Chorus]', g(`يا ${N} يا السيد… يا ضهر البلد`, `يا ${N} يا الست… يا ضهر البلد`), '(ضهر البلد… ضهر البلد)'),
        song('[Verse]', g(`يا ${N} يا زين الشباب`, `يا ${N} يا زينة البنات`), g('يا الكريم يا ود الأحباب', 'يا الضحكة الحلوة البتنسّي الفات'),
          g('ساعة الضيق إنت أول من جاب', 'ساعة الضيق إنتي أول الجات'), g('وكلامك دهب ما بينعاب', 'وكلامك سكر ونبات'), '',
          '[Chorus]', g(`${N} يا الضكر… يا ضو العين`, `${N} يا الدهب… يا ضو العين`), '(يا ضو العين… يا ضو العين)', `${star} الليلة… يا الزين`, '(يا الزين… يا الزين)', phraseLines, '',
          '[Verse]', g('يا الشايل الحِمل التقيل', 'يا بت الأصول يا الأصيلة'), g('يا ود الأصول يا الأصيل', 'يا العاقلة الهادية الجميلة'),
          g('يا الحامي الجار والدخيل', 'قلبك أبيض ونيّتك جميلة'), g('وليلة فرحك ما ليها مثيل', 'وليلة فرحك ما ليها مثيلة'), detailBlock,
          bridge([g('الأصيل منو', 'الأصيلة منو'), g('الشايل الحِمل منو', 'الحنينة منو')]), '',
          '[Chorus]', g(`${N} يا الضكر… يا ضو العين`, `${N} يا الدهب… يا ضو العين`), '(يا ضو العين… يا ضو العين)')
      ];
    }

    // ---------- عرس وخطوبة (سيرة، دلوكة، بوب، حقيبة) ----------
    if (wedding) {
      const chorus = [`${N} يا ضو العين… الليلة الفرح عيد`, '(الفرح عيد… الفرح عيد)', 'ربّنا يتمّ ليكم… ويديكم العمر المديد', '(العمر المديد… العمر المديد)'];
      return [
        song('[Verse]', g(`يا ${N} يا ضي العين`, `يا ${N} يا نور العين`), g('الليلة عرسك يا الزين', 'الليلة عرسك يا بت الزين'),
          'والدلوكة دقّت دقّين', 'والزغاريد ملت الحلّتين', '', '[Chorus]', chorus, phraseLines, '',
          '[Verse]', 'من بدري الحوش مليان', 'والبخور فاح في كل مكان', 'والكل قاعد فرحان', g('وأمك بتدعي ليك بالأمان', 'وأمك بتدعي ليكي بالأمان'),
          detailBlock, '', '[Bridge]', 'صفّقوا يا جماعة… (للعرسان!)', 'زغردوا يا بنات… (للعرسان!)', 'ربّنا يتمّم… (بالخير والإحسان!)', '', '[Chorus]', chorus),
        song('[Verse]', g(`${N} يا الغالي يا الحبيب`, `${N} يا الغالية يا الحبيبة`), g('الليلة فرحك جا قريب', 'الليلة فرحك جات قريبة'),
          g('لبست الحرير وبقيت عريس', 'لبستي التوب وبقيتي عروسة حبيبة'), g('والفرحة في قلبنا ما بتغيب', 'والفرحة في قلبنا ما غريبة'), '',
          '[Chorus]', `الليلة الليلة يا ${N}… الليلة`, '(الليلة الليلة… الليلة)', 'والفرح مالي الحلّة', '(مالي الحلّة… مالي الحلّة)', phraseLines, '',
          '[Verse]', 'الحنّة نقشت الإيدين', 'والجرتق جاب الحلوين', 'والحبوبات قاعدات فرحانين', 'بيدعو ليكم بالخير يا الزينين', detailBlock,
          '', '[Chorus]', `الليلة الليلة يا ${N}… الليلة`, '(الليلة الليلة… الليلة)')
      ];
    }

    // ---------- الأم والأب ----------
    if (rel === 'mum' || occ === 'mother') {
      const chorus = [`${N} يا أمي… يا الحنينة`, '(يا الحنينة… يا الحنينة)', 'إنتي الأمان والسكينة', '(والسكينة… والسكينة)'];
      return [song('[Verse]', 'يا أمي يا ست الحبايب', 'يا ضو البيت لمّن نغيب', 'دعواتك ضلّ وسترة', 'وقلبك ليهو ألف حبيب', '',
        '[Chorus]', chorus, phraseLines, '', '[Verse]', 'ربيتينا على الطيبة', 'وصبرتي على الأيام الصعيبة', 'كل ما الدنيا تضيق',
        'بنلقى عندك الضحكة القريبة', detailBlock, '', '[Bridge]', 'منو الما بتنوم لمّن ننوم؟ (أمي!)', 'منو البتدعي لينا كل يوم؟ (أمي!)',
        'منو ست الحبايب؟ (أمي!)', '', '[Chorus]', chorus)];
    }
    if (rel === 'dad') {
      const chorus = [`${N} يا أبوي… يا السند`, '(يا السند… يا السند)', 'ربّنا يخليك لينا طول الأبد', '(طول الأبد… طول الأبد)'];
      return [song('[Verse]', 'يا أبوي يا تاج الراس', 'يا الضهر القوي وسط الناس', 'تعبت عشانا ليل ونهار', 'وما اشتكيت يوم للناس', '',
        '[Chorus]', chorus, phraseLines, '', '[Verse]', 'علّمتنا نقيف رجال', 'ونمد إيدنا في كل حال', 'كلمتك عندنا مثال', 'وسيرتك فخر وجمال',
        detailBlock, '', '[Bridge]', 'منو تاج الراس؟ (أبوي!)', 'منو الضهر والساس؟ (أبوي!)', '', '[Chorus]', chorus)];
    }

    // ---------- غربة ----------
    if (occ === 'ghurba') {
      const chorus = [g(`يا ${N} يا الغالي… قلبي معاك`, `يا ${N} يا الغالية… قلبي معاكي`), g('(قلبي معاك… قلبي معاك)', '(قلبي معاكي… قلبي معاكي)'),
        g('مهما بعدت المسافات… أنا ما بنساك', 'مهما بعدت المسافات… أنا ما بنساكي'), g('(ما بنساك… ما بنساك)', '(ما بنساكي… ما بنساكي)')];
      return [song('[Verse]', 'من بعيد بنادي عليكم', 'والشوق ساكن في الضلوع', 'يا حلّتنا يا ناسنا', 'راجعين ليكم… بعد الدموع', '',
        '[Chorus]', chorus, phraseLines, '', '[Verse]', `يا ${N} الغربة طوّلت`, 'والليالي بقت طويلة', g('بس صوتك في التلفون', 'بس صوتك في التلفون'), 'بيرجّع لي الحيلة',
        detailBlock, '', '[Bridge]', d.hometown ? `يا ${d.hometown}… (راجعين!)` : 'يا بلدنا… (راجعين!)', 'واللمّة حتكون أحلى… (إن شاء الله!)', '', '[Chorus]', chorus)];
    }

    // ---------- تخريج ونجاح ----------
    if (occ === 'grad' || occ === 'success') {
      const chorus = [`مبروك يا ${N} مبروك`, '(مبروك… مبروك)', g('يا فخر أهلك وناسك… ربنا يزيدك', 'يا فخر أهلك وناسك… ربنا يزيدك'), '(ربنا يزيدك… ربنا يزيدك)'];
      return [song('[Verse]', g(`مبروك يا ${N} يا الشاطر`, `مبروكة يا ${N} يا الشاطرة`), 'تعبك الليلة اتكلّل',
        g('رفعت راس أبوك', 'رفعتي راس أبوكي'), 'وأمك قلبها اتهلّل', d.occasionDetail ? `${d.occasionDetail}… ودي بداية المشوار` : null, '',
        '[Chorus]', chorus, phraseLines, '', '[Verse]', g('سهرت الليالي تقرا', 'سهرتي الليالي تقري'), 'والصبر كان رفيقك', 'والليلة يوم حصادك',
        'والنجاح جا في طريقك', detailBlock, '', '[Bridge]', g(`الشاطر منو؟ (${NK}!)`, `الشاطرة منو؟ (${NK}!)`), `فخرنا منو؟ (${NK}!)`, '', '[Chorus]', chorus)];
    }

    // ---------- مولود ----------
    if (occ === 'newborn') {
      const baby = d.occasionDetail || N;
      const chorus = [`${baby} يا الهديّة… يا فرحة البيت`, '(فرحة البيت… فرحة البيت)', g('نوم الهنا يا حبيبي', 'نوم الهنا يا حبيبتي'), '(نوم الهنا… نوم الهنا)'];
      return [song('[Verse]', g('يا مرحب بيك يا الصغيّر', 'يا مرحب بيكي يا الصغيّرة'), g('نوّرت البيت والحلّة', 'نوّرتي البيت والحلّة'),
        g('تكبر وتبقى زي أبوك', 'تكبري وتبقي زي أمك'), 'وتحفظك عين الله', '', '[Chorus]', chorus, phraseLines, '',
        '[Verse]', 'الحبوبة شالتك فرحانة', 'والجيران جو يباركوا', 'ربّنا يجعلك قرّة عين', g('ويحفظك ويبارك فيك', 'ويحفظك ويبارك فيكي'), detailBlock, '', '[Chorus]', chorus)];
    }

    // ---------- حب، عيد ميلاد، عيد، شكر، وغيرها ----------
    const occLine = { bday: `سنة حلوة يا ${N}… وعمرك يطول`, eid: `عيدك سعيد يا ${N}… والفرح يدوم`, thanks: `شكراً يا ${N}… على كل جميل` }[occ] || null;
    const chorus = [g(`${N} يا الغالي… ما بتتغيّر`, `${N} يا الغالية… ما بتتغيّري`), g('(ما بتتغيّر… ما بتتغيّر)', '(ما بتتغيّري… ما بتتغيّري)'),
      g('وأنا ليك يا الغالي', 'وأنا ليكي يا الغالية'), g('(يا الغالي… يا الغالي)', '(يا الغالية… يا الغالية)')];
    return [
      song('[Verse]', g(`يا ${N} يا ضي العين`, `يا ${N} يا نور العين`), g('من زمان وإنت في البال', 'من زمان وإنتي في البال'), occLine,
        'ضحكتك بتهدّي الحال', '', '[Chorus]', chorus, phraseLines, '', '[Verse]', 'يا الضحكة الحلوة', 'يا الكلمة الطيبة',
        g('يا الماشي في القلب', 'يا الماشية في القلب'), 'زي النسمة القريبة', detailBlock, '', '[Bridge]',
        g(`الغالي منو؟ (${NK}!)`, `الغالية منو؟ (${NK}!)`), g(`الحبيب منو؟ (${NK}!)`, `الحبيبة منو؟ (${NK}!)`), '', '[Chorus]', chorus),
      song('[Verse]', g(`${N} يا الطيب يا الحنين`, `${N} يا الطيبة يا الحنينة`), g('يا الضو البيونّس الحزين', 'يا الضو البيونّس الحزينة'), occLine,
        g('وجودك جنبي فرح سنين', 'وجودك جنبي فرح وسكينة'), '', '[Chorus]', `يا ${N}… يا ${NK}`, `(يا ${NK}… يا ${NK})`,
        'الدنيا بيك أحلى', '(أحلى… أحلى)', phraseLines, detailBlock, '', '[Chorus]', `يا ${N}… يا ${NK}`, `(يا ${NK}… يا ${NK})`)
    ];
  }

  // ---------- English songs (used when the AI is not available) ----------
  // d.qualitiesEn holds the English quality words; d.name may be in Arabic or English letters.
  function buildEn(d) {
    const f = d.gender === 'f';
    const g = (m, w) => (f ? w : m);
    const he = g('he', 'she'), his = g('his', 'her'), him = g('him', 'her');
    const N = d.name || g('my dear', 'my dear');
    const NK = d.nickname || N;
    const occ = d.occasion, rel = d.relation;
    const callName = { mum: 'Yumma', dad: 'Abooy', grand: 'Habooba' }[rel];
    const q = (d.qualitiesEn || []).slice(0, 3).map(x => x.toLowerCase());
    const qLine = q.length ? `So ${q.length > 1 ? q.slice(0, -1).join(', ') + ' and ' + q[q.length - 1] : q[0]}… that's who you are` : `You shine like the brightest star`;
    const occLine = {
      wedding: 'Tonight is your wedding, the whole town sings', engage: 'A ring and a promise, and joy that it brings',
      bday: 'Another year older, another year bright', eid: 'Eid Mubarak, my dear, may your days be light',
      grad: 'You worked and you made it, the cap in the air', newborn: 'A little new blessing, the answer to prayer',
      success: 'You did it, we knew it, you\'re standing so tall', ghurba: 'Though miles lie between us, I\'m home when you call',
      mother: 'For every sunrise you gave us, for all', thanks: 'For every kind thing that you did, thank you'
    }[occ] || 'Some people are home, and for me that is you';
    const phrase = d.phrase ? [`And you always say «${d.phrase}»`, `(«${d.phrase}»)`] : [];
    const details = [
      d.hometown ? `From ${d.hometown} with a heart so wide` : null,
      d.loves ? g(`He loves ${d.loves}, and we love him`, `She loves ${d.loves}, and we love her`) : null,
      d.occasionDetail && (occ === 'wedding' || occ === 'engage') ? `And ${d.occasionDetail} right by your side` : null,
      d.names ? `${d.names} are with you, full of pride` : null,
      d.wish ? `I wish you ${d.wish}, every day of your life` : null,
      d.from ? `This song is ${/^from\s/i.test(d.from) ? d.from : 'from ' + d.from}, with love inside` : null
    ].filter(Boolean);
    const detailBlock = details.length ? ['', '[Verse]', ...details] : [];
    const song = (...parts) => parts.flat().filter(x => x !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const chorus1 = [`${N}, ${N}, you're the light in my day`, `(the light in my day, the light in my day)`,
      callName ? `${callName}, ${callName}, don't you ever go away` : `${NK}, ${NK}, don't you ever go away`, `(don't ever go away)`];
    const chorus2 = [`Oh ${NK}, this one's for you`, `(this one's for you, this one's for you)`,
      `Every word, every note, every line is true`, `(every line is true)`];
    return [
      song('[Verse]', `${N}, I've been thinking 'bout the things you do`, occLine, qLine, `There's nobody else in this world like you`, '',
        '[Chorus]', chorus1, phrase, detailBlock, '', '[Bridge]', `Who's the one we love? (${NK}!)`, `Who's the one we're proud of? (${NK}!)`, '', '[Chorus]', chorus1),
      song('[Verse]', `When the world gets heavy and the night gets long`, `I think of ${N} and I find my song`, occLine, qLine, '',
        '[Chorus]', chorus2, phrase, detailBlock, '', '[Bridge]', g(`He's the reason that we smile`, `She's the reason that we smile`),
        `(${NK}! ${NK}!)`, '', '[Chorus]', chorus2)
    ];
  }

  // Mixed: English verses, Sudanese Arabic chorus taken from the Arabic template.
  function buildMix(d) {
    const ar = build(d), en = buildEn(d);
    const chorusOf = t => { const m = t.split('\n'); const i = m.indexOf('[Chorus]'); if (i < 0) return []; const out = []; for (let k = i; k < m.length && m[k] !== ''; k++) out.push(m[k]); return out; };
    return en.map((t, i) => {
      const arChorus = chorusOf(ar[i % ar.length]);
      if (!arChorus.length) return t;
      const lines = t.split('\n'), res = [];
      for (let k = 0; k < lines.length; k++) {
        if (lines[k] === '[Chorus]') { res.push(...arChorus); while (k + 1 < lines.length && lines[k + 1] !== '' && !/^\[/.test(lines[k + 1])) k++; }
        else res.push(lines[k]);
      }
      return res.join('\n');
    });
  }

  root.AghnitakTemplates = { build, buildEn, buildMix };
  if (typeof module !== 'undefined') module.exports = { build, buildEn, buildMix };
})(typeof window !== 'undefined' ? window : globalThis);
