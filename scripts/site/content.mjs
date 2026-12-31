/** The words of every static page. Prices, dishes, hours and plans come from the restaurant's live data. */
import { SITE, esc, gluten, jod, num, hour, waLink, CATEGORY_PATHS } from './shared.mjs';

const NIDDK = 'https://www.niddk.nih.gov/health-information/digestive-diseases/celiac-disease';
const SRC = {
  facts: ['NIDDK: Definition & Facts for Celiac Disease', `${NIDDK}/definition-facts`],
  symptoms: ['NIDDK: Symptoms & Causes of Celiac Disease', `${NIDDK}/symptoms-causes`],
  diagnosis: ['NIDDK: Diagnosis of Celiac Disease', `${NIDDK}/diagnosis`],
  treatment: ['NIDDK: Treatment for Celiac Disease', `${NIDDK}/treatment`],
  diet: ['NIDDK: Eating, Diet & Nutrition for Celiac Disease', `${NIDDK}/eating-diet-nutrition`],
  sources: ['Celiac Disease Foundation: Sources of Gluten', 'https://celiac.org/gluten-free-living/what-is-gluten/sources-of-gluten/'],
  foods: ['Celiac Disease Foundation: Gluten-Free Foods', 'https://celiac.org/gluten-free-living/gluten-free-foods/'],
  fda: ['FDA: Gluten and Food Labeling', 'https://www.fda.gov/food/nutrition-education-resources-materials/gluten-and-food-labeling']
};

const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
const steps = items => `<ol>${items.map(i => `<li>${i}</li>`).join('')}</ol>`;
const section = (title, html, id = '') => `<section${id ? ` id="${id}"` : ''}><h2>${title}</h2>${html}</section>`;
const table = (caption, head, rows, cls = '') => `<div class="scroll" tabindex="0" role="region" aria-label="${esc(caption)}"><table${cls ? ` class="${cls}"` : ''}><caption>${caption}</caption><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;

export function buildContent(ctx) {
  const { business: b, products, categories, subscriptions, dishes } = ctx;
  const byId = Object.fromEntries(products.map(p => [p.id, p]));
  const inCat = id => products.filter(p => p.category === id);
  const min = arr => Math.min(...arr.map(p => p.basePrice));
  const open = b.workingHours.openTime;
  const close = b.workingHours.closeTime;
  const hoursAr = `من السبت إلى الخميس، من ${hour(open)} إلى ${hour(close)}`;
  const hoursEn = `Saturday to Thursday, ${hour(open, 'en')} to ${hour(close, 'en')}`;
  const areasAr = b.deliveryAreasAr.join('، ');
  const areasEn = b.deliveryAreasEn.join(', ');
  const wa = text => waLink(b.whatsappNumber, text);
  const phone = `<a href="tel:${b.phoneE164}" dir="ltr">${b.phoneDisplay}</a>`;
  const P = subscriptions.pricing;
  const plans = [
    { key: ['14_days', '5_meals'], ar: ['14 يوماً', '5 وجبات (الأحد إلى الخميس)'], en: ['14 days', '5 meals (Sunday to Thursday)'], meals: 10 },
    { key: ['14_days', '6_meals'], ar: ['14 يوماً', '6 وجبات (السبت إلى الخميس)'], en: ['14 days', '6 meals (Saturday to Thursday)'], meals: 12 },
    { key: ['monthly', '5_meals'], ar: ['شهر', '5 وجبات (الأحد إلى الخميس)'], en: ['One month', '5 meals (Sunday to Thursday)'], meals: 20 },
    { key: ['monthly', '6_meals'], ar: ['شهر', '6 وجبات (السبت إلى الخميس)'], en: ['One month', '6 meals (Saturday to Thursday)'], meals: 24 }
  ].map(p => ({ ...p, price: Number(P[p.key[0]]?.[p.key[1]]), name: `${p.ar[0]}، ${p.ar[1]}` })).filter(p => p.price > 0);
  const cheapestPlan = Math.min(...plans.map(p => p.price));

  // ---------- dish cards ----------
  const options = (p, en) => {
    const groups = p.optionGroups.filter(g => g.options.length > 1);
    if (!groups.length || p.category === 'main-dishes' && groups[0].options.length > 2) return '';
    const items = groups.flatMap(g => g.options.map(o => {
      const label = esc(en ? o.name : gluten(o.name_ar));
      return `<li><span>${label}</span><b data-p="${p.id}" data-d="${o.priceDelta}">${jod(o.totalPrice, en ? 'en' : 'ar')}</b></li>`;
    }));
    return `<details class="opts"><summary>${en ? 'Options and prices' : 'الخيارات والأسعار'}</summary><ul>${items.join('')}</ul></details>`;
  };
  const card = (p, { en = false, eager = false } = {}) => {
    const img = dishes[p.id];
    const name = esc(en ? p.name : gluten(p.name_ar));
    const desc = esc(en ? p.description : gluten(p.description_ar));
    const tag = p.isPreOrder24h ? `<span class="tag">${en ? 'Order 24 h ahead' : 'اطلب قبل 24 ساعة'}</span>` : '';
    return `<article class="dish" id="${p.id}">
${img ? `<img src="${img.thumb[0]}" alt="${name}" width="${img.thumb[1]}" height="${img.thumb[2]}" ${eager ? 'loading="eager"' : 'loading="lazy"'} decoding="async">` : ''}
<div class="dish-text"><h3>${name}</h3>${tag}${desc ? `<p>${desc}</p>` : ''}${options(p, en)}
<div class="buy"><b class="price" data-p="${p.id}" data-d="0">${jod(p.basePrice, en ? 'en' : 'ar')}</b>${p.available ? `<a class="btn small" href="/#order/${p.id}">${en ? 'Order' : 'اطلب'}<span class="sr"> ${name}</span></a>` : `<span class="off">${en ? 'Not available now' : 'غير متوفر الآن'}</span>`}</div></div></article>`;
  };
  const grid = (items, opt = {}) => `<div class="dishes">${items.map((p, i) => card(p, { ...opt, eager: opt.eager && i < 2 })).join('\n')}</div>`;

  const orderFaq = ['كيف أطلب؟', `اختر الطبق من <a href="/menu">المنيو</a> واضغط «اطلب»، ثم أرسل السلة على واتساب. يمكنك أيضاً الاتصال على ${phone}. ساعات العمل ${hoursAr}.`];
  const allergyFaq = ['عندي حساسية ثانية غير الجلوتين، ماذا أفعل؟', 'أخبرنا بها قبل الطلب. مطبخنا خالٍ من الجلوتين، لكن بعض الأطباق فيها حليب أو بيض أو مكسرات أو سمسم أو سمك وروبيان.'];

  const catLinks = (skip = '') => categories.filter(c => CATEGORY_PATHS[c.id] && CATEGORY_PATHS[c.id] !== skip);
  const moreMenu = skip => section('أقسام ثانية من المنيو', `<p class="chips">${catLinks(skip).map(c => `<a href="${CATEGORY_PATHS[c.id]}">${esc(c.name_ar)}</a>`).join('')}<a href="/menu">المنيو الكامل</a><a href="/subscriptions">اشتراك الوجبات</a></p>`);
  const menuCrumbs = [['الرئيسية', '/'], ['المنيو', '/menu']];
  const home = [['الرئيسية', '/']];
  const orderBtn = (cat, text = 'اطلب الآن') => [text, `/#menu/${cat}`, 'main'];
  const waBtn = text => ['اسألنا على واتساب', wa(text), 'wa'];

  // ---------- tawasi price table ----------
  const riceDishes = inCat('main-dishes').filter(p => (p.optionGroups[0]?.options.length || 0) >= 6);
  const kiloDishes = inCat('main-dishes').filter(p => (p.optionGroups[0]?.options.length || 0) === 2);
  const cell = (p, o, en) => `<b data-p="${p.id}" data-d="${o.priceDelta}">${num(o.totalPrice)}</b>`;
  const tawasiTable = en => table(en ? 'Tawasi tray prices in JOD' : 'أسعار التواصي بالدينار الأردني',
    en ? ['Dish', '1 chicken', '1.5 chickens', '2 chickens', '3 chickens', 'Lamb 2 kg', 'Lamb 3 kg'] : ['الطبق', 'دجاجة', 'دجاجة ونصف', 'دجاجتان', '3 دجاجات', 'خروف 2 كغم', 'خروف 3 كغم'],
    riceDishes.map(p => [esc(en ? p.name.replace(/\s*\(.*\)/, '') : gluten(p.name_ar).replace(/\s*\(.*\)/, '')), ...p.optionGroups[0].options.slice(0, 6).map(o => cell(p, o, en))]))
    + table(en ? 'Dishes sold by the kilo, prices in JOD' : 'أطباق تُطلب بالكيلو، الأسعار بالدينار الأردني',
      en ? ['Dish', '1 kg', '2 kg'] : ['الطبق', '1 كغم', '2 كغم'],
      kiloDishes.map(p => [esc(en ? p.name : gluten(p.name_ar)), ...p.optionGroups[0].options.map(o => cell(p, o, en))]));

  const plansTable = en => table(en ? 'Subscription plans' : 'أسعار الاشتراك',
    en ? ['Length', 'Each week', 'Total meals', 'Price', 'Per meal'] : ['المدة', 'في الأسبوع', 'عدد الوجبات', 'السعر', 'للوجبة الواحدة'],
    plans.map(p => [en ? p.en[0] : p.ar[0], en ? p.en[1] : p.ar[1], String(p.meals), `<b>${jod(p.price, en ? 'en' : 'ar')}</b>`, jod(p.price / p.meals, en ? 'en' : 'ar')]));

  const daily = inCat('daily-meals');
  const dishCount = products.filter(p => p.category !== 'drinks-extras').length;
  const cheapest = min(products.filter(p => p.category !== 'drinks-extras'));
  const guideNote = '<p class="note">هذه الصفحة للمعلومات العامة وليست نصيحة طبية. التشخيص والعلاج عند الطبيب.</p>';

  const pages = [
    // ==================================================================== menu
    {
      path: '/menu', image: 'menu', type: 'CollectionPage', short: 'المنيو', crumbs: home,
      title: "منيو خالي من الجلوتين بالأسعار في عمّان | Moe's PureBite",
      description: `تصفّح ${dishCount} طبقاً خالياً من الجلوتين في عمّان بالصور والأسعار: برجر، شاورما، بروستد، وجبات يومية، سلطات وتواصي من ${jod(cheapest)}. توصيل واستلام.`,
      h1: 'منيو خالي من الجلوتين في عمّان',
      answer: `عندنا ${dishCount} طبقاً، وكلها خالية من الجلوتين: برجر، شاورما، بروستد، وجبات يومية مع الأرز، سلطات وتواصي. الأسعار تبدأ من ${jod(cheapest)}، والطلب على واتساب للتوصيل أو الاستلام من مرج الحمام.`,
      actions: [['ابدأ الطلب', '/#menu', 'main'], waBtn("مرحباً Moe's PureBite، عندي سؤال عن المنيو.")],
      menu: categories,
      body: `<nav class="chips" aria-label="أقسام المنيو">${categories.map(c => `<a href="#cat-${c.id}">${esc(c.name_ar)}</a>`).join('')}</nav>`
        + categories.map((c, i) => section(esc(c.name_ar), `${CATEGORY_PATHS[c.id] ? `<p><a href="${CATEGORY_PATHS[c.id]}">كل التفاصيل عن قسم ${esc(c.name_ar)}</a></p>` : ''}${grid(inCat(c.id), { eager: i === 0 })}`, `cat-${c.id}`)).join('\n'),
      faq: [
        ['هل كل المنيو خالي من الجلوتين؟', 'نعم. كل الأطباق والخبز والصوصات خالية من الجلوتين، لأن المطبخ كله مخصص لهذا الأكل.'],
        ['هل المشروبات والسلطات خالية من الجلوتين أيضاً؟', 'نعم، بما فيها قطع الخبز المحمص في سلطة السيزر.'],
        orderFaq, allergyFaq
      ]
    },
    // ================================================================= burgers
    {
      path: '/menu/burgers', image: 'burgers', type: 'CollectionPage', short: 'البرجر', crumbs: menuCrumbs,
      title: "برجر لحم ودجاج خالي من الجلوتين عمّان | Moe's PureBite",
      description: `برجر لحم بقري طازج وزنجر في خبز خالٍ 100% من الجلوتين وبطاطا بزيت معزول من ${jod(min(inCat('burgers')))}. خالٍ من التلوث التبادلي في مرج الحمام، عمّان.`,
      h1: 'برجر خالي من الجلوتين في عمّان',
      answer: `نحضّر برجر لحم بقري طازج في خبز خالي من الجلوتين: كلاسيك، فاير بالهلابينو، وباربيكيو. تختار سنجل 100 غرام أو دبل 200 غرام، وحده أو وجبة مع بطاطا ومشروب، والسعر من ${jod(min(inCat('burgers')))}.`,
      actions: [orderBtn('burgers', 'اطلب برجر'), waBtn('مرحباً، عندي سؤال عن البرجر الخالي من الجلوتين.')],
      menu: categories.filter(c => c.id === 'burgers'),
      body: section('برجر اللحم', grid(inCat('burgers'), { eager: true }))
        + section('برجر الدجاج', grid(['zinger-burger', 'grilled-chicken-sandwich'].map(i => byId[i]).filter(Boolean)))
        + section('أين يختبئ الجلوتين في البرجر العادي؟', `<p>الخبز هو المصدر الأول، لكنه ليس الوحيد. في المطاعم العادية انتبه إلى:</p>${list(['خلطة اللحم، إذا أُضيف إليها البقسماط أو الطحين.', 'الصوصات المكثّفة بالطحين.', 'البطاطا المقلية في زيت قُلي فيه دجاج مغطى بالطحين.', 'سطح الشوي والسكاكين التي يمر عليها الخبز العادي.'])}<p>لهذا لا يكفي تبديل الخبز وحده. اقرأ أكثر في <a href="/gluten-free">دليل الجلوتين</a>.</p>`)
        + moreMenu('/menu/burgers'),
      faq: [
        ['هل خبز البرجر خالي من الجلوتين؟', 'نعم. كل الخبز الذي نستخدمه خالي من الجلوتين.'],
        ['هل البطاطا المقلية مناسبة لمرضى السيلياك؟', 'نعم. لا يُقلى في مطبخنا أي شيء فيه قمح، فالزيت لا يختلط بالجلوتين.'],
        ['كم سعر وجبة البرجر؟', `الساندويش من ${jod(min(inCat('burgers')))}، والوجبة مع بطاطا ومشروب بزيادة 1.5 دينار.`],
        orderFaq
      ]
    },
    // ============================================================== sandwiches
    {
      path: '/menu/sandwiches', image: 'sandwiches', type: 'CollectionPage', short: 'الساندويشات والشاورما', crumbs: menuCrumbs,
      title: "شاورما وساندويشات خالية من الجلوتين عمّان | Moe's PureBite",
      description: `شاورما دجاج، زنجر راب، فاهيتا وباربيكيو في خبز وتتبيلات خالية 100% من الجلوتين من ${jod(min(inCat('sandwiches-quesadilla')))} في عمّان. آمن تماماً لمرضى السيلياك.`,
      h1: 'شاورما وساندويشات خالية من الجلوتين',
      answer: `نعم، توجد في عمّان شاورما خالية من الجلوتين. نحضّر شاورما الدجاج بتوابل وخبز خاليين من الجلوتين مع المثومة والمخلل، ومعها زنجر وفاهيتا وباربيكيو تشيكن. الأسعار من ${jod(min(inCat('sandwiches-quesadilla')))}.`,
      actions: [orderBtn('sandwiches-quesadilla', 'اطلب ساندويش'), waBtn('مرحباً، عندي سؤال عن الساندويشات الخالية من الجلوتين.')],
      menu: categories.filter(c => c.id === 'sandwiches-quesadilla'),
      body: section('الساندويشات', grid(inCat('sandwiches-quesadilla'), { eager: true }))
        + section('هل الشاورما فيها جلوتين عادة؟', `<p>في الغالب نعم. الدجاج واللحم خاليان من الجلوتين بطبيعتهما، لكن الشاورما العادية تُلف بخبز قمح، وقد تحتوي خلطة التتبيل على طحين أو صويا صوص مصنوعة من القمح. كما أن السكين وسطح التحضير يلمسان الخبز طوال اليوم.</p><p>عندنا المطبخ كله خالٍ من الجلوتين، فلا يوجد خبز عادي يلامس طعامك.</p>`)
        + moreMenu('/menu/sandwiches'),
      faq: [
        ['من ماذا يُصنع خبز الشاورما عندكم؟', 'من خلطة خالية من الجلوتين. إذا أردت معرفة المكونات بالتفصيل، اسألنا على واتساب قبل الطلب.'],
        ['هل الزنجر المقرمش خالي من الجلوتين؟', 'نعم. تغطية الدجاج نفسها خالية من الجلوتين، ونقليه في زيت لا يدخله القمح.'],
        ['هل يمكن أن أطلب الساندويش كوجبة؟', 'نعم، بزيادة 1.5 دينار تحصل على بطاطا ومشروب.'],
        orderFaq
      ]
    },
    // ================================================================ broasted
    {
      path: '/menu/broasted', image: 'broasted', type: 'CollectionPage', short: 'الدجاج والبروستد', crumbs: menuCrumbs,
      title: "بروستد وزنجر بوكس خالي من الجلوتين عمّان | Moe's PureBite",
      description: `دجاج بروستد مقرمش بخلطة وصوصات خالية من الجلوتين ومقالي معزولة في عمّان: 4 قطع (${jod(byId['broasted-4']?.basePrice ?? 6)}) أو 8 قطع (${jod(byId['broasted-8']?.basePrice ?? 11)}) وزنجر بوكس (${jod(byId['zinger-box']?.basePrice ?? 3.99)}).`,
      h1: 'بروستد خالي من الجلوتين',
      answer: `بروستد دجاج مقرمش بتغطية خالية من الجلوتين، مع بطاطا ومثومة: 4 قطع بـ ${jod(byId['broasted-4']?.basePrice ?? 6)}، و8 قطع بـ ${jod(byId['broasted-8']?.basePrice ?? 11)}. وعندنا زنجر بوكس من 3 قطع تندر بـ ${jod(byId['zinger-box']?.basePrice ?? 3.99)}.`,
      actions: [orderBtn('chicken-boxes', 'اطلب بروستد'), waBtn('مرحباً، عندي سؤال عن البروستد الخالي من الجلوتين.')],
      menu: categories.filter(c => c.id === 'chicken-boxes'),
      body: section('البروستد والزنجر', grid(inCat('chicken-boxes'), { eager: true }))
        + section('لماذا البروستد العادي ممنوع على مريض السيلياك؟', `<p>لأن الدجاج يُغطى بطحين القمح قبل القلي. وحتى البطاطا التي تأتي معه تُقلى غالباً في الزيت نفسه، فينتقل إليها الجلوتين.</p><p>عندنا التغطية خالية من الجلوتين، والمقلاة لا يدخلها القمح، فالوجبة كلها مناسبة: الدجاج والبطاطا والصوص.</p>`)
        + moreMenu('/menu/broasted'),
      faq: [
        ['هل الصوصات خالية من الجلوتين؟', 'نعم. المثومة والهاني ماسترد والباربيكيو والصوص الخاص كلها خالية من الجلوتين.'],
        ['كم قطعة تكفي شخصين؟', 'وجبة 8 قطع محضّرة لشخصين، مع بطاطا ومثومة.'],
        ['هل البروستد مناسب للأطفال المصابين بالسيلياك؟', 'نعم من ناحية الجلوتين. وإذا كانت عند طفلك حساسية ثانية، أخبرنا قبل الطلب.'],
        orderFaq
      ]
    },
    // ============================================================= daily meals
    {
      path: '/menu/daily-meals', image: 'daily-meals', type: 'CollectionPage', short: 'الوجبات اليومية', crumbs: menuCrumbs,
      title: "وجبات غداء يومية خالية من الجلوتين عمّان | Moe's PureBite",
      description: `وجبات غداء دجاج وروبيان خالية من الجلوتين في عمّان بصويا صوص وتيمبورا خالية من القمح: برياني، كاجو وسويت أند سور بدءاً من ${jod(min(daily))}.`,
      h1: 'وجبات يومية خالية من الجلوتين',
      answer: `وجبات كاملة للغداء أو العشاء، دجاج أو روبيان مع الأرز أو البطاطا: كاجو، برياني، سويت أند سور، تيمبورا وبيتزايولا. كلها خالية من الجلوتين، والصويا صوص أيضاً، والأسعار من ${jod(min(daily))}.`,
      actions: [orderBtn('daily-meals', 'اطلب وجبتك'), ['شاهد الاشتراك', '/subscriptions', '']],
      menu: categories.filter(c => c.id === 'daily-meals'),
      body: section('وجبات اليوم', grid(daily, { eager: true }))
        + section('لماذا نهتم بالصويا صوص؟', '<p>الصويا صوص العادية تُصنع من القمح، ولهذا فإن معظم الأطباق الآسيوية لا تناسب مريض السيلياك حتى لو كانت مع الأرز. نستخدم صويا صوص خالية من الجلوتين، وعجينة تيمبورا خالية منه كذلك.</p>')
        + section('تأكل عندنا أكثر من مرة في الأسبوع؟', `<p>الاشتراك أوفر: تبدأ الخطة من ${jod(cheapestPlan)}، والجدول يتغير على أربعة أسابيع. <a href="/subscriptions">شاهد جدول الاشتراك وأسعاره</a>.</p>`)
        + moreMenu('/menu/daily-meals'),
      faq: [
        ['هل الأرز خالي من الجلوتين؟', 'نعم، الأرز خالٍ من الجلوتين بطبيعته، ونطبخه ببهارات خالية منه.'],
        ['هل عندكم خيارات بدون لحم أحمر؟', 'نعم. كل الوجبات اليومية بالدجاج أو الروبيان.'],
        ['هل يمكن طلب الوجبة لليوم نفسه؟', `نعم، خلال ساعات العمل: ${hoursAr}.`],
        orderFaq
      ]
    },
    // ================================================================== tawasi
    {
      path: '/menu/tawasi', image: 'tawasi', type: 'CollectionPage', short: 'التواصي', crumbs: menuCrumbs,
      title: "تواصي خالية من الجلوتين: مندي وكبسة عمّان | Moe's PureBite",
      description: `اطلب تواصي عائلية خالية من الجلوتين في عمّان قبل 24 ساعة: مندي، كبسة، أوزي، زرب، قدرة وكفتة بالدجاج أو الخروف بدءاً من ${jod(min(inCat('main-dishes')))} شاملة الجمعة.`,
      h1: 'تواصي خالية من الجلوتين في عمّان',
      answer: `نطبخ تواصي للعائلة والعزائم خالية من الجلوتين: مندي، كبسة، برياني، أوزي، زرب، زربيان وقدرة خليلية، بالدجاج أو لحم الخروف. الأسعار من ${jod(min(inCat('main-dishes')))}، والطلب قبل 24 ساعة، ونستقبل تواصي يوم الجمعة أيضاً.`,
      actions: [orderBtn('main-dishes', 'اختر التوصية'), ['احجز على واتساب', wa("مرحباً Moe's PureBite، أريد حجز توصية خالية من الجلوتين."), 'wa']],
      menu: categories.filter(c => c.id === 'main-dishes'),
      body: section('أسعار التواصي', `<p>السعر يشمل الأرز والدقوس مع أطباق الدجاج والخروف.</p>${tawasiTable(false)}`)
        + section('الأطباق', grid(inCat('main-dishes')))
        + section('عزيمة فيها ضيف يتجنب الجلوتين؟', `<p>أسهل حل أن يكون الطبق الرئيسي كله خالياً من الجلوتين، فيأكل الجميع من السدر نفسه ولا يحتاج الضيف طبقاً لوحده. وفي البيت انتبه إلى ثلاثة أشياء:</p>${list(['لا تضع خبز الشراك العادي تحت الأرز أو فوقه.', 'خصّص ملعقة تقديم لا تلمس الخبز.', 'قدّم المقبلات التي فيها برغل أو خبز، مثل التبولة والفتوش، بعيداً عن الطبق.'])}`)
        + moreMenu('/menu/tawasi'),
      faq: [
        ['قبل كم أطلب التوصية؟', 'قبل 24 ساعة على الأقل، لأن كل طبق يُطبخ على الطلب.'],
        ['هل تستقبلون تواصي يوم الجمعة؟', 'نعم، الجمعة للتواصي المحجوزة مسبقاً فقط.'],
        ['هل المندي والكبسة خاليان من الجلوتين عادة؟', 'الأرز واللحم خاليان منه، لكن خلطات البهارات ومكعبات المرق والخبز المقدم معها قد تحتوي عليه. عندنا كل المكونات خالية من الجلوتين.'],
        ['هل عندكم منسف؟', 'المنسف غير موجود في المنيو الحالي. أقرب الأطباق إليه الأوزي والقدرة الخليلية.']
      ]
    },
    // =================================================================== about
    {
      path: '/about', image: 'about', type: 'AboutPage', short: 'من نحن', crumbs: home,
      title: "من نحن وتصريح الغذاء والدواء عمّان | Moe's PureBite",
      description: "تعرّف على Moe's PureBite في مرج الحمام: أول مطبخ سحابي خالٍ 100% من الجلوتين في الأردن بتصريح JFDA وخصم 10% لجمعية مرضى السيلياك.",
      h1: "من هو Moe's PureBite؟",
      answer: "Moe's PureBite مطبخ في مرج الحمام في عمّان، مخصص بالكامل للأكل الخالي من الجلوتين. نقدّم التوصيل والاستلام بدون صالة طعام، ومعنا تصريح من المؤسسة العامة للغذاء والدواء لإعداد وبيع أطعمة خالية من الجلوتين.",
      actions: [['تصفح المنيو', '/menu', 'main'], ['تواصل معنا', '/contact', '']],
      body: section('لماذا بدأنا؟', '<p>مريض السيلياك لا يختار الابتعاد عن الجلوتين، بل يحتاج ذلك كل يوم. ومع هذا يصعب عليه أن يطلب برجراً أو شاورما وهو مطمئن. بدأنا المطبخ ليصير الأكل الخالي من الجلوتين تجربة ممتعة، لا مجرد بديل.</p>')
        + section('كيف نحمي طعامك من الجلوتين؟', list(['المطبخ كله خالٍ من الجلوتين، فلا يُحضّر فيه أكل عادي.', 'كل وجبة تُحضّر بمعدات وأدوات مخصصة.', 'نختار المكونات والبهارات والصوصات الخالية من الجلوتين.', 'نتبع خطوات تمنع التلوث المتبادل في كل مرحلة.']))
        + section('تصريح المؤسسة العامة للغذاء والدواء', `<p>التصريح لإعداد وبيع أطعمة خالية من الجلوتين، وصادر باسم شركة كرمنا الأردني لتوريد الأطعمة.</p><p><a href="/assets/images/jfda_cert.jpg"><img class="cert" src="${ctx.images['assets/images/jfda_cert.jpg'][0]}" alt="تصريح المؤسسة العامة للغذاء والدواء لإعداد وبيع أطعمة خالية من الجلوتين" width="${ctx.images['assets/images/jfda_cert.jpg'][1]}" height="${ctx.images['assets/images/jfda_cert.jpg'][2]}" loading="lazy" decoding="async"></a></p>`)
        + section('خصم لأعضاء جمعية السيلياك', '<p>خصم دائم 10% لأعضاء جمعية رعاية مرضى السيلياك الخيرية الأردنية. اذكر عضويتك عند الطلب.</p>'),
      faq: []
    },
    // ================================================================= contact
    {
      path: '/contact', image: 'home', type: 'ContactPage', short: 'التواصل والموقع', crumbs: home,
      title: "العنوان وساعات العمل والتوصيل عمّان | Moe's PureBite",
      description: `موقع Moe's PureBite: شارع الأميرة تغريد بن محمد 12، مرج الحمام مقابل فندق قرية العنب. هاتف/واتساب ${b.phoneDisplay}. العمل 12م–9م والتوصيل في عمّان.`,
      h1: 'التواصل والموقع وساعات العمل',
      answer: `مطبخنا في شارع الأميرة تغريد بن محمد 12، مرج الحمام، عمّان (مقابل فندق قرية العنب). نعمل ${hoursAr}، والجمعة للتواصي المحجوزة مسبقاً. للطلب والاستفسار: ${phone}، اتصالاً أو واتساب.`,
      actions: [['راسلنا على واتساب', wa("مرحباً Moe's PureBite، عندي استفسار."), 'wa'], ['افتح الموقع على الخريطة', b.mapsUrl, '']],
      body: section('ساعات العمل', table('ساعات العمل بتوقيت عمّان', ['اليوم', 'الوقت'], [['السبت إلى الخميس', `${hour(open)} – ${hour(close)}`], ['الجمعة', 'تواصي محجوزة مسبقاً فقط']]))
        + section('التوصيل إلى مناطق عمّان (مرج الحمام، عبدون، الصويفية، الدوار السابع، البنيات، دير غبار)', `${list([`<b>الاستلام:</b> من المطبخ في شارع الأميرة تغريد بن محمد 12، مرج الحمام، عمّان، بعد تأكيد الطلب.`, '<b>توصيل الطلبات:</b> عبر تطبيق أشيائي (My Things)، أو التنسيق المباشر على واتساب.', `<b>توصيل الاشتراكات:</b> ضمن ${b.deliveryRadiusKm} كم من المطبخ، ويشمل ${areasAr}، خلدا ودابوق. خارجها ننسّق معك مسبقاً.`])}<p>لا توجد صالة طعام (مطبخ سحابي للتوصيل والاستلام فقط). الدفع نقداً عند الاستلام أو عبر CliQ.</p>`)
        + section('تابعنا', `<p class="chips"><a href="${esc(b.instagramUrl)}" rel="noopener">إنستغرام</a><a href="${esc(b.facebookUrl)}" rel="noopener">فيسبوك</a></p>`),
      faq: []
    },
    // ================================================================= privacy
    {
      path: '/privacy', image: 'home', type: 'WebPage', short: 'الخصوصية', crumbs: home,
      title: "الخصوصية وسياسة الطلب والدفع وسلامة الغذاء | Moe's PureBite",
      description: 'سياسة التخزين المحلي بالمتصفح، آلية تأكيد الطلبات عبر واتساب دون بطاقات بنكية، وإجراءات عزل مسببات الحساسية الغذائية الإضافية.',
      h1: 'الخصوصية وسياسة الطلب',
      answer: 'لا نطلب منك حساباً ولا بيانات بطاقة. الموقع يحفظ لغتك وسلة مشترياتك على جهازك فقط، والطلب لا يصلنا إلا عندما ترسله بنفسك على واتساب.',
      actions: [],
      body: section('ما الذي يُحفظ على جهازك؟', '<p>اللغة التي اخترتها، ومحتويات السلة، ونسخة من بيانات المنيو لتسريع الفتح. كلها في ذاكرة المتصفح، ويمكنك حذفها من إعداداته. نستخدم أيضاً إحصاءات زيارات من Vercel لا تعتمد على ملفات تعريف الارتباط.</p>')
        + section('كيف يُؤكَّد الطلب؟', `<p>عند إنهاء الطلب يُفتح واتساب برسالة جاهزة فيها أصنافك. ترسلها إلى ${phone}، ونردّ لتأكيد الوقت والاستلام أو التوصيل. لا يوجد دفع إلكتروني في الموقع.</p>`)
        + section('الحساسية وسلامة الغذاء', '<p>مطبخنا مخصص للأكل الخالي من الجلوتين بتصريح من المؤسسة العامة للغذاء والدواء. بعض الأطباق فيها حليب أو بيض أو مكسرات أو سمسم أو سمك وروبيان. إذا كانت عندك حساسية من أي منها، اكتبها في ملاحظات الطلب قبل التحضير.</p>')
        + section('أسئلة عن الخصوصية', `<p>اتصل أو راسلنا على ${phone}.</p>`),
      faq: []
    },
    // ===================================================================== faq
    {
      path: '/faq', image: 'menu', type: 'WebPage', short: 'الأسئلة الشائعة', crumbs: home,
      title: "أسئلة شائعة عن السيلياك والتوصيل عمّان | Moe's PureBite",
      description: 'كل ما تحتاج معرفته عن أمان المطبخ لمرضى السيلياك، مناطق التوصيل في عمّان، الدفع (نقداً أو CliQ)، التواصي، وتجميد الاشتراكات في Moe\'s PureBite.',
      h1: 'الأسئلة الشائعة',
      answer: `هنا إجابات أكثر الأسئلة التي تصلنا عن الأمان لمرضى السيلياك، والطلب والتوصيل، والاشتراكات. إذا لم تجد سؤالك، راسلنا على ${phone}.`,
      actions: [['تصفح المنيو', '/menu', 'main'], waBtn("مرحباً Moe's PureBite، عندي سؤال.")],
      body: '',
      faqTitle: 'أسئلة وأجوبة',
      faq: [
        ["أين يوجد مطعم خالي من الجلوتين في عمّان؟", "Moe's PureBite مطبخ مخصص بالكامل للأكل الخالي من الجلوتين في مرج الحمام، مقابل فندق قرية العنب. الخدمة توصيل واستلام فقط."],
        ['هل الأكل آمن لمرضى السيلياك؟', 'نعم. لا يُحضّر في المطبخ أي أكل فيه جلوتين، ونستخدم معدات مخصصة وخطوات تمنع التلوث المتبادل، ومعنا <a href="/about">تصريح من المؤسسة العامة للغذاء والدواء</a>.'],
        ['ما الفرق بينكم وبين مطعم عادي عنده «خيار خالي من الجلوتين»؟', 'في المطعم العادي قد يلمس طعامك سطحاً أو زيتاً أو سكيناً فيه بقايا قمح. عندنا المطبخ كله خالٍ من الجلوتين، فلا يوجد مصدر للتلوث من الأساس.'],
        ['ما الأطباق الموجودة؟', `<a href="/menu/burgers">برجر</a>، <a href="/menu/sandwiches">شاورما وساندويشات</a>، <a href="/menu/broasted">بروستد وزنجر</a>، <a href="/menu/daily-meals">وجبات يومية</a>، سلطات، و<a href="/menu/tawasi">تواصي</a> مثل المندي والكبسة.`],
        orderFaq,
        ['هل يوجد توصيل؟', `نعم. توصيل الطلبات عبر تطبيق أشيائي (My Things)، وتوصيل الاشتراكات ضمن ${b.deliveryRadiusKm} كم من مرج الحمام. ويمكنك الاستلام من المطبخ.`],
        ['هل توصلون إلى إربد أو الزرقاء؟', 'منطقة التوصيل المعتادة هي عمّان القريبة من مرج الحمام. للأماكن الأبعد راسلنا مسبقاً لنرى إن كان التنسيق ممكناً.'],
        ['ما ساعات العمل؟', `${hoursAr}. الجمعة للتواصي المحجوزة مسبقاً.`],
        ['هل يمكن الجلوس في المطعم؟', 'لا، لا توجد صالة طعام. الخدمة توصيل واستلام فقط.'],
        ['قبل كم أطلب التواصي؟', 'قبل 24 ساعة على الأقل.'],
        ['كم سعر الاشتراك؟', `يبدأ من ${jod(cheapestPlan)} لـ 14 يوماً. كل الخطط والجدول في <a href="/subscriptions">صفحة الاشتراكات</a>.`],
        ['هل يوجد خصم لمرضى السيلياك؟', 'نعم، خصم دائم 10% لأعضاء جمعية رعاية مرضى السيلياك الخيرية الأردنية.'],
        ['هل الأكل مناسب لحساسية القمح؟', 'الأكل لا يحتوي على قمح. إذا كانت حساسيتك شديدة أو عندك حساسية ثانية، أخبرنا بها قبل الطلب واسأل طبيبك.'],
        ['هل الأكل الخالي من الجلوتين ينحّف؟', 'ليس بالضرورة. السعرات تعتمد على الطبق نفسه، ولا يوجد دليل على أن ترك الجلوتين يفيد من لا يعاني من مشكلة معه.'],
        allergyFaq
      ]
    },
    // ================================================================== celiac
    {
      path: '/celiac', image: 'about', type: 'Article', short: 'دليل السيلياك', crumbs: home,
      title: "دليل مرض السيلياك والأكل المسموح | Moe's PureBite عمّان",
      description: 'دليل طبي موثّق لمرض السيلياك: الأعراض عند الكبار والأطفال، الفحص قبل ترك الجلوتين، جدول الأكل المسموح والممنوع، والفرق عن حساسية القمح.',
      h1: 'مرض السيلياك: الأعراض والفحص والأكل',
      answer: 'السيلياك مرض مناعي مزمن: عندما يأكل المصاب به الجلوتين، يهاجم جهاز المناعة بطانة الأمعاء الدقيقة ويؤذيها. يصيب نحو 1% من الناس، وعلاجه حمية خالية من الجلوتين مدى الحياة تحت إشراف الطبيب.',
      actions: [['ماذا آكل؟', '#food', 'main'], ['أين يوجد الجلوتين؟', '/gluten-free', '']],
      body: section('ما أعراض السيلياك؟', `<p>تختلف من شخص لآخر، وبعض المصابين لا يشعرون بشيء مع أن الضرر مستمر.</p>${list(['<b>في الجهاز الهضمي:</b> إسهال مزمن أو إمساك، انتفاخ وغازات، ألم في البطن، غثيان أو قيء.', '<b>خارج الجهاز الهضمي:</b> تعب، ألم في العظام والمفاصل، صداع، اكتئاب أو قلق، تقرحات في الفم، تأخر الحمل، وطفح جلدي فيه حكة وفقاعات.', '<b>عند الأطفال:</b> بطء في النمو وقصر القامة، نقص الوزن، تأخر البلوغ، ضرر في مينا الأسنان، وتغيّر في المزاج.'])}`, 'symptoms')
        + section('كيف يُشخّص؟', `<p>يبدأ الطبيب عادة بفحص دم يبحث عن أجسام مضادة، ثم يؤكد التشخيص غالباً بخزعة من الأمعاء الدقيقة عن طريق المنظار.</p><p class="warn"><b>لا تترك الجلوتين قبل الفحص.</b> إذا بدأت الحمية مبكراً فقد تظهر النتيجة سلبية وأنت مصاب.</p><p>يزيد الاحتمال إذا كان أحد الوالدين أو الإخوة أو الأبناء مصاباً، أو إذا كان الشخص مصاباً بالسكري من النوع الأول.</p>`, 'diagnosis')
        + section('ما العلاج؟', '<p>حمية خالية من الجلوتين مدى الحياة. يتحسن كثيرون خلال أيام إلى أسابيع، ويحتاج التئام الأمعاء وقتاً أطول. قد يفحص الطبيب نقص الحديد والفيتامينات، ومن المفيد زيارة أخصائي تغذية في البداية.</p>', 'treatment')
        + section('ماذا يأكل مريض السيلياك؟', table('قائمة أكل مرضى السيلياك', ['النوع', 'مسموح', 'ممنوع'], [
          ['الحبوب', 'أرز، ذرة، كينوا، حنطة سوداء', 'قمح، شعير، جاودار، برغل، فريكة، سميد'],
          ['الخبز والمعجنات', 'المكتوب عليها «خالي من الجلوتين»', 'الخبز العادي، الشراك، الكيك، البسكويت'],
          ['اللحوم والبيض', 'لحم ودجاج وسمك طازج، بيض', 'المغطاة بالطحين أو البقسماط'],
          ['البقول والخضار', 'عدس، حمص، فول، بطاطا، كل الخضار والفواكه', 'المقلية في زيت مشترك مع عجين أو طحين'],
          ['الألبان', 'حليب ولبن وجبنة سادة', 'المنتجات المضاف إليها بسكويت أو ملت']
        ]) + '<p>التفاصيل، ومنها الشوفان والصويا صوص والمنسف، في <a href="/gluten-free">دليل الجلوتين</a>.</p>', 'food')
        + section('السيلياك أم حساسية القمح أم حساسية الجلوتين؟', table('الفرق بين السيلياك وحساسية القمح وحساسية الجلوتين', ['', 'السيلياك', 'حساسية القمح', 'حساسية الجلوتين غير السيلياكية'], [
          ['ما هو؟', 'مرض مناعي ذاتي', 'رد فعل تحسسي لبروتينات القمح', 'أعراض بعد الجلوتين دون سيلياك أو حساسية'],
          ['ضرر دائم للأمعاء؟', 'نعم، إن لم يُعالج', 'لا', 'لا'],
          ['الأعراض', 'هضمية وغير هضمية، وقد لا تظهر', 'قد تشمل حكة أو طفحاً أو ضيق تنفس', 'انتفاخ، ألم، تعب أو صداع'],
          ['ما الممنوع؟', 'القمح والشعير والجاودار', 'القمح', 'حسب نصيحة الطبيب']
        ]) + '<p class="warn">ضيق التنفس أو تورم الوجه بعد الأكل حالة طارئة. اطلب الإسعاف فوراً.</p>', 'difference')
        + section('نصائح للبيت والمطعم', list(['خصّص محمصة خبز ولوح تقطيع ومصفاة للأكل الخالي من الجلوتين.', 'اطبخ وجبة المريض أولاً، أو في أدوات نظيفة منفصلة.', 'في المطعم اسأل عن الزيت المشترك، والصوصات، وسطح التحضير، وليس عن الخبز فقط.', 'أخبر مدرسة طفلك، وجهّز له بديلاً لأيام الحفلات.', 'اسأل الصيدلي عن الأدوية والمكملات.'])
          + '<p>إذا أردت أن تأكل دون هذه الأسئلة، <a href="/menu">كل المنيو عندنا خالي من الجلوتين</a>.</p>', 'tips')
        + guideNote,
      sources: [SRC.facts, SRC.symptoms, SRC.diagnosis, SRC.treatment, SRC.diet],
      faq: [
        ['هل يشفى مريض السيلياك؟', 'لا يوجد دواء يشفي منه، لكن الحمية الخالية من الجلوتين تجعل الأمعاء تتعافى عند معظم المصابين وتمنع ضرراً جديداً.'],
        ['هل كمية قليلة من الجلوتين تضر؟', 'نعم، قد تضر الكميات الصغيرة حتى لو لم تظهر أعراض. لهذا يهم منع التلوث المتبادل.'],
        ['هل السيلياك وراثي؟', 'له علاقة بالجينات. لكن حمل الجين لا يعني الإصابة، فمعظم من يحملونه لا يمرضون.'],
        ['هل حساسية القمح هي نفسها السيلياك؟', 'لا. حساسية القمح رد فعل تحسسي، والسيلياك مرض مناعي ذاتي يضر الأمعاء. الطبيب يفرّق بينهما بالفحوصات.']
      ]
    },
    // ============================================================= gluten-free
    {
      path: '/gluten-free', image: 'daily-meals', type: 'Article', short: 'ما هو الجلوتين', crumbs: home,
      title: "ما هو الجلوتين؟ جدول الأكل الأردني | Moe's PureBite",
      description: 'هل المنسف والبرغل والفريكة والشوفان والأرز فيها جلوتين؟ جدول واضح للأكل الأردني، أماكن الجلوتين المخفي، وطريقة قراءة الملصقات الغذائية.',
      h1: 'ما هو الجلوتين وأين يوجد؟',
      answer: 'الجلوتين بروتين موجود طبيعياً في القمح والشعير والجاودار، وهو الذي يعطي العجين مرونته. تجده في الخبز والمعكرونة والبرغل والفريكة والسميد، ويختبئ أحياناً في الصوصات والمقليات. الأرز والذرة والبطاطا والبقول خالية منه بطبيعتها.',
      actions: [['شاهد الجدول', '#table', 'main'], ['دليل السيلياك', '/celiac', '']],
      body: section('هل هذا الأكل فيه جلوتين؟', table('أطعمة شائعة في الأردن', ['الطعام', 'فيه جلوتين؟', 'السبب'], [
        ['الأرز', '<b class="ok">لا</b>', 'خالٍ منه بطبيعته'],
        ['الذرة والبوشار', '<b class="ok">لا</b>', 'خالية منه بطبيعتها، وانتبه للنكهات المضافة'],
        ['البطاطا', '<b class="ok">لا</b>', 'المقلية تحتاج زيتاً غير مشترك'],
        ['العدس والحمص والفول', '<b class="ok">لا</b>', 'بقول خالية منه بطبيعتها'],
        ['اللحم والدجاج والسمك', '<b class="ok">لا</b>', 'ما دامت بلا تتبيلة أو تغطية فيها طحين'],
        ['الكينوا والحنطة السوداء', '<b class="ok">لا</b>', 'الحنطة السوداء ليست قمحاً رغم اسمها'],
        ['الخبز والشراك والكعك', '<b class="no">نعم</b>', 'من طحين القمح'],
        ['البرغل والتبولة والكبة', '<b class="no">نعم</b>', 'البرغل قمح مجروش'],
        ['الفريكة', '<b class="no">نعم</b>', 'قمح أخضر محمص'],
        ['المعكرونة والشعيرية والسميد', '<b class="no">نعم</b>', 'من القمح'],
        ['الكنافة والبسبوسة', '<b class="no">نعم</b>', 'عجينة قمح أو سميد'],
        ['الشعير ومشروبات الملت', '<b class="no">نعم</b>', 'الشعير فيه جلوتين'],
        ['المنسف', '<b class="maybe">انتبه</b>', 'اللحم والأرز لا، لكن الشراك نعم، وقد يُكثّف اللبن بالطحين'],
        ['الشاورما', '<b class="maybe">انتبه</b>', 'الخبز قمح، والتتبيلة قد تحتوي على طحين'],
        ['الفلافل', '<b class="maybe">انتبه</b>', 'قد يُضاف إليها طحين، أو تُقلى في زيت مشترك'],
        ['المندي والكبسة', '<b class="maybe">انتبه</b>', 'اسأل عن خلطة البهارات ومكعبات المرق'],
        ['الصويا صوص', '<b class="maybe">انتبه</b>', 'العادية من القمح، ويوجد نوع خالٍ من الجلوتين'],
        ['الشوفان', '<b class="maybe">انتبه</b>', 'يتلوث بالقمح عادة. اختر المكتوب عليه «خالي من الجلوتين» واسأل طبيبك']
      ], 'foods'), 'table')
        + section('أين يختبئ الجلوتين؟', list(['الصوصات والشوربات المكثّفة بالطحين.', 'النقانق واللحوم المصنّعة، والبرجر المضاف إليه البقسماط.', 'خلطات البهارات الجاهزة ومكعبات المرق.', 'رقائق البطاطا بالنكهات والمكسرات المتبّلة.', 'الحلويات والآيس كريم المضاف إليه بسكويت.', 'الزيت الذي قُلي فيه أكل مغطى بالطحين.']))
        + section('كيف تقرأ الملصق؟', steps(['ابحث عن عبارة «خالي من الجلوتين». في أمريكا تعني أقل من 20 جزءاً في المليون.', 'إذا لم توجد، اقرأ المكونات وابحث عن: قمح، شعير، جاودار، ملت، سميد، نشا قمح.', '«خالٍ من القمح» لا تعني دائماً خالياً من الجلوتين، فقد يكون فيه شعير.', 'أعد قراءة الملصق كل مرة، فالمكونات تتغير.']))
        + section('من يحتاج إلى أكل خالٍ من الجلوتين؟', '<p>المصابون بالسيلياك أولاً، ثم من عندهم حساسية قمح أو حساسية من الجلوتين شخّصها الطبيب. أما لغيرهم فلا يوجد دليل على أن ترك الجلوتين يحسّن الصحة أو ينقص الوزن. <a href="/for-you">شاهد لمن يناسب طعامنا</a>.</p>')
        + guideNote,
      sources: [SRC.sources, SRC.foods, SRC.diet, SRC.fda],
      faq: [
        ['هل الرز فيه جلوتين؟', 'لا. الأرز بكل أنواعه خالٍ من الجلوتين، بشرط ألا يُطبخ مع الشعيرية أو بمرق فيه قمح.'],
        ['هل الشوفان فيه جلوتين؟', 'الشوفان نفسه لا يحتوي على جلوتين القمح، لكنه يتلوث به عادة. اختر النوع المكتوب عليه «خالي من الجلوتين» واسأل طبيبك أولاً.'],
        ['هل البرغل والفريكة فيهما جلوتين؟', 'نعم، كلاهما قمح.'],
        ['هل المنسف خالي من الجلوتين؟', 'اللحم والأرز خاليان منه، لكن خبز الشراك من القمح، وقد يُضاف الطحين لتكثيف اللبن. اسأل عن الاثنين قبل أن تأكل.'],
        ['هل النشا فيه جلوتين؟', 'نشا الذرة والبطاطا لا. أما نشا القمح فتجنبه إلا إذا كان المنتج مكتوباً عليه «خالي من الجلوتين».']
      ]
    },
    // ================================================================= for you
    {
      path: '/for-you', image: 'subscriptions', type: 'WebPage', short: 'لمن طعامنا', crumbs: home,
      title: "لمن يناسب الأكل الخالي من الجلوتين؟ | Moe's PureBite",
      description: 'دليل مخصص لمرضى السيلياك، حساسية القمح، الأطفال، مرضى السكري النوع الأول، الموظفين، أصحاب العزائم، وزوار عمّان لطلب أكل آمن في الأردن.',
      h1: 'لمن يناسب طعامنا؟',
      answer: 'طعامنا أولاً لمرضى السيلياك ومن عندهم حساسية من القمح أو الجلوتين. ويناسب أيضاً عائلاتهم وضيوفهم، والموظف الذي يريد غداء جاهزاً، والزائر الذي يبحث عن أكل خالٍ من الجلوتين في عمّان.',
      actions: [['تصفح المنيو', '/menu', 'main'], ['شاهد الاشتراك', '/subscriptions', '']],
      body: [
        ['مرضى السيلياك', 'تحتاج أكلاً بلا جلوتين وبلا تلوث متبادل. كل المطبخ خالٍ من الجلوتين، فاختر أي طبق من المنيو دون أن تسأل عن كل مكوّن. ولأعضاء جمعية رعاية مرضى السيلياك خصم 10%.', '/celiac', 'دليل السيلياك'],
        ['من عنده حساسية قمح أو حساسية جلوتين', 'الأكل لا يدخله القمح. إذا كانت حساسيتك شديدة أو معها حساسية ثانية، اكتبها لنا قبل الطلب.', '/gluten-free', 'أين يوجد الجلوتين؟'],
        ['أهل الأطفال', 'طفلك يستطيع أن يأكل برجراً وزنجراً وبروستداً مثل أصدقائه. اطلب للبيت، أو لعيد ميلاد، أو وجبة يأخذها معه.', '/menu/broasted', 'بروستد وزنجر'],
        ['من عنده سكري من النوع الأول مع السيلياك', 'المرضان يجتمعان عند بعض الناس. أكلنا يحل مسألة الجلوتين، لكنه ليس قليل النشويات، فاتفق مع طبيبك على الكمية المناسبة لك.', '/celiac', 'السيلياك والفحوصات'],
        ['الموظف ومن لا يملك وقتاً للطبخ', `اشتراك بخمس أو ست وجبات في الأسبوع يريحك من التفكير في الغداء. يبدأ من ${jod(cheapestPlan)}.`, '/subscriptions', 'خطط الاشتراك'],
        ['صاحب العزيمة', 'اطلب مندياً أو كبسة أو أوزي خالياً من الجلوتين، فيأكل الجميع من الطبق نفسه. الطلب قبل 24 ساعة.', '/menu/tawasi', 'التواصي والأسعار'],
        ['زوار عمّان والمغتربون', 'إذا كنت مسافراً ومعك سيلياك، راسلنا قبل وصولك لنرتب طلبك. نردّ بالعربية والإنجليزية.', '/en', 'الصفحة الإنجليزية'],
        ['من يختار أكلاً بلا جلوتين', 'لا تحتاج سبباً طبياً لتطلب. لكن للأمانة: إذا لم تكن عندك مشكلة مع الجلوتين، فلا دليل على أن تركه وحده يحسّن الصحة أو ينقص الوزن.', '/menu', 'المنيو الكامل']
      ].map(([t, p, href, label]) => section(t, `<p>${p}</p><p><a href="${href}">${label}</a></p>`)).join('\n'),
      cards: true,
      faq: []
    }
  ].map(p => ({ lang: 'ar', ...p }));

  // ================================================================= English
  pages.push({
    lang: 'en', path: '/en', image: 'home', type: 'WebPage', short: 'English', crumbs: [], alternate: { ar: '/', en: '/en' },
    title: "100% Gluten-Free Restaurant in Amman | Moe's PureBite",
    description: "Dedicated celiac-safe gluten-free cloud kitchen in Marj Al-Hamam, Amman: burgers, shawarma, fried chicken, Tawasi trays & meal plans. Delivery & pickup.",
    h1: '100% Gluten-Free Restaurant & Kitchen in Amman, Jordan',
    answer: `Moe's PureBite is a dedicated gluten-free kitchen at 12 Princess Taghrid Mohammad St., Marj Al-Hamam (opposite Grape Village Hotel), Amman. Everything we cook is gluten-free, from burgers and shawarma to mandi trays, and it suits people with celiac disease. Order on WhatsApp for delivery or pickup, ${hoursEn}. Pay cash on delivery or via CliQ.`,
    actions: [['See the menu', '/en/menu', 'main'], ['Meal subscriptions', '/en/subscriptions', ''], ['Message us on WhatsApp', wa("Hello Moe's PureBite! I have a question about gluten-free food."), 'wa']],
    body: section('What can you eat here?', list([
      `<b>Burgers:</b> fresh beef in gluten-free buns, from ${jod(min(inCat('burgers')), 'en')}.`,
      `<b>Shawarma and wraps:</b> chicken shawarma, zinger, fajita and BBQ chicken, from ${jod(min(inCat('sandwiches-quesadilla')), 'en')}.`,
      `<b>Broasted chicken:</b> 4 pieces for ${jod(byId['broasted-4']?.basePrice ?? 6, 'en')}, 8 pieces for ${jod(byId['broasted-8']?.basePrice ?? 11, 'en')}.`,
      `<b>Daily meals with rice:</b> biryani, cashew chicken, sweet and sour, shrimp tempura.`,
      `<b>Tawasi trays:</b> mandi, kabsa, ouzi, zarb and more, ordered 24 hours ahead.`
    ]))
      + section('Is it safe for celiac disease?', "<p>No food with gluten is prepared in our kitchen. We use dedicated equipment and follow steps that prevent cross-contact. We hold a permit from the Jordan Food and Drug Administration to prepare and sell gluten-free food. If you have another allergy, such as milk, eggs, nuts, sesame or seafood, tell us before you order.</p>")
      + section('Meal subscriptions', `<p>Choose 14 days or a month, with 5 or 6 meals a week. The menu rotates over four weeks. Delivery covers ${b.deliveryRadiusKm} km around the kitchen, including ${areasEn}.</p>${plansTable(true)}<p><a href="/en/subscriptions">See English subscription plans &amp; policies</a> · <a href="/subscriptions">Interactive Arabic schedule builder</a></p>`)
      + section('Find us', `<p>12 Princess Taghrid Mohammad St., Marj Al-Hamam (opposite Grape Village Hotel), Amman 11732, Jordan. Open ${hoursEn}. Friday is for Tawasi trays booked 24 hours in advance. Delivery &amp; pickup only (no dine-in). Call or WhatsApp ${phone}.</p><p><a href="${esc(b.mapsUrl)}" rel="noopener">Open in Google Maps</a></p>`),
    faq: [
      ['Is shawarma gluten-free in Jordan?', 'Usually not. The bread is wheat, and some marinades contain flour or regular soy sauce. Our chicken shawarma is made with gluten-free bread and spices.'],
      ['Is mansaf gluten-free?', 'The lamb and rice are, but it is served on shrak, a wheat bread, and some cooks thicken the yogurt with flour. Ask about both. We do not have mansaf on our menu at the moment.'],
      ['Are mandi, kabsa and biryani gluten-free?', 'The rice and meat are, but spice mixes and stock cubes may contain wheat. Ours are made only with gluten-free ingredients.'],
      ['Is falafel gluten-free?', 'Often, but not always. Some recipes add flour, and shared frying oil is a common problem.'],
      ['I am visiting Amman. How do I order?', 'Message us on WhatsApp in English with your location and the day you need the food. We will confirm delivery or pickup.']
    ]
  });
  pages.push({
    lang: 'en', path: '/en/menu', image: 'menu', type: 'CollectionPage', short: 'Menu', crumbs: [['Home', '/en']], alternate: { ar: '/menu', en: '/en/menu' },
    title: "Gluten-Free Menu with Prices in Amman | Moe's PureBite",
    description: `Explore ${dishCount} celiac-safe gluten-free dishes in Amman with JOD prices: beef burgers, shawarma, crispy broasted chicken, daily rice meals & Tawasi trays.`,
    h1: 'Gluten-free menu with prices',
    answer: `Our menu has ${dishCount} dishes and all of them are gluten-free, including the bread and sauces. Prices start at ${jod(cheapest, 'en')}. Order on WhatsApp for delivery or pickup from 12 Princess Taghrid Mohammad St., Marj Al-Hamam, Amman.`,
    actions: [['Start an order', '/#menu', 'main'], ['Message us on WhatsApp', wa("Hello Moe's PureBite! I have a question about the menu."), 'wa']],
    menu: categories,
    body: `<nav class="chips" aria-label="Menu sections">${categories.map(c => `<a href="#cat-${c.id}">${esc(c.name)}</a>`).join('')}</nav>`
      + categories.map((c, i) => section(esc(c.name), (c.id === 'main-dishes' ? `<p>Tawasi are traditional Jordanian &amp; Arabic family rice trays cooked fresh to order. Please book 24 hours ahead (available Friday too).</p>${tawasiTable(true)}` : '') + grid(inCat(c.id), { en: true, eager: i === 0 }), `cat-${c.id}`)).join('\n'),
    faq: []
  });
  pages.push({
    lang: 'en', path: '/en/subscriptions', image: 'subscriptions', type: 'WebPage', short: 'Subscriptions', crumbs: [['Home', '/en']], alternate: { ar: '/subscriptions', en: '/en/subscriptions' },
    title: "Gluten-Free Meal Subscriptions in Amman | Moe's PureBite",
    description: `14-day (50–60 JOD) and monthly (95–110 JOD) 100% gluten-free meal subscriptions in Amman, with 4-week rotation, pause flexibility & ${b.deliveryRadiusKm} km delivery.`,
    h1: '100% Gluten-Free Meal Subscriptions in Amman',
    answer: `Subscribe for 14 days or a full month (5 or 6 meals per week) starting at ${jod(cheapestPlan, 'en')}. Every meal is cooked in our JFDA-licensed dedicated gluten-free kitchen at 12 Princess Taghrid Mohammad St., Marj Al-Hamam, with ${b.deliveryRadiusKm} km Amman delivery and pickup.`,
    actions: [['Interactive Arabic Builder', '/subscriptions', 'main'], ['Book on WhatsApp', wa("Hello Moe's PureBite! I would like to start a gluten-free meal subscription."), 'wa']],
    body: section('Subscription Plans & Prices (JOD)', plansTable(true))
      + section('How Daily Ordering, Cutoff & Pause Policies Work', steps([
        'Choose your package duration (14 days or 1 month) and weekly cadence (5 days Sun–Thu, or 6 days Sat–Thu; Friday is off).',
        'Orders placed before 11:00 AM (Amman time) receive the current day menu; orders after 11:00 AM schedule the next operating day.',
        'Need to pause or freeze remaining meals? Message us on WhatsApp at least 24 hours ahead so unused days carry forward without penalty.',
        'Pay cash on delivery/pickup or via CliQ transfer in Jordan — no online credit card required.'
      ]))
      + section('Amman Delivery Coverage (10 km Radius)', `<p>Subscription delivery covers a ${b.deliveryRadiusKm} km radius around Marj Al-Hamam, including ${areasEn}. Orders outside this zone can be coordinated in advance via ${phone}.</p>`),
    faq: [
      ['How much do gluten-free meal plans cost in Amman?', plans.map(p => `${p.en[0]}, ${p.en[1]} (${p.meals} meals): ${jod(p.price, 'en')}`).join('; ') + '.'],
      ['Which areas in Amman are covered for delivery?', `Standard subscription delivery covers within ${b.deliveryRadiusKm} km of Marj Al-Hamam, including ${areasEn}.`],
      ['Can I pause or freeze my subscription?', 'Yes. Contact us on WhatsApp at least 24 hours ahead to freeze or reschedule upcoming meal days.'],
      ['Are the subscription meals safe for celiac disease?', 'Yes. All 51 rotating meals are prepared in a 100% gluten-free JFDA-licensed kitchen with dedicated equipment.']
    ]
  });

  for (const p of pages) if (p.path === '/menu') p.alternate = { ar: '/menu', en: '/en/menu' };

  // ============================================================ developers
  const code = t => `<pre dir="ltr" tabindex="0"><code>${esc(t)}</code></pre>`;
  pages.push({
    lang: 'en', path: '/docs', image: 'menu', type: 'WebPage', short: 'API docs', crumbs: [['Home', '/en']],
    title: "Public REST API v1 Documentation | Moe's PureBite",
    description: "Read-only JSON REST API for the Moe's PureBite gluten-free menu, prices in JOD and meal subscriptions in Amman, Jordan. No key needed, with OpenAPI 3.1.",
    h1: "Moe's PureBite public API",
    answer: `The API returns our live gluten-free menu, prices in JOD and subscription plans as JSON. It is read-only, needs no key, and is described in an OpenAPI 3.1 file. An MCP server with the same data is available for AI assistants.`,
    actions: [['OpenAPI file', '/openapi.json', 'main'], ['MCP server', '/mcp', '']],
    body: section('Base address and versions', `<p>The base address is <code>${SITE}/api/v1</code>. The same endpoints also work without the version, for example <code>/api/menu</code>. Every reply has an <code>X-API-Version</code> header. If an endpoint is going to be removed, the <code>Deprecation</code> and <code>Sunset</code> headers announce it at least 90 days earlier.</p>`)
      + section('Endpoints', `<h3>GET /api/v1/menu</h3><p>The full menu. Optional filters: <code>category</code> and <code>q</code>.</p>${code(`curl "${SITE}/api/v1/menu?category=burgers"`)}<h3>GET /api/v1/subscriptions</h3><p>Plans, prices and the four-week schedule.</p>${code(`curl "${SITE}/api/v1/subscriptions"`)}<h3>GET /api/product-image</h3><p>The photo of a dish. Parameters: <code>id</code>, and <code>w</code> (480 or 960).</p><h3>POST /api/v1/mcp</h3><p>Model Context Protocol over streamable HTTP.</p>${code(`curl -X POST "${SITE}/api/v1/mcp" -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`)}`, 'endpoints')
      + section('Errors', `<p>Errors use <code>application/problem+json</code> (RFC 9457) with a code and a suggested fix.</p>${code(JSON.stringify({ type: `${SITE}/docs#errors`, title: 'API Endpoint Not Found', status: 404, code: 'endpoint_not_found', detail: 'No API endpoint exists at /api/v1/unknown.' }, null, 2))}`, 'errors')
      + section('Fair use', '<p>Please keep it under 120 requests a minute and cache the replies. The menu does not change often.</p>'),
    faq: []
  });
  pages.push({
    lang: 'en', path: '/mcp', image: 'menu', type: 'WebPage', short: 'MCP server', crumbs: [['Home', '/en']],
    title: "Remote MCP Server (AI Assistants) | Moe's PureBite",
    description: "Connect an AI assistant to the Moe's PureBite gluten-free menu through the Model Context Protocol: dish search, prices, daily meals and opening hours.",
    h1: "Moe's PureBite MCP server",
    answer: 'This server lets an AI assistant read our live gluten-free menu, prices, daily subscription meals and opening hours through the Model Context Protocol. It is public, read-only and needs no login.',
    actions: [['Server card', '/.well-known/mcp/server-card.json', 'main'], ['API docs', '/docs', '']],
    body: section('Connect', `<p>Add this to the settings of an MCP client that supports streamable HTTP:</p>${code(JSON.stringify({ mcpServers: { 'moes-purebite': { type: 'streamable-http', url: `${SITE}/api/mcp` } } }, null, 2))}`)
      + section('Tools', list(['<code>search_menu</code>: find dishes in Arabic or English by word, category or price.', '<code>get_category_items</code>: all dishes in one category.', '<code>get_todays_subscription_meals</code>: the subscription meals for today or tomorrow, by Amman time.', '<code>get_subscription_plans</code>: plans, prices and the four-week schedule.', '<code>get_restaurant_info</code>: address, hours, phone and permit.']))
      + section('Resources', list(['<code>purebite://menu</code>: the whole menu as JSON.', '<code>purebite://subscriptions</code>: plans and schedule as JSON.'])),
    faq: []
  });

  // ============================================================ parts used by the two app pages
  const homeFaq = [1, 2, 3, 4, 5];
  const subFaq = [
    ['كم سعر اشتراك الوجبات الخالية من الجلوتين؟', plans.map(p => `${p.ar[0]}، ${p.ar[1]}: ${jod(p.price)}`).join('. ') + '.'],
    ['ما أيام التوصيل؟', 'خطة الخمس وجبات من الأحد إلى الخميس، وخطة الست وجبات من السبت إلى الخميس. الجمعة عطلة.'],
    ['هل يصل الاشتراك إلى بيتي؟', `نوصل ضمن ${b.deliveryRadiusKm} كم من مرج الحمام، مثل ${areasAr}. خارج هذه المناطق راسلنا لننسّق معك.`],
    ['هل الوجبات مناسبة لمرضى السيلياك؟', 'نعم. كل الوجبات من مطبخ مخصص بالكامل للأكل الخالي من الجلوتين.'],
    ['كيف أشترك؟', 'اختر المدة وعدد الوجبات في هذه الصفحة، ثم أرسل اختيارك على واتساب لنؤكد الموعد والعنوان. لا يوجد دفع إلكتروني في الموقع.']
  ];
  const subscription = {
    lang: 'ar', path: '/subscriptions', image: 'subscriptions', type: 'WebPage', short: 'الاشتراكات', crumbs: home, alternate: { ar: '/subscriptions', en: '/en/subscriptions' },
    title: "اشتراك وجبات خالية من الجلوتين في عمّان | Moe's PureBite",
    description: `اشتراك وجبات خالية من الجلوتين في عمّان: 14 يوماً أو شهر، 5 أو 6 وجبات أسبوعياً، من ${jod(cheapestPlan)}. جدول متجدد على 4 أسابيع وتوصيل ضمن ${b.deliveryRadiusKm} كم.`,
    h1: 'منيو الاشتراكات (خالي من الجلوتين)',
    faq: subFaq,
    more: `<section class="sub-more ar-only" aria-label="تفاصيل الاشتراك">
${section('أسعار اشتراك الوجبات', plansTable(false))}
${section('كيف يعمل الاشتراك؟', steps(['تختار المدة: 14 يوماً أو شهراً.', 'تختار خمس أو ست وجبات في الأسبوع.', 'ترسل اختيارك على واتساب، ونؤكد معك العنوان وموعد البداية.', 'لكل يوم خياران من الجدول، ويتغير الجدول على أربعة أسابيع.']))}
${section('أسئلة عن الاشتراك', subFaq.map(([q, a]) => `<details class="home-faq-item"><summary><h3>${q}</h3></summary><p>${a}</p></details>`).join(''))}
</section>`
  };

  return { pages, plans, subscription, homeFaq, hoursAr, hoursEn, areasAr, areasEn };
}
