/* The portal's content graph, in the shape a content API would return it.
   VERIFIED (from catalog.js, generated from content/*.json): therapeutic ranges, product names, pack images, product links,
   news headlines, dates, images and article text, all as published on jamjoompharma.com.
   DEMO CONTENT (demo: true): sessions, recordings and speakers. Jamjoom has supplied none yet, so these are fictional,
   written for the client demonstration only. Speakers are invented people with generated portraits; covers are generated images.
   Sessions are general medical education and name no product. Replace all of it with approved content before any release. */
(() => {
  const C = window.JJ_CATALOG, DR = 'Data Required from Jamjoom', DRA = 'بيانات مطلوبة من جمجوم';
  const t = (en, ar) => ({ en, ar: ar || en });
  const day = 864e5, now = Date.now(), at = (d, h = 9) => { const x = new Date(now + d * day); x.setHours(h, 0, 0, 0); return x.getTime(); };
  const E = [], R = [], rel = (from, r, to, source) => R.push({ from, rel: r, to, source: source || 'metadata' });

  // ---- verified: therapeutic ranges, products, news ----
  // Overview lines are demo copy: one neutral sentence per range, no claim about any product.
  const ABOUT = {
    'ophthalmic-solutions': t('Eye care across the clinic: the products ophthalmologists and optometrists reach for most, gathered in one range.', 'رعاية العين في العيادة: المنتجات الأكثر تداولًا لدى أطباء العيون وأخصائيي البصريات في مجموعة واحدة.'),
    'dermatology-products': t('Skin health from everyday care to specialist treatment, organised for dermatology practice.', 'صحة الجلد من العناية اليومية إلى العلاج التخصصي، مرتّبة لممارسة طب الجلدية.'),
    'cardiovascular-health': t('Cardiovascular care for long-term practice: the range used in cardiology and internal medicine clinics.', 'رعاية القلب والأوعية للممارسة طويلة الأمد: المجموعة المستخدمة في عيادات القلب والباطنة.'),
    'antibiotics': t('Anti-infective products, presented with stewardship in mind.', 'منتجات مضادة للعدوى، معروضة مع مراعاة ترشيد الاستخدام.'),
    'central-nervous-system-range': t('Neurology and psychiatry products for hospital and community practice.', 'منتجات طب الأعصاب والطب النفسي لممارسة المستشفيات والعيادات.'),
    'pain-inflammation': t('Pain and inflammation products for musculoskeletal and general practice.', 'منتجات الألم والالتهاب لممارسة العضلات والعظام والطب العام.'),
    'gastrointestinal-health': t('Gastroenterology products for the conditions seen most often in clinic.', 'منتجات الجهاز الهضمي للحالات الأكثر شيوعًا في العيادة.'),
    'diabetes-care': t('Diabetes care products for endocrinology and primary care.', 'منتجات رعاية السكري لعيادات الغدد والرعاية الأولية.'),
    'consumer-health': t('Everyday health products available without a prescription.', 'منتجات صحية يومية متاحة دون وصفة طبية.'),
    'mens-health': t('Men’s health products for urology and general practice.', 'منتجات صحة الرجل لعيادات المسالك والطب العام.'),
    'respiratory-health': t('Respiratory care. Products in this range will be listed here.', 'رعاية الجهاز التنفسي. ستُدرج منتجات هذه المجموعة هنا.'),
  };
  C.areas.forEach(a => E.push({ id: 'a-' + a.id, type: 'topic', title: t(a.en, a.ar), about: ABOUT[a.id], href: 'products.html?area=a-' + a.id, status: 'approved', source: C.range_page }));
  // Where no official pack image was published, the card shows a drawing of the pharmaceutical form read from the product name.
  // It is an illustration (no pack, no name, no label) and is captioned as one. img stays empty so nothing mistakes it for a pack.
  const FORM_ART = [[/eye\s*(oint|gel)|opht?h?[a-z.]*\s*(oint|gel)/i, 'tube'], [/eye\s*drops?|opht?h?(a|\.|thalmic)[a-z.]*\s*(solution|susp)|e\/d\b|\bud\b|minim/i, 'drops'], [/cream|ointment|\bgel\b/i, 'tube'], [/lotion|shampoo/i, 'bottle'], [/inj|vial|amp/i, 'vial'], [/sachet/i, 'sachet'], [/syrup|susp|drops|spray|solution/i, 'bottle'], [/cap(s|sul)/i, 'capsule'], [/tab|f\.?\s?c\b/i, 'tablet']];
  const formArt = name => 'img/art/form-' + ((FORM_ART.find(f => f[0].test(name)) || [0, 'generic'])[1]) + '.svg';
  let newsArt = 0;
  C.products.forEach(p => {
    E.push({ id: p.id, type: 'product', title: t(p.name), href: 'product.html?id=' + p.id, status: 'approved', area: 'a-' + p.area, img: p.img, art: p.img ? '' : formArt(p.name), source: p.source, markets: p.markets, materials: p.materials || [] });
    rel(p.id, 'in-area', 'a-' + p.area, 'jamjoompharma.com');
  });
  C.news.forEach(n => E.push({ id: n.id, type: 'news', title: t(n.title), href: 'newsroom.html?id=' + n.id, status: 'approved', published: new Date(n.date + 'T09:00:00').getTime(), source: n.source, img: n.img || 'art-' + (newsArt++ % 3 + 1) + '.svg', art: !n.img, body: n.body || [], asset: null }));   // an abstract cover where the article was published without a picture
  C.areas.forEach(a => a.news.forEach(n => rel(n, 'covers', 'a-' + a.id, 'headline')));

  // ---- demo content: speakers (fictional people, generated portraits) ----
  const ORG = t('Demo Teaching Hospital', 'المستشفى التعليمي (بيانات عرض)');
  const SP = (id, en, ar, roleEn, roleAr, bioEn, bioAr) => E.push({ id, type: 'speaker', title: t(en, ar), role: t(roleEn, roleAr), org: ORG, bio: t(bioEn, bioAr), img: 'img/speakers/' + id + '.jpg', status: 'approved', demo: true });
  SP('sp-1', 'Dr. Layla Al-Harbi', 'د. ليلى الحربي', 'Consultant Ophthalmologist', 'استشارية طب وجراحة العيون', 'Leads an anterior-segment and glaucoma clinic and teaches residents on structured follow-up. Her sessions focus on what to check, in what order, in a busy clinic.', 'تقود عيادة للجزء الأمامي من العين والجلوكوما وتدرّب الأطباء المقيمين على المتابعة المنظَّمة. تركّز جلساتها على ما يُفحص وبأي ترتيب في عيادة مزدحمة.');
  SP('sp-2', 'Dr. Omar Rahman', 'د. عمر رحمن', 'Consultant Dermatologist', 'استشاري الأمراض الجلدية', 'Runs a general dermatology service with a special interest in acne and eczema across age groups, and in helping patients keep to long-term routines.', 'يدير خدمة عامة للأمراض الجلدية مع اهتمام خاص بحب الشباب والإكزيما في مختلف الأعمار، وبمساعدة المرضى على الالتزام بالروتين طويل الأمد.');
  SP('sp-3', 'Prof. Sami Al-Nasser', 'أ.د. سامي الناصر', 'Professor of Cardiology', 'أستاذ أمراض القلب', 'Teaches preventive cardiology and chairs a hospital guideline committee. He is known for turning long guidance documents into one-page clinic pathways.', 'يدرّس طب القلب الوقائي ويرأس لجنة الإرشادات في المستشفى. يُعرف بتحويل الوثائق الإرشادية الطويلة إلى مسارات عيادية من صفحة واحدة.');
  SP('sp-4', 'Dr. Hana Yousef', 'د. هناء يوسف', 'Consultant Endocrinologist', 'استشارية الغدد الصماء والسكري', 'Works in a multidisciplinary diabetes and thyroid clinic. Her teaching centres on shared decisions and on reading results in context.', 'تعمل في عيادة متعددة التخصصات للسكري والغدة الدرقية. يتمحور تدريسها حول القرار المشترك وقراءة النتائج في سياقها.');
  SP('sp-5', 'Dr. Karim Haddad', 'د. كريم حداد', 'Consultant in Neuropsychiatry', 'استشاري الطب النفسي العصبي', 'Sees patients at the meeting point of neurology and mental health, and trains primary-care teams to recognise both early.', 'يعاين المرضى عند نقطة التقاء طب الأعصاب والصحة النفسية، ويدرّب فرق الرعاية الأولية على التعرّف المبكر عليهما.');
  SP('sp-6', 'Dr. Noura Al-Fahad', 'د. نورة الفهد', 'Consultant Gastroenterologist', 'استشارية أمراض الجهاز الهضمي', 'Runs an upper-GI clinic and an open-access endoscopy list, with an interest in when investigation changes management.', 'تدير عيادة للجهاز الهضمي العلوي وقائمة تنظير مفتوحة، مع اهتمام بالحالات التي يغيّر فيها الاستقصاء خطة العلاج.');
  SP('sp-7', 'Dr. Tariq Mansour', 'د. طارق منصور', 'Infectious Diseases Specialist', 'أخصائي الأمراض المعدية', 'Leads an antimicrobial stewardship programme that links hospital and community prescribers.', 'يقود برنامجًا لترشيد استخدام المضادات الحيوية يربط بين أطباء المستشفى والمجتمع.');
  SP('sp-8', 'Dr. Reem Saleh', 'د. ريم صالح', 'Consultant Rheumatologist', 'استشارية أمراض الروماتيزم', 'Runs a musculoskeletal clinic with physiotherapy colleagues and teaches a practical, stepwise approach to chronic joint pain.', 'تدير عيادة للعضلات والمفاصل مع زملاء العلاج الطبيعي وتدرّس مقاربة عملية متدرجة لألم المفاصل المزمن.');

  // ---- demo content: sessions. General medical education, fictional, no product named. ----
  const OP = 'ophthalmic-solutions', DE = 'dermatology-products', CA = 'cardiovascular-health', CN = 'central-nervous-system-range', AB = 'antibiotics', PA = 'pain-inflammation', GI = 'gastrointestinal-health', DI = 'diabetes-care';
  const S = (id, area, spk, title, desc, goals, parts, extra) => {
    const live = id[0] === 'w';
    E.push(Object.assign({ id, type: live ? 'live' : 'recorded', title, desc, goals, parts, speaker: spk, img: 'img/sessions/' + id + '.jpg', href: (live ? 'webinar.html' : 'session.html') + '?id=' + id, status: 'approved', demo: true, tz: 'Asia/Riyadh', asset: null }, extra));
    rel(id, 'covers', 'a-' + area, 'demo'); rel(id, 'presented-by', spk, 'demo');
  };
  S('w-0', CA, 'sp-3', t('Hypertension in everyday practice: reading the latest guidance', 'ارتفاع ضغط الدم في الممارسة اليومية: قراءة أحدث الإرشادات'),
    t('A practical walk through current hypertension guidance: how to confirm the diagnosis, set a target with the patient, and build follow-up that fits a fifteen-minute appointment.', 'جولة عملية في إرشادات ارتفاع ضغط الدم الحالية: كيف يُؤكَّد التشخيص، ويُحدَّد الهدف مع المريض، وتُبنى متابعة تناسب موعدًا مدته خمس عشرة دقيقة.'),
    [t('Confirm hypertension with out-of-office measurement', 'تأكيد ارتفاع الضغط بالقياس خارج العيادة'), t('Agree an individual target and review interval', 'الاتفاق على هدف فردي وفترة للمراجعة'), t('Recognise when to look for a secondary cause', 'معرفة متى يُبحث عن سبب ثانوي')],
    [t('Measuring well: clinic, home and ambulatory', 'القياس الجيد: العيادة والمنزل والقياس المتنقل'), t('Risk assessment and targets', 'تقييم الخطورة والأهداف'), t('Lifestyle first, and what comes next', 'نمط الحياة أولًا ثم ما يليه'), t('Cases and questions', 'حالات وأسئلة')],
    { starts: now - 20 * 6e4, minutes: 90, registration: 'open' });   // on air whenever the demo is opened
  S('w-1', OP, 'sp-1', t('Dry eye disease: from symptoms to a stepwise plan', 'جفاف العين: من الأعراض إلى خطة متدرجة'),
    t('How to take a focused history, examine the ocular surface with what is in the room, and agree a stepwise plan the patient can keep to.', 'كيف يُؤخذ تاريخ مرضي مركّز، ويُفحص سطح العين بما هو متاح في الغرفة، ويُتَّفق على خطة متدرجة يستطيع المريض الالتزام بها.'),
    [t('Separate evaporative from aqueous-deficient dry eye', 'التمييز بين الجفاف التبخّري ونقص الإفراز الدمعي'), t('Grade severity with simple clinic tests', 'تحديد الشدة باختبارات عيادية بسيطة'), t('Plan review and escalation', 'تخطيط المراجعة والتصعيد')],
    [t('Symptoms and the questions that matter', 'الأعراض والأسئلة المهمة'), t('Examining the ocular surface', 'فحص سطح العين'), t('A stepwise plan', 'خطة متدرجة'), t('When to refer', 'متى يُحال المريض')],
    { starts: at(6, 19), minutes: 60, registration: 'open' });
  S('w-2', DE, 'sp-2', t('Acne in adolescents and adults: building a long-term routine', 'حب الشباب لدى المراهقين والبالغين: بناء روتين طويل الأمد'),
    t('Acne care succeeds or fails on adherence. This session covers assessment, setting expectations, and designing a routine that still works in month six.', 'نجاح علاج حب الشباب أو فشله يعتمد على الالتزام. تتناول الجلسة التقييم، وضبط التوقعات، وتصميم روتين يستمر نفعه في الشهر السادس.'),
    [t('Assess severity and impact on the patient', 'تقييم الشدة وأثرها على المريض'), t('Set realistic timelines at the first visit', 'وضع جدول زمني واقعي في الزيارة الأولى'), t('Plan maintenance and prevent relapse', 'تخطيط المداومة والوقاية من الانتكاس')],
    [t('Adolescent and adult acne compared', 'مقارنة حب الشباب لدى المراهقين والبالغين'), t('The first consultation', 'الاستشارة الأولى'), t('Keeping to the routine', 'الالتزام بالروتين'), t('Scarring and referral', 'الندبات والإحالة')],
    { starts: at(13, 20), minutes: 45, registration: 'open' });
  S('w-3', DI, 'sp-4', t('Type 2 diabetes: individualising treatment goals', 'السكري من النوع الثاني: تفريد أهداف العلاج'),
    t('One target does not fit every patient. A case-based session on choosing goals with the person in front of you, and revisiting them as life changes.', 'هدف واحد لا يناسب كل المرضى. جلسة مبنية على الحالات حول اختيار الأهداف مع المريض الذي أمامك ومراجعتها كلما تغيّرت ظروفه.'),
    [t('Weigh age, comorbidity and preference when setting goals', 'موازنة العمر والأمراض المصاحبة ورغبة المريض عند تحديد الأهداف'), t('Use shared decision-making in a short visit', 'استخدام القرار المشترك في زيارة قصيرة'), t('Plan structured review', 'تخطيط مراجعة منظَّمة')],
    [t('Why targets differ', 'لماذا تختلف الأهداف'), t('Three patients, three goals', 'ثلاثة مرضى وثلاثة أهداف'), t('The conversation', 'الحوار مع المريض'), t('Review and questions', 'مراجعة وأسئلة')],
    { starts: at(20, 19), minutes: 60, registration: 'open' });
  S('w-4', CN, 'sp-5', t('Recognising depression in primary care', 'التعرّف على الاكتئاب في الرعاية الأولية'),
    t('Most depression is first seen outside psychiatry. This session offers a short, respectful way to ask, assess risk, and agree the next step.', 'تُشاهَد معظم حالات الاكتئاب أولًا خارج عيادات الطب النفسي. تقدّم الجلسة طريقة قصيرة ومحترمة للسؤال وتقييم الخطورة والاتفاق على الخطوة التالية.'),
    [t('Use brief screening questions well', 'استخدام أسئلة التحرّي الموجزة بكفاءة'), t('Assess risk calmly and clearly', 'تقييم الخطورة بهدوء ووضوح'), t('Know the local referral pathway', 'معرفة مسار الإحالة المحلي')],
    [t('How depression presents in clinic', 'كيف يظهر الاكتئاب في العيادة'), t('Asking the questions', 'طرح الأسئلة'), t('Risk and safety', 'الخطورة والسلامة'), t('Follow-up and referral', 'المتابعة والإحالة')],
    { starts: at(34, 19), minutes: 60, registration: 'soon' });
  S('w-5', GI, 'sp-6', t('Reflux and dyspepsia: when to investigate', 'الارتجاع وعسر الهضم: متى يُستقصى'),
    t('Common symptoms, limited endoscopy slots. A clear approach to alarm features, first steps, and who needs investigation.', 'أعراض شائعة ومواعيد تنظير محدودة. مقاربة واضحة للعلامات التحذيرية والخطوات الأولى ومن يحتاج إلى استقصاء.'),
    [t('List the alarm features that change the plan', 'تحديد العلامات التحذيرية التي تغيّر الخطة'), t('Structure a first-line approach', 'تنظيم مقاربة الخط الأول'), t('Decide who to refer and how urgently', 'تحديد من يُحال وبأي درجة استعجال')],
    [t('Symptoms and definitions', 'الأعراض والتعريفات'), t('Alarm features', 'العلامات التحذيرية'), t('First steps', 'الخطوات الأولى'), t('Referral and questions', 'الإحالة والأسئلة')],
    { starts: at(48, 20), minutes: 45, registration: 'soon' });
  S('r-1', OP, 'sp-1', t('Glaucoma follow-up: what to check at every visit', 'متابعة الجلوكوما: ما يُفحص في كل زيارة'),
    t('A checklist approach to the glaucoma review: pressure, disc, field, adherence, and the question that is easiest to forget.', 'مقاربة بقائمة تحقق لمراجعة الجلوكوما: الضغط، والقرص البصري، والمجال البصري، والالتزام، والسؤال الأسهل نسيانًا.'),
    [t('Run a consistent review in a short appointment', 'إجراء مراجعة ثابتة في موعد قصير'), t('Spot progression early', 'اكتشاف التقدّم مبكرًا'), t('Talk about adherence without blame', 'مناقشة الالتزام دون لوم')],
    [t('The five-point review', 'المراجعة ذات النقاط الخمس'), t('Reading the disc and the field', 'قراءة القرص والمجال البصري'), t('Adherence', 'الالتزام'), t('When the plan must change', 'متى يجب تغيير الخطة')], { published: at(-30), minutes: 40 });
  S('r-2', OP, 'sp-1', t('Allergic conjunctivitis: a seasonal clinic review', 'التهاب الملتحمة التحسسي: مراجعة عيادية موسمية'),
    t('Preparing for the season: recognising the patterns, advising on avoidance, and knowing which red eye is not allergy.', 'الاستعداد للموسم: التعرّف على الأنماط، والنصح بتجنّب المسببات، ومعرفة أي احمرار في العين ليس تحسسًا.'),
    [t('Recognise seasonal and perennial patterns', 'التعرّف على الأنماط الموسمية والدائمة'), t('Give practical avoidance advice', 'تقديم نصائح عملية لتجنّب المسببات'), t('Identify red flags in a red eye', 'تحديد العلامات الخطرة في احمرار العين')],
    [t('Patterns of allergic eye disease', 'أنماط أمراض العين التحسسية'), t('History and examination', 'التاريخ المرضي والفحص'), t('Advice for patients', 'نصائح للمرضى'), t('Red flags', 'العلامات الخطرة')], { published: at(-5), minutes: 35 });
  S('r-3', DE, 'sp-2', t('Atopic dermatitis: skin barrier care in daily practice', 'التهاب الجلد التأتّبي: العناية بحاجز الجلد في الممارسة اليومية'),
    t('Barrier care is the foundation of eczema management. How to explain it, how much is enough, and how to handle a flare.', 'العناية بحاجز الجلد أساس علاج الإكزيما. كيف تُشرح، وما الكمية الكافية، وكيف يُتعامل مع النوبة.'),
    [t('Explain barrier care in plain language', 'شرح العناية بالحاجز بلغة مبسّطة'), t('Write a clear daily and flare plan', 'كتابة خطة واضحة يومية وللنوبات'), t('Recognise infection and when to refer', 'التعرّف على العدوى ومتى يُحال المريض')],
    [t('The skin barrier', 'حاجز الجلد'), t('The daily plan', 'الخطة اليومية'), t('Flares', 'النوبات'), t('Children and families', 'الأطفال والأسر')], { published: at(-45), minutes: 30 });
  S('r-4', CN, 'sp-5', t('Neuropathic pain: a practical assessment', 'الألم العصبي: تقييم عملي'),
    t('Telling neuropathic from nociceptive pain at the bedside, using the history, a short examination and a validated questionnaire.', 'التمييز بين الألم العصبي والألم الناتج عن أذية نسيجية عند سرير المريض، بالتاريخ المرضي وفحص موجز واستبيان معتمد.'),
    [t('Recognise neuropathic descriptors', 'التعرّف على أوصاف الألم العصبي'), t('Perform a five-minute sensory examination', 'إجراء فحص حسّي في خمس دقائق'), t('Set expectations for treatment', 'ضبط توقعات العلاج')],
    [t('What makes pain neuropathic', 'ما الذي يجعل الألم عصبيًا'), t('The bedside examination', 'الفحص السريري'), t('Questionnaires', 'الاستبيانات'), t('Planning care', 'تخطيط الرعاية')], { published: at(-60), minutes: 25 });
  S('r-5', CA, 'sp-3', t('Lipid management after a cardiovascular event', 'ضبط الدهون بعد حدث قلبي وعائي'),
    t('The first year after an event sets the course. Targets, timing of re-testing, and how to keep the plan going after discharge.', 'السنة الأولى بعد الحدث تحدّد المسار. الأهداف، وتوقيت إعادة الفحص، وكيف تستمر الخطة بعد الخروج من المستشفى.'),
    [t('State current secondary-prevention targets', 'ذكر أهداف الوقاية الثانوية الحالية'), t('Plan re-testing and review', 'تخطيط إعادة الفحص والمراجعة'), t('Support long-term adherence', 'دعم الالتزام طويل الأمد')],
    [t('Why the first year matters', 'لماذا تهمّ السنة الأولى'), t('Targets and testing', 'الأهداف والفحوص'), t('From ward to clinic', 'من الجناح إلى العيادة'), t('Questions', 'أسئلة')], { published: at(-9), minutes: 50 });
  S('r-6', AB, 'sp-7', t('Antimicrobial stewardship in the community clinic', 'ترشيد المضادات الحيوية في عيادة المجتمع'),
    t('Small decisions, repeated daily, shape resistance. Practical stewardship for the clinic: when not to prescribe, and how to say so.', 'قرارات صغيرة تتكرر يوميًا تصنع المقاومة. ترشيد عملي في العيادة: متى لا يُوصف المضاد، وكيف يُقال ذلك.'),
    [t('Apply the principles of stewardship to common infections', 'تطبيق مبادئ الترشيد على العدوى الشائعة'), t('Use delayed prescribing well', 'استخدام الوصف المؤجَّل بكفاءة'), t('Explain the decision to patients', 'شرح القرار للمرضى')],
    [t('Why stewardship is a clinic issue', 'لماذا الترشيد شأن عيادي'), t('Common infections', 'العدوى الشائعة'), t('The conversation', 'الحوار مع المريض'), t('Measuring progress', 'قياس التقدّم')], { published: at(-18), minutes: 45 });
  S('r-7', PA, 'sp-8', t('Osteoarthritis pain: a multimodal approach', 'ألم الفُصال العظمي: مقاربة متعددة الوسائل'),
    t('Movement, weight, expectations and medicines: how the parts of an osteoarthritis plan fit together, and what to try first.', 'الحركة والوزن والتوقعات والأدوية: كيف تتكامل أجزاء خطة الفُصال العظمي وما الذي يُجرَّب أولًا.'),
    [t('Build a plan that starts with movement', 'بناء خطة تبدأ بالحركة'), t('Set shared, functional goals', 'وضع أهداف وظيفية مشتركة'), t('Know when to refer for surgery', 'معرفة متى يُحال المريض للجراحة')],
    [t('Understanding the pain', 'فهم الألم'), t('Exercise and weight', 'التمارين والوزن'), t('Medicines in context', 'الأدوية في سياقها'), t('Referral', 'الإحالة')], { published: at(-75), minutes: 30 });
  S('r-8', DI, 'sp-4', t('Thyroid disorders: interpreting common test results', 'اضطرابات الغدة الدرقية: تفسير نتائج الفحوص الشائعة'),
    t('Six result patterns that cause most of the questions, and a simple way to decide between repeat, treat and refer.', 'ستة أنماط للنتائج تثير معظم الأسئلة، وطريقة بسيطة للاختيار بين إعادة الفحص والعلاج والإحالة.'),
    [t('Read thyroid function tests systematically', 'قراءة فحوص وظائف الغدة الدرقية بمنهجية'), t('Recognise patterns that need repeating', 'التعرّف على الأنماط التي تحتاج إلى إعادة'), t('Decide when to refer', 'تحديد متى يُحال المريض')],
    [t('A system for reading results', 'منهجية لقراءة النتائج'), t('Six common patterns', 'ستة أنماط شائعة'), t('Special situations', 'حالات خاصة'), t('Questions', 'أسئلة')], { published: at(-90), minutes: 40 });
  [['r-2', 'follows', 'r-1'], ['r-5', 'follows', 'w-0']].forEach(([a, r, b]) => rel(a, r, b, 'demo'));

  // relation wording, read from either end
  const REL = {
    'in-area': [t('Therapeutic area', 'المجال العلاجي'), t('Product in this range', 'منتج في هذه المجموعة')],
    'covers': [t('Covers', 'يتناول'), t('Covered by', 'يتناوله')],
    'presented-by': [t('Presented by', 'يقدّمه'), t('Presents', 'يقدّم')],
    'follows': [t('Continues', 'تكملة لـ'), t('Continued in', 'تكملته في')],
    'about': [t('About', 'عن'), t('In the news', 'في الأخبار')],
  };

  // ---- one sample HCP. Consent and interests are what the doctor chose; events are what was observed. All of it is demonstration data. ----
  const OPH = 'a-' + OP;
  const sample = {
    label: t('Sample activity: demonstration data, not a real doctor', 'نشاط نموذجي: بيانات توضيحية وليست لطبيب حقيقي'),
    consent: { activity: true },
    interests: [OPH],
    events: [
      { kind: 'view', id: 'p588', at: at(-13) }, { kind: 'view', id: 'p588', at: at(-9) }, { kind: 'view', id: 'p588', at: at(-4) }, { kind: 'view', id: 'p588', at: at(-1) },
      { kind: 'watch', id: 'r-1', at: at(-3), progress: .3 }, { kind: 'watch', id: 'r-3', at: at(-25), progress: 1 },
    ].filter(e => E.some(x => x.id === e.id)).map(e => Object.assign(e, { sample: true })),
  };

  // ---- access: who may open what. PROVISIONAL: the real policy is Data Required from Jamjoom. One field, checked by JJ.auth.can(). ----
  const ACCESS = { live: 'member', recorded: 'member' };
  E.forEach(e => { e.access = e.access || ACCESS[e.type] || 'public'; });

  window.JJ = { entities: E, relations: R, REL, sample, now, day, catalog: C, DR, DRA };
})();
