/* Guided experiences, as data. One walkthrough per page (keyed by body[data-page]: what "Explain this page" walks through) plus the first-visit portal journey.
   A step names the real element it explains (sel; alt is used when sel is not visible, e.g. on a phone), a title and the explanation.
   The tour engine in jam.js reads this; adding or changing a tour never needs code. In production these records come from the CMS. */
window.JJ.tours = (() => {
  const s = (sel, tEn, tAr, xEn, xAr, alt) => ({ sel, alt, t: { en: tEn, ar: tAr }, x: { en: xEn, ar: xAr } });
  const j = (page, ...r) => Object.assign(s(...r), { page });
  const HEAD = s('#crumbs', 'Where you are', 'أين أنت', 'This trail shows where the page sits in the portal. Each part is a link back up.', 'يوضّح هذا المسار موقع الصفحة في البوابة. كل جزء منه رابط للعودة.');
  const REL = s('#related', 'Related content', 'محتوى مرتبط', 'Sessions and news that share the same therapeutic area, grouped by kind.', 'جلسات وأخبار تشترك في المجال العلاجي نفسه، مصنّفة بحسب النوع.');
  return {
    // The first-visit journey: one continuous tour through the real pages. Each step names the page it happens on; the engine moves between pages.
    journey: [
      j('home', '', 'Welcome to the Jamjoom Pharma HCP Portal', 'مرحبًا بك في بوابة جمجوم فارما للممارسين الصحيين', 'I am JAM, your guide here. Let me take you through the portal: its sections, how to find a product or a session, and how to ask me for help. It takes about two minutes, and you can pause or leave at any point.', 'أنا جام، مرشدك هنا. دعني آخذك في جولة في البوابة: أقسامها، وكيف تجد منتجًا أو جلسة، وكيف تطلب مساعدتي. تستغرق نحو دقيقتين، ويمكنك الإيقاف أو الخروج في أي وقت.'),
      j('home', '#dest', 'The main navigation', 'التنقل الرئيسي', 'Three sections, one step away on every page: Products, Sessions and News. Therapeutic areas live inside Products.', 'ثلاثة أقسام على بُعد خطوة في كل صفحة: المنتجات والجلسات والأخبار. المجالات العلاجية داخل قسم المنتجات.', '#menuBtn'),
      j('home', '#hero', 'Start with a question', 'ابدأ بسؤال', 'Type what you are looking for and I take you there. The three modules around my mark show what the portal is for: guided learning, clinical scenarios and your progress.', 'اكتب ما تبحث عنه وسآخذك إليه. الوحدات الثلاث حول علامتي تبيّن غاية البوابة: تعلّم موجَّه، وحالات سريرية، وتقدّمك.'),
      j('home', '#live', 'Live and upcoming sessions', 'الجلسات المباشرة والقادمة', 'Sessions with specialists, each with its speaker, date and status. One may be on air right now.', 'جلسات مع مختصين، لكل منها متحدثها وتاريخها وحالتها. قد تكون إحداها على الهواء الآن.'),
      j('home', '#products', 'Products on the home page', 'المنتجات في الصفحة الرئيسية', 'A selection of products with their pack images. Let us open the full list.', 'مجموعة من المنتجات مع صور عبواتها. لنفتح القائمة كاملة.'),
      j('products', '#filters .chips', 'Therapeutic areas', 'المجالات العلاجية', 'This is the full catalogue. Choose a therapeutic area to see only its products, or type part of a name in the filter.', 'هذه القائمة الكاملة. اختر مجالًا علاجيًا لترى منتجاته فقط، أو اكتب جزءًا من الاسم في خانة التصفية.'),
      j('products', '#pgrid .tile', 'Every product has its own page', 'لكل منتج صفحته', 'A card shows the pack image, or an illustration of the form where none was published, and the name as published. The bookmark in its corner saves it to your profile. Opening the card leads to the product page.', 'تعرض البطاقة صورة العبوة، أو رسمًا توضيحيًا للشكل الصيدلاني إن لم تُنشر صورة، والاسم كما نُشر. علامة الحفظ في زاويتها تحفظه في ملفك. فتح البطاقة يقود إلى صفحة المنتج.'),
      j('sessions', '#live', 'Live and upcoming sessions', 'الجلسات المباشرة والقادمة', 'Events with a date ahead of you. Open one to register and, on the day, to join.', 'فعاليات موعدها قادم. افتح واحدة للتسجيل، وللانضمام في يومها.', '#onair'),
      j('sessions', '#recorded', 'Recorded sessions', 'الجلسات المسجّلة', 'Sessions that already took place. Watch at any time, jump between chapters and continue where you stopped.', 'جلسات انعقدت من قبل. شاهدها في أي وقت وتنقّل بين فصولها وتابع من حيث توقفت.'),
      j('newsroom', '#nrTop', 'News, read in place', 'أخبار تُقرأ في مكانها', 'Company announcements. Choose one and the full article opens here, inside News.', 'إعلانات الشركة. اختر واحدًا وسيُفتح المقال كاملًا هنا داخل قسم الأخبار.'),
      j('newsroom', '#desk', 'Search from anywhere', 'ابحث من أي مكان', 'Search matches products, areas, sessions, speakers and announcements, from every page. Press the slash key to jump to it.', 'يطابق البحث المنتجات والمجالات والجلسات والمتحدثين والإعلانات من كل صفحة. اضغط مفتاح الشرطة المائلة للانتقال إليه.', '#menuBtn'),
      j('newsroom', '#me', 'Your account', 'حسابك', 'Sign in to save what you find, follow areas and register for sessions. Your language, saved items and preferences stay with your account.', 'سجّل الدخول لحفظ ما تجده ومتابعة المجالات والتسجيل في الجلسات. تبقى لغتك ومحفوظاتك وتفضيلاتك مع حسابك.', '#menuBtn'),
      Object.assign(j('newsroom', '#jamPanel', 'JAM, beside every page', 'جام، إلى جانب كل صفحة', 'I stay here on every page. Ask is for questions, typed or spoken. Explain this page walks you through whatever page you are on, one part at a time. That is the portal.', 'أبقى هنا في كل صفحة. «اسأل» للأسئلة كتابةً أو صوتًا. و«اشرح هذه الصفحة» يأخذك في جولة في الصفحة التي أنت فيها جزءًا جزءًا. هذه هي البوابة.', '#jam'), { self: true }),
    ],
    home: [
      s('#hero', 'The starting point', 'نقطة البداية', 'Ask a question here and I answer in the panel beside the page. My mark sits at the centre, linked to a live session, a product and the latest news.', 'اطرح سؤالًا هنا وسأجيب في اللوحة بجانب الصفحة. علامتي في المركز مرتبطة بجلسة مباشرة ومنتج وأحدث الأخبار.'),
      s('.hf-doors', 'Three ways in', 'ثلاثة مداخل', 'Products, Sessions and News, each with a live count.', 'المنتجات والجلسات والأخبار، مع عدد محدَّث لكل منها.'),
      s('#foryou', 'For you today', 'لك اليوم', 'When you are signed in, three items are ordered for you here, and each card states its reason. Signed out, this is where you sign in or create an account.', 'عند تسجيل الدخول تُرتَّب لك هنا ثلاثة عناصر وتذكر كل بطاقة سببها. ومن دون تسجيل الدخول، هنا تسجّل الدخول أو تنشئ حسابًا.'),
      s('#live', 'Live and upcoming sessions', 'الجلسات المباشرة والقادمة', 'Sessions you can register for, with speaker, date, time and status.', 'جلسات يمكنك التسجيل فيها مع المتحدث والتاريخ والوقت والحالة.'),
      s('#products', 'Featured products', 'منتجات مختارة', 'A selection of products with their pack images. Products from areas you follow come first.', 'مجموعة من المنتجات مع صور عبواتها. تأتي منتجات المجالات التي تتابعها أولًا.'),
      s('#areas', 'Products by therapeutic area', 'المنتجات بحسب المجال العلاجي', 'Each area opens the product list already filtered, with the sessions and news of that area underneath.', 'يفتح كل مجال قائمة المنتجات بعد تصفيتها، وتحتها جلسات ذلك المجال وأخباره.'),
      s('#ondemand', 'Recorded sessions', 'الجلسات المسجّلة', 'Recordings to watch at any time.', 'تسجيلات تُشاهَد في أي وقت.'),
      s('#news', 'News', 'الأخبار', 'The latest company announcements. Each opens as a full article inside News.', 'أحدث إعلانات الشركة. يُفتح كل منها مقالًا كاملًا داخل قسم الأخبار.'),
    ],
    products: [
      HEAD,
      s('#pHead', 'Products, or one therapeutic area', 'المنتجات أو مجال علاجي واحد', 'With no filter this is the whole range. Choose an area and this header becomes that area, with a Follow button.', 'من دون تصفية هذه هي المجموعة كاملة. اختر مجالًا فيصبح هذا العنوان عنوان ذلك المجال مع زر المتابعة.'),
      s('#filters .chips', 'Therapeutic areas', 'المجالات العلاجية', 'Choose an area to see only its products. The number on each chip is how many products it holds.', 'اختر مجالًا لعرض منتجاته فقط. الرقم على كل زر هو عدد منتجاته.'),
      s('.find', 'Filter by name', 'التصفية بالاسم', 'Type part of a product name to narrow the list as you type.', 'اكتب جزءًا من اسم المنتج لتضييق القائمة أثناء الكتابة.'),
      s('#pgrid .tile', 'A product card', 'بطاقة المنتج', 'The pack image, the product name as published and its area. The bookmark in the corner saves it.', 'صورة العبوة واسم المنتج كما نُشر ومجاله. علامة الحفظ في الزاوية تحفظه.'),
    ],
    product: [
      HEAD,
      s('#pdTop', 'The product', 'المنتج', 'The pack image, the name as published, its form, strength and therapeutic area. Save sits beside the title.', 'صورة العبوة والاسم كما نُشر والشكل الصيدلاني والتركيز والمجال العلاجي. زر الحفظ بجانب العنوان.'),
      s('.pd-info .acts', 'Actions', 'الإجراءات', 'Jump straight to the prescribing information for this product.', 'انتقل مباشرة إلى نشرة الوصف لهذا المنتج.'),
      s('#pdInfo', 'Prescribing information', 'نشرة الوصف', 'The prescribing information by section. On product pages I only help you find a section. I never explain or summarise it.', 'نشرة الوصف بحسب الأقسام. في صفحات المنتجات أساعدك فقط في العثور على القسم. لا أشرحه ولا ألخّصه أبدًا.'),
      s('#more', 'More in this area', 'المزيد في هذا المجال', 'Other products from the same area, so you can move sideways without going back to the list.', 'منتجات أخرى من المجال نفسه، لتتنقل بينها من دون العودة إلى القائمة.'),
      REL,
    ],
    sessions: [
      HEAD,
      s('#subnav', 'Two collections', 'مجموعتان', 'Live and upcoming events, and recordings. These links jump to each.', 'الفعاليات المباشرة والقادمة، والتسجيلات. تنقلك هذه الروابط إلى كل منهما.'),
      s('#onair', 'On air now', 'على الهواء الآن', 'When a session is live it leads the page, with its speaker and a Join button.', 'عندما تكون جلسة على الهواء تتصدّر الصفحة مع متحدثها وزر الانضمام.'),
      s('#live', 'Live and upcoming', 'مباشرة وقادمة', 'Each card shows the cover, a short description, the speaker, the date and time, and whether registration is open.', 'تعرض كل بطاقة الغلاف ووصفًا موجزًا والمتحدث والتاريخ والوقت وحالة التسجيل.'),
      s('#recorded', 'Recorded sessions', 'الجلسات المسجّلة', 'Recordings you can watch at any time, with speaker, length and publication date.', 'تسجيلات تُشاهَد في أي وقت، مع المتحدث والمدة وتاريخ النشر.'),
    ],
    webinar: [
      HEAD,
      s('#evHead', 'The session', 'الجلسة', 'Title, summary, speaker, date and time, with Register and Add to calendar. Save sits beside the title. The countdown runs to the start; on the day, Join appears here.', 'العنوان والملخص والمتحدث والتاريخ والوقت مع «سجّل» و«أضف إلى التقويم». زر الحفظ بجانب العنوان. يعدّ العدّاد حتى البدء، وفي يومها يظهر زر الانضمام هنا.'),
      s('#evAbout', 'What it covers', 'ما تتناوله', 'A description of the session and what you will take away from it.', 'وصف الجلسة وما ستخرج به منها.'),
      s('#agenda', 'Agenda', 'جدول الجلسة', 'The parts of the session with their start times.', 'أجزاء الجلسة مع أوقات بدئها.'),
      s('#speaker', 'The speaker', 'المتحدث', 'Name, title, affiliation and a short biography, with the speaker’s other sessions.', 'الاسم والصفة وجهة العمل وسيرة موجزة، مع جلسات المتحدث الأخرى.'),
      REL,
    ],
    session: [
      HEAD,
      s('#player', 'The player', 'المشغّل', 'Press play to start. Captions are available in Arabic and English.', 'اضغط التشغيل للبدء. الترجمة النصية متاحة بالعربية والإنجليزية.'),
      s('#recAbout', 'About the recording', 'عن التسجيل', 'What the session covers and what you will take away. If you stopped part-way, the place is noted here.', 'ما تتناوله الجلسة وما ستخرج به. وإذا توقفت في منتصفها يُذكر الموضع هنا.'),
      s('#chapters', 'Chapters', 'الفصول', 'Jump straight to a part of the recording. Each chapter button moves the playhead.', 'انتقل مباشرة إلى جزء من التسجيل. كل زر فصل يحرّك مؤشر التشغيل.'),
      s('#speaker', 'The speaker', 'المتحدث', 'Who presents the session, with a short biography.', 'من يقدّم الجلسة مع سيرة موجزة.'),
      REL,
    ],
    newsroom: [
      HEAD,
      s('#nrTop', 'The latest announcement', 'أحدث إعلان', 'The newest announcement leads the page. Select it to read the full article here.', 'يتصدّر أحدث إعلان الصفحة. اختره لقراءة المقال كاملًا هنا.'),
      s('#nrGrid', 'Earlier announcements', 'إعلانات سابقة', 'Each card carries the published date and headline, and opens the article in place.', 'تحمل كل بطاقة التاريخ والعنوان المنشورين وتفتح المقال في مكانه.'),
      s('#newsSheet', 'The article', 'المقال', 'The full text as published, with its image and date. Save sits beside the headline.', 'النص الكامل كما نُشر مع صورته وتاريخه. زر الحفظ بجانب العنوان.'),
      s('.nr-side', 'More news', 'أخبار أخرى', 'Every other announcement, one click away, without leaving the article view.', 'كل الإعلانات الأخرى على بُعد نقرة، من دون مغادرة عرض المقال.'),
    ],
    desk: [
      s('.hx-search', 'Search', 'البحث', 'Search matches names and titles across the whole portal.', 'يطابق البحث الأسماء والعناوين في البوابة كلها.'),
      s('.band', 'Results by kind', 'النتائج بحسب النوع', 'Results are grouped: products, areas, sessions and news. Every result opens its own page.', 'تُجمع النتائج: منتجات ومجالات وجلسات وأخبار. كل نتيجة تفتح صفحتها.'),
      s('.notice', 'Medical questions', 'الأسئلة الطبية', 'Search does not answer medical questions. Those go to an approved source or to Medical Information.', 'لا يجيب البحث عن الأسئلة الطبية. تُحال هذه إلى مصدر معتمد أو إلى المعلومات الطبية.'),
    ],
    account: [
      s('.acct-h', 'Your account', 'حسابك', 'Who is signed in and with which role. Registered, verified and administrator accounts open different levels of content.', 'من سجّل الدخول وبأي دور. تفتح الحسابات المسجّلة والموثَّقة وحسابات الإدارة مستويات مختلفة من المحتوى.'),
      s('#acctNav', 'The parts of your account', 'أقسام حسابك', 'Profile and HCP verification, what you saved and opened, your JAM conversations, preferences and security.', 'الملف وتوثيق الممارس، وما حفظته وفتحته، ومحادثاتك مع جام، والتفضيلات والأمان.'),
      s('#acctPanel', 'This section', 'هذا القسم', 'Everything here is the same record the rest of the portal uses: a saved product is the catalogue product, and a followed area changes your Home page.', 'كل ما هنا هو السجل نفسه الذي تستخدمه بقية البوابة: المنتج المحفوظ هو منتج الفهرس، والمجال المتابَع يغيّر صفحتك الرئيسية.'),
    ],
    signin: [
      s('.si-card', 'Sign in', 'تسجيل الدخول', 'Enter the e-mail and password of your account. After signing in you return to the page you came from.', 'أدخل بريد حسابك وكلمة المرور. بعد الدخول تعود إلى الصفحة التي جئت منها.', '.auth-card'),
      s('#demoBox', 'Demo accounts', 'حسابات العرض', 'For the demonstration: enter as a registered, verified or administrator account to see what each role opens.', 'للعرض التوضيحي: ادخل بحساب مسجّل أو موثَّق أو حساب إدارة لترى ما يفتحه كل دور.'),
    ],
    signup: [
      s('.auth-card', 'Create an account', 'إنشاء حساب', 'Three short parts: your sign-in details, your profession, and your confirmation that you are a healthcare professional.', 'ثلاثة أجزاء قصيرة: بيانات الدخول، ومهنتك، وإقرارك بأنك ممارس صحي.'),
      s('.auth-side', 'What an account gives you', 'ما يمنحك إياه الحساب', 'Saving, following areas, registering for sessions and content reserved for healthcare professionals.', 'الحفظ ومتابعة المجالات والتسجيل في الجلسات والمحتوى المخصّص للممارسين الصحيين.'),
    ],
  };
})();
