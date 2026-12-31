/**
 * Shared Catalog & Business Data Loader for Moe's PureBite
 * Fetches live menu, CMS, and subscription data from Supabase with safe fallbacks.
 */

export const SITE_URL = 'https://www.moespurebite.com';
export const SUPABASE_URL = 'https://rycyfvhxlglnrkbvmwcb.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5Y3lmdmh4bGdsbnJrYnZtd2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3NjQ2NjQsImV4cCI6MjEwMzM0MDY2NH0.nmVHTRcHa1JGy_PClyHvzthHhHVUBDjgn3vV86WmRJU';
export const INDEXNOW_KEY = '7c9e4b2a1f8d4e609a3c5b7d2e8f1a4c';

export const BUSINESS_INFO = {
  name: "Moe's PureBite",
  name_ar: "مطبخ Moe's PureBite",
  legalName: 'شركة كرمنا الأردني لتوريد الأطعمة',
  legalNameEn: 'Jordan Karmna Food Supply Co.',
  tagline: 'PURE FOOD. PURE LIFE.',
  tagline_ar: 'غذاء نقي. حياة نقية.',
  url: SITE_URL,
  phoneDisplay: '079-251-2221',
  phoneE164: '+962792512221',
  whatsappNumber: '962792512221',
  whatsappUrl: 'https://wa.me/962792512221',
  currency: 'JOD',
  paymentAccepted: ['Cash', 'CliQ'],
  serviceModes: ['delivery', 'pickup'],
  dineIn: false,
  instagram: 'https://www.instagram.com/moespurebite/',
  facebook: 'https://www.facebook.com/profile.php?id=61593905459420',
  mapsUrl:
    "https://www.google.com/maps/place/31%C2%B053'21.0%22N+35%C2%B051'28.4%22E/@31.8891697,35.8553009,17z",
  address: {
    streetAddress: '12 Princess Taghrid Mohammad St., Marj Al-Hamam (opposite Grape Village Hotel)',
    streetAddress_ar: 'شارع الأميرة تغريد بن محمد 12، مرج الحمام (مقابل فندق قرية العنب)',
    addressLocality: 'Amman',
    addressLocality_ar: 'عمّان',
    addressRegion: 'Amman Governorate',
    postalCode: '11732',
    addressCountry: 'JO'
  },
  geo: {
    latitude: 31.8891697,
    longitude: 35.8578758
  },
  deliveryRadiusKm: 10,
  deliveryAreasEn: [
    'Marj Al-Hamam',
    'Seventh Circle',
    'Al Bunayyat',
    'Sweifieh',
    'Deir Ghbar',
    'Abdoun'
  ],
  deliveryAreasAr: [
    'مرج الحمام',
    'السابع',
    'البنيات',
    'الصويفية',
    'دير غبار',
    'عبدون'
  ],
  celiacDiscount: {
    en: '10% permanent discount for members of the Celiac Care Providers Society - Jordan.',
    ar: 'خصم دائم ١٠٪ لأعضاء جمعية رعاية مرضى السيلياك الخيرية الأردنية.'
  },
  certification: {
    en: 'Permit from the Jordan Food and Drug Administration (JFDA) to prepare and sell gluten-free food.',
    ar: 'تصريح من المؤسسة العامة للغذاء والدواء لإعداد وبيع أطعمة خالية من الجلوتين.'
  }
};

export function resolvePublicImageUrl(imageVal, productId = '') {
  if (imageVal && typeof imageVal === 'string') {
    if (imageVal.startsWith('http://') || imageVal.startsWith('https://')) {
      return imageVal;
    }
    if (!imageVal.startsWith('data:')) {
      return `${SITE_URL}/${imageVal.replace(/^\/+/, '')}`;
    }
  }
  // Photos uploaded from the admin panel live in the database: see api/product-image.js
  if (imageVal && productId) {
    return `${SITE_URL}/api/product-image?id=${encodeURIComponent(productId)}&w=960`;
  }
  return `${SITE_URL}/assets/images/logo_new.jpg`;
}

export function cleanText(str) {
  if (!str || typeof str !== 'string') return '';
  return str.replace(/\s+/g, ' ').trim();
}

export function parseWorkingHours(raw) {
  const defaults = {
    enabled: true,
    openTime: '12:00',
    closeTime: '21:00',
    fridayMode: 'tawasi_only'
  };
  if (!raw) return defaults;
  if (typeof raw === 'object') return { ...defaults, ...raw };
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try {
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }
  return defaults;
}

const DEFAULT_MEAL_LIBRARY = {
  kabsa_chicken: { id: 'kabsa_chicken', type: 'chicken', price: 5, name: { en: 'Khaleeji Chicken Kabsa', ar: 'كبسة خليجية بالدجاج' }, desc: { en: 'Basmati rice, grilled chicken, onion, tomato, tomato paste, black lime (loomi), gluten-free kabsa spices.', ar: 'أرز بسمتي، دجاج مشوي، بصل، طماطم، معجون طماطم، لومي، بهارات كبسة خالية من الجلوتين.' } },
  kabsa_meat: { id: 'kabsa_meat', type: 'meat', price: 6.25, name: { en: 'Khaleeji Meat Kabsa', ar: 'كبسة خليجية باللحم' }, desc: { en: 'Basmati rice, kabab 150g (3 pieces), onion, tomato, tomato paste, black lime (loomi), gluten-free kabsa spices.', ar: 'أرز بسمتي، كباب 150 جرام (3 قطع)، بصل، طماطم، معجون طماطم، لومي، بهارات كبسة خالية من الجلوتين.' } },
  creamy_mushroom_chicken: { id: 'creamy_mushroom_chicken', type: 'chicken', price: 5, name: { en: 'Creamy Mushroom Chicken', ar: 'دجاج بالكريمة والفطر' }, desc: { en: 'Basmati rice, grilled chicken, fresh mushrooms, cooking cream, garlic, black pepper, parmesan cheese.', ar: 'أرز بسمتي، دجاج مشوي، فطر، كريمة طبخ، ثوم، فلفل أسود، جبنة بارميزان.' } },
  meatballs_creamy_mushroom: { id: 'meatballs_creamy_mushroom', type: 'meat', price: 6.25, name: { en: 'Creamy Mushroom Meatballs', ar: 'كرات اللحم بالكريمة والفطر' }, desc: { en: 'Meatballs, mushrooms, cooking cream, garlic, black pepper, parmesan cheese, served with rice or mashed potatoes.', ar: 'كرات اللحم، فطر، كريمة طبخ، ثوم، فلفل أسود، جبنة بارميزان، يقدم مع الرز أو البطاطا المهروسة.' } },
  biryani_chicken: { id: 'biryani_chicken', type: 'chicken', price: 5, name: { en: 'Indian Chicken Biryani', ar: 'برياني هندي بالدجاج' }, desc: { en: 'Basmati rice, chicken cuts, onion, tomato, ginger, garlic, gluten-free biryani spices.', ar: 'أرز بسمتي، قطع الدجاج، بصل، طماطم، زنجبيل، ثوم، بهارات برياني خالية من الجلوتين.' } },
  biryani_meat: { id: 'biryani_meat', type: 'meat', price: 6.25, name: { en: 'Indian Meat Biryani', ar: 'برياني هندي باللحم' }, desc: { en: 'Basmati rice, 150g meatballs (6 pieces), onion, tomato, ginger, garlic, gluten-free biryani spices.', ar: 'أرز بسمتي، كرات لحم 150 غرام (6 قطع)، بصل، طماطم، زنجبيل، ثوم، بهارات برياني خالية من الجلوتين.' } },
  penne_pesto: { id: 'penne_pesto', type: 'chicken', price: 4.5, name: { en: 'Chicken Penne Pesto', ar: 'بيني بيستو بالدجاج' }, desc: { en: 'Gluten-free penne pasta, chicken, basil, olive oil, garlic, parmesan cheese, gluten-free pesto sauce.', ar: 'مكرونة بيني، دجاج، ريحان، زيت زيتون، ثوم، جبنة بارميزان، صوص بيستو خالي من الجلوتين.' } },
  fusilli_meat: { id: 'fusilli_meat', type: 'meat', price: 5.75, name: { en: 'Meat Fusilli', ar: 'فوسيلي باللحم' }, desc: { en: 'Gluten-free fusilli pasta, 125g meatballs (5 pieces), basil, olive oil, parmesan cheese, tomato sauce, Italian herbs.', ar: 'مكرونة فوسيلي، كرات لحم 125 غرام (5 قطع)، ريحان، زيت زيتون، جبنة بارميزان، صوص الطماطم.' } },
  zarb_chicken: { id: 'zarb_chicken', type: 'chicken', price: 5, name: { en: 'Chicken Zarb', ar: 'زرب الدجاج' }, desc: { en: 'Basmati rice, chicken cuts, onion, gluten-free spices, served with grilled vegetables.', ar: 'أرز بسمتي، قطع الدجاج، بصل، بهارات خالية من الجلوتين، خضار مشوية.' } },
  zarb_meat: { id: 'zarb_meat', type: 'meat', price: 6.25, name: { en: 'Meat Zarb', ar: 'زرب اللحم' }, desc: { en: 'Basmati rice, kabab 150g (3 pieces), onion, gluten-free spices, served with grilled vegetables.', ar: 'أرز بسمتي، كباب 150 جرام (3 قطع)، بصل، بهارات خالية من الجلوتين، خضار مشوية.' } },
  bbq_chicken: { id: 'bbq_chicken', type: 'chicken', price: 4.5, name: { en: 'BBQ Chicken Breast', ar: 'صدر دجاج باربيكيو' }, desc: { en: 'Grilled chicken breast, gluten-free BBQ sauce, spices, served with mashed potatoes.', ar: 'صدر دجاج مشوي، صوص الباربيكيو، بهارات خالية من الجلوتين، بطاطا مهروسة.' } },
  fish_cream_lemon: { id: 'fish_cream_lemon', type: 'fish', price: 6.5, name: { en: 'Fish with Cream & Lemon', ar: 'سمك بالكريمة والليمون' }, desc: { en: 'Grilled fish fillet, lemon cooking cream, gluten-free seasonings, served with mashed potatoes or rice.', ar: 'فيليه سمك مشوي، كريمة الطبخ بالليمون، بهارات خالية من الجلوتين، يقدم مع بطاطا مهروسة أو الرز.' } },
  mandi_chicken: { id: 'mandi_chicken', type: 'chicken', price: 5, name: { en: 'Chicken Mandi', ar: 'مندي بالدجاج' }, desc: { en: 'Basmati rice, grilled chicken, onion, black lime (loomi), gluten-free mandi spices.', ar: 'أرز بسمتي، دجاج مشوي، بصل، لومي، بهارات مندي خالية من الجلوتين.' } },
  mandi_meat: { id: 'mandi_meat', type: 'meat', price: 6.25, name: { en: 'Meat Mandi', ar: 'مندي باللحم' }, desc: { en: 'Basmati rice, kabab 150g (3 pieces), onion, black lime (loomi), gluten-free mandi spices.', ar: 'أرز بسمتي، كباب 150 جرام (3 قطع)، بصل، لومي، بهارات مندي خالية من الجلوتين.' } },
  fajita_chicken: { id: 'fajita_chicken', type: 'chicken', price: 5, name: { en: 'Chicken Fajita', ar: 'فاهيتا الدجاج' }, desc: { en: 'Basmati rice, grilled chicken, sweet bell peppers, onion, special house sauces, gluten-free seasonings.', ar: 'أرز بسمتي، دجاج مشوي، فلفل حلو، بصل، صوصات خاصة، بهارات خالية من الجلوتين.' } },
  fajita_meat: { id: 'fajita_meat', type: 'meat', price: 6.25, name: { en: 'Meat Fajita', ar: 'فاهيتا اللحم' }, desc: { en: 'Basmati rice, beef steak strips, sweet bell peppers, onion, special house sauces, gluten-free spices.', ar: 'أرز بسمتي، شرائح لحم عجل، فلفل حلو، بصل، صوصات خاصة، بهارات خالية من الجلوتين.' } },
  chinese_style_chicken_and_vegetables: { id: 'chinese_style_chicken_and_vegetables', type: 'chicken', price: 5.25, name: { en: 'Chinese Style Chicken and Vegetables', ar: 'صيني دجاج وخضار' }, desc: { en: 'Basmati rice, chicken pieces in gluten-free teriyaki sauce, garlic, ginger and bell peppers.', ar: 'أرز بسمتي، قطع الدجاج بصوص الترياكي خالي من الجلوتين، ثوم، زنجبيل، فلفل حلو.' } },
  chinese_style_meat_and_vegetables: { id: 'chinese_style_meat_and_vegetables', type: 'meat', price: 6.5, name: { en: 'Chinese Style Meat and Vegetables', ar: 'صيني باللحم والخضار' }, desc: { en: 'Basmati rice, sliced beef meat in gluten-free soy and oyster sauce, garlic, ginger and bell peppers.', ar: 'أرز بسمتي، شرائح لحم عجل بصوص الصويا والمحار خالي من الجلوتين، ثوم، زنجبيل، فلفل حلو.' } },
  fettuccine_chicken: { id: 'fettuccine_chicken', type: 'chicken', price: 4.5, name: { en: 'Chicken Fettuccine', ar: 'فيتوتشيني بالدجاج' }, desc: { en: 'Gluten-free fettuccine pasta, grilled chicken, basil, olive oil, garlic, cooking cream, parmesan cheese.', ar: 'مكرونة فيتوتشيني، دجاج مشوي، ريحان، زيت زيتون، ثوم، كريمة الطبخ، جبنة بارميزان.' } },
  dawood_basha: { id: 'dawood_basha', type: 'meat', price: 5.75, name: { en: 'Dawood Basha (Meat)', ar: 'داوود باشا - لحم' }, desc: { en: '150g (6 pieces) of seasoned meatballs, aromatic herbs, olive oil, special black pepper tomato sauce.', ar: 'كرات لحم 150 جرام (6 قطع) بالتتبيلة الخاصة، أعشاب عطرية، زيت زيتون، صلصة الطماطم الخاصة بالفلفل الأسود.' } },
  ouzi_chicken: { id: 'ouzi_chicken', type: 'chicken', price: 5, name: { en: 'Chicken Ouzi', ar: 'أوزي الدجاج' }, desc: { en: 'Basmati rice, chicken cuts, onion, green peas, carrots, mixed gluten-free spices.', ar: 'أرز بسمتي، قطع الدجاج، بصل، بازيلا وجزر، بهارات مشكلة خالية من الجلوتين.' } },
  ouzi_meat: { id: 'ouzi_meat', type: 'meat', price: 6.25, name: { en: 'Meat Ouzi', ar: 'أوزي اللحم' }, desc: { en: 'Basmati rice, kabab 150g (3 pieces), onion, green peas, carrots, mixed gluten-free spices.', ar: 'أرز بسمتي، كباب 150 جرام (3 قطع)، بصل، بازيلا وجزر، بهارات مشكلة خالية من الجلوتين.' } },
  strips_chicken: { id: 'strips_chicken', type: 'chicken', price: 4.5, name: { en: 'Chicken Strips', ar: 'ستريبس الدجاج' }, desc: { en: 'Crispy fried chicken breast in gluten-free flour coating, served with mashed potatoes or rice.', ar: 'صدر دجاج كرسبي مقلي مغلف بطبقة طحين خالي من الجلوتين، بطاطا مهروسة أو رز.' } },
  fish_lemon_herbs: { id: 'fish_lemon_herbs', type: 'fish', price: 6.5, name: { en: 'Fish with Lemon & Herbs', ar: 'سمك بالليمون والأعشاب' }, desc: { en: 'Grilled fish fillet, lemon and herb sauce, gluten-free spices, served with mashed potatoes or rice.', ar: 'فيليه سمك مشوي، صوص الليمون والأعشاب، بهارات خالية من الجلوتين، يقدم مع بطاطا مهروسة أو رز.' } },
  zurbian_chicken: { id: 'zurbian_chicken', type: 'chicken', price: 5, name: { en: 'Chicken Zurbian', ar: 'زربيان دجاج' }, desc: { en: 'Basmati rice, grilled chicken, onion, tomato, potatoes, black lime (loomi), special gluten-free spices.', ar: 'أرز بسمتي، دجاج مشوي، بصل، طماطم، بطاطا، لومي، بهارات مميزة خالية من الجلوتين.' } },
  zurbian_meat: { id: 'zurbian_meat', type: 'meat', price: 6.25, name: { en: 'Meat Zurbian', ar: 'زربيان لحم' }, desc: { en: 'Basmati rice, kabab 150g (3 pieces), onion, tomato, potatoes, black lime (loomi), gluten-free spices.', ar: 'أرز بسمتي، كباب 150 جرام (3 قطع)، بصل، طماطم، بطاطا، لومي، بهارات مميزة خالية من الجلوتين.' } },
  lemon_garlic_chicken: { id: 'lemon_garlic_chicken', type: 'chicken', price: 5, name: { en: 'Lemon Garlic Chicken', ar: 'دجاج بالليمون والثوم' }, desc: { en: 'Grilled chicken breast with lemon and herbs, garlic and mushroom slices, parmesan, basmati rice.', ar: 'صدر دجاج مشوي بالليمون والأعشاب العطرية، شرحات ثوم وفطر، جبنة البارميزان، رز بسمتي.' } },
  meat_potato_tajin: { id: 'meat_potato_tajin', type: 'meat', price: 6.25, name: { en: 'Meat & Potato Tajin', ar: 'طاجن بطاطا باللحم' }, desc: { en: '150g meatballs (3 pieces) with seasoned spiced potatoes, onion, herbs, black pepper, basmati rice.', ar: 'كرات لحم 150 غرام (3 قطع) مع قطع بطاطا متبلة ومبهرة، بصل، أعشاب عطرية، رز بسمتي.' } },
  curry_chicken: { id: 'curry_chicken', type: 'chicken', price: 5, name: { en: 'Indian Chicken Curry', ar: 'كاري دجاج هندي' }, desc: { en: 'Basmati rice, yogurt-marinated chicken cuts, onion, tomato, ginger, garlic, gluten-free curry spices.', ar: 'أرز بسمتي، قطع الدجاج متبلة باللبن، بصل، طماطم، زنجبيل، ثوم، بهارات كاري خالية من الجلوتين.' } },
  curry_fish: { id: 'curry_fish', type: 'fish', price: 6.25, name: { en: 'Indian Fish Curry', ar: 'كاري السمك الهندي' }, desc: { en: 'Basmati rice, fish pieces cooked in curry sauce, onion, tomato, ginger, garlic, gluten-free curry spices.', ar: 'أرز بسمتي، قطع السمك مطبوخة بصوص الكاري، بصل، طماطم، زنجبيل، ثوم، بهارات كاري خالية من الجلوتين.' } },
  spaghetti_marinara: { id: 'spaghetti_marinara', type: 'chicken', price: 4.5, name: { en: 'Chicken Spaghetti Marinara', ar: 'سباغيتي مارينارا بالدجاج' }, desc: { en: 'Gluten-free spaghetti, chicken pieces, oregano, olive oil, garlic, parmesan cheese, tomato sauce.', ar: 'مكرونة سباغيتي، قطع الدجاج، أوريغانو، زيت زيتون، ثوم، جبنة بارميزان، صوص الطماطم.' } },
  spaghetti_bolognese: { id: 'spaghetti_bolognese', type: 'meat', price: 5.75, name: { en: 'Meat Spaghetti Bolognese', ar: 'سباغيتي بولونيز باللحم' }, desc: { en: 'Gluten-free spaghetti, minced meat, oregano, olive oil, garlic, parmesan cheese, tomato sauce.', ar: 'مكرونة سباغيتي، لحم مفروم، أوريغانو، زيت زيتون، ثوم، جبنة بارميزان، صوص الطماطم.' } },
  chicken_stroganoff: { id: 'chicken_stroganoff', type: 'chicken', price: 5, name: { en: 'Chicken Stroganoff', ar: 'دجاج ستراجانوف' }, desc: { en: 'Tender strips of chicken and mushrooms in a rich, creamy sauce on basmati rice.', ar: 'شرائح دجاج طرية مع الفطر بصلصة غنية وكريمية تقدم مع أرز بسمتي.' } },
  meatball_stroganoff: { id: 'meatball_stroganoff', type: 'meat', price: 6.25, name: { en: 'Meatball Stroganoff', ar: 'كرات لحم ستراجانوف' }, desc: { en: '125g (5 pieces) of meatballs and mushrooms in a rich, creamy sauce on basmati rice.', ar: 'كرات لحم 125 جرام (5 قطع) مع الفطر بصلصة غنية وكريمية تقدم مع أرز بسمتي.' } },
  chicken_mushroom_sauce: { id: 'chicken_mushroom_sauce', type: 'chicken', price: 4.5, name: { en: 'Chicken in Mushroom Sauce', ar: 'صدر دجاج بصوص الفطر' }, desc: { en: 'Grilled chicken breast, fresh sliced mushrooms, cooked mushroom cream, gluten-free spices, rice or mashed potatoes.', ar: 'صدر دجاج مشوي، شرحات الفطر الطازجة، كريمة الفطر المطبوخ، بهارات خالية من الجلوتين، رز أو بطاطا مهروسة.' } },
  armenian_kofta: { id: 'armenian_kofta', type: 'meat', price: 6.5, name: { en: 'Armenian Kofta with Potatoes (Meat)', ar: 'كفتة أرمنية بالبطاطا - لحم' }, desc: { en: 'Grilled kofta patties, tomato slices, gluten-free seasonings, served with rice or mashed potatoes.', ar: 'كفتة مشوية، شرحات الطماطم، بهارات خالية من الجلوتين، تقدم مع الرز أو البطاطا المهروسة.' } },
  uzbekian_chicken: { id: 'uzbekian_chicken', type: 'chicken', price: 5, name: { en: 'Uzbekian Chicken', ar: 'أوزباكيان الدجاج' }, desc: { en: 'Premium Uzbek basmati rice, chicken pieces, onion slices, carrot julienne, raisins, special Uzbek spices.', ar: 'طبق أوزبكي فاخر برز البسمتي، قطع الدجاج، شرحات بصل، شرحات الجزر، زبيب، بهارات أوزبكية خاصة.' } },
  uzbekian_meat: { id: 'uzbekian_meat', type: 'meat', price: 5.75, name: { en: 'Uzbekian Meat', ar: 'أوزباكيان اللحم' }, desc: { en: 'Premium Uzbek basmati rice, kabab 150g (3 pieces), onion slices, carrot julienne, raisins, Uzbek spices.', ar: 'طبق أوزبكي فاخر برز البسمتي، كباب 150 جرام (3 قطع)، شرحات بصل، شرحات الجزر، زبيب، بهارات أوزبكية.' } },
  mexican_chicken: { id: 'mexican_chicken', type: 'chicken', price: 5, name: { en: 'Mexican Chicken', ar: 'دجاج مكسيكي' }, desc: { en: 'Basmati rice with Mexican vegetables, grilled chicken, sweet peppers, onion, red beans, corn, Mexican spices.', ar: 'أرز بسمتي بالخضار المكسيكية، دجاج مشوي، فلفل حلو، بصل، فاصوليا حمراء، ذرة، بهارات مكسيكية.' } },
  mexican_meat: { id: 'mexican_meat', type: 'meat', price: 6.25, name: { en: 'Mexican Meat', ar: 'لحم مكسيكي' }, desc: { en: 'Basmati rice with Mexican vegetables, 150g meatballs (6 pieces), sweet peppers, onion, red beans, corn.', ar: 'أرز بسمتي بالخضار المكسيكية، كرات لحم 150 غرام (6 قطع)، فلفل حلو، بصل، فاصوليا حمراء، ذرة.' } },
  sweet_sour_chicken: { id: 'sweet_sour_chicken', type: 'chicken', price: 5.25, name: { en: 'Sweet & Sour Chicken', ar: 'سويت ساور دجاج' }, desc: { en: 'Basmati rice, chicken cuts in gluten-free sweet sauce, garlic, ginger, sweet bell peppers.', ar: 'أرز بسمتي، قطع الدجاج بالصوص الحلو خالي من الجلوتين، ثوم، زنجبيل، فلفل حلو.' } },
  kofta_tahini: { id: 'kofta_tahini', type: 'meat', price: 6.5, name: { en: 'Kofta with Tahini (Meat)', ar: 'كفتة بالطحينية - لحم' }, desc: { en: '150g (3 pieces) oven-baked kofta fingers with potato and onion slices in tahini and lemon sauce, basmati rice.', ar: '150 جرام (3 قطع) أصابع كفتة مشوية بالفرن مع شرحات البطاطا والبصل بصوص الطحينية والليمون، يقدم مع أرز بسمتي.' } },
  shell_pasta_tomato_cream: { id: 'shell_pasta_tomato_cream', type: 'chicken', price: 4.5, name: { en: 'Shell Pasta with Tomato Cream (Chicken)', ar: 'شيل باستا بكريمة الطماطم (دجاج)' }, desc: { en: 'Gluten-free shell pasta, grilled chicken cuts, olive oil, garlic, cooking cream, tomato sauce, parmesan cheese.', ar: 'مكرونة شيل (صدف) خالية من الجلوتين، دجاج قطع مشوية، زيت زيتون، ثوم، كريمة الطبخ، صوص الطماطم، بارميزان.' } },
  indian_kebab: { id: 'indian_kebab', type: 'meat', price: 5.75, name: { en: 'Indian Kebab (Meat)', ar: 'كباب هندي - لحم' }, desc: { en: '150g (3 pieces) oven-grilled kebab, olive oil, served over roasted tomato sauce with nuts, basmati rice.', ar: '150 جرام (3 قطع) كباب مشوي بالفرن، زيت زيتون، على صوص الطماطم المشوية ومكسرات، يقدم مع الرز البسمتي.' } },
  madghoot_chicken: { id: 'madghoot_chicken', type: 'chicken', price: 5, name: { en: 'Madghoot Chicken', ar: 'دجاج مضغوط' }, desc: { en: 'Chicken cuts and basmati rice pressure-cooked together for concentrated flavor, onion, loomi, house spices.', ar: 'قطع الدجاج والأرز البسمتي مطبوخة في قدر الضغط معاً لنكهة مركزة، بصل، لومي، بهارات خاصة.' } },
  stuffed_zucchini: { id: 'stuffed_zucchini', type: 'meat', price: 6.25, name: { en: 'Minced Zucchini with Meat', ar: 'كوسا مخشي باللحم (قطع كوسا)' }, desc: { en: 'Zucchini cuts with minced beef cooked in yogurt sauce, dried mint, special gluten-free spices.', ar: 'قطع الكوسا مع لحم عجل المفروم مطبوخ باللبن، نعنع مجفف، بهارات خاصة خالية من الجلوتين.' } },
  chicken_fillet_with_lemon_and_coriander: { id: 'chicken_fillet_with_lemon_and_coriander', type: 'chicken', price: 4.5, name: { en: 'Chicken Fillet with Lemon and Coriander', ar: 'فيليه دجاج بالليمون والكزبرة' }, desc: { en: 'Grilled chicken breast slices with special gluten-free spices, finished with lemon juice and coriander, mashed potatoes.', ar: 'شرحات من صدر الدجاج المشوية ببهارات خاصة خالية من الجلوتين، مطفية بعصير الليمون والكزبرة، مع بطاطا مهروسة.' } },
  sayadieh_fish: { id: 'sayadieh_fish', type: 'fish', price: 6.5, name: { en: 'Fish Sayadieh', ar: 'صيادية سمك' }, desc: { en: 'Fried fish fillet, caramelized onion, tomato, black lime (loomi), cooked with rice in gluten-free seafood spices.', ar: 'فيليه سمك مقلي، بصل مكرمل، طماطم، لومي، مطبوخ مع الرز بالبهارات البحرية الغنية والخالية من الجلوتين.' } }
};

const DEFAULT_DAILY_SCHEDULE = {
  week1: {
    sat: ['kabsa_chicken', 'kabsa_meat'],
    sun: ['creamy_mushroom_chicken', 'meatballs_creamy_mushroom'],
    mon: ['biryani_chicken', 'biryani_meat'],
    tue: ['penne_pesto', 'fusilli_meat'],
    wed: ['zarb_chicken', 'zarb_meat'],
    thu: ['bbq_chicken', 'fish_cream_lemon']
  },
  week2: {
    sat: ['mandi_chicken', 'mandi_meat'],
    sun: ['fajita_chicken', 'fajita_meat'],
    mon: ['chinese_style_chicken_and_vegetables', 'chinese_style_meat_and_vegetables'],
    tue: ['fettuccine_chicken', 'dawood_basha'],
    wed: ['ouzi_chicken', 'ouzi_meat'],
    thu: ['strips_chicken', 'fish_lemon_herbs']
  },
  week3: {
    sat: ['zurbian_chicken', 'zurbian_meat'],
    sun: ['lemon_garlic_chicken', 'meat_potato_tajin'],
    mon: ['curry_chicken', 'curry_fish'],
    tue: ['spaghetti_marinara', 'spaghetti_bolognese'],
    wed: ['chicken_stroganoff', 'meatball_stroganoff'],
    thu: ['chicken_mushroom_sauce', 'armenian_kofta']
  },
  week4: {
    sat: ['uzbekian_chicken', 'uzbekian_meat'],
    sun: ['mexican_chicken', 'mexican_meat'],
    mon: ['sweet_sour_chicken', 'kofta_tahini'],
    tue: ['shell_pasta_tomato_cream', 'indian_kebab'],
    wed: ['madghoot_chicken', 'stuffed_zucchini'],
    thu: ['chicken_fillet_with_lemon_and_coriander', 'sayadieh_fish']
  }
};

async function fetchSupabaseTable(table, query = 'select=*', timeoutMs = 15000) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    }
  });
  if (!res.ok) {
    throw new Error(`Supabase ${table} error: HTTP ${res.status}`);
  }
  return res.json();
}

const CATALOG_TTL_MS = 60_000;

export async function loadLiveCatalogCached() {
  const now = Date.now();
  const cached = globalThis.__purebiteCatalogCache;
  if (cached && now - cached.ts < CATALOG_TTL_MS) {
    return cached.data;
  }
  const data = await loadLiveCatalog(4500);
  globalThis.__purebiteCatalogCache = { ts: now, data };
  return data;
}

export async function loadLiveCatalog(timeoutMs = 15000) {
  const [categories, productsRaw, settingsRows, homeRows, aboutRows, subRows] =
    await Promise.all([
      fetchSupabaseTable('categories', 'select=*&order=order.asc', timeoutMs),
      fetchSupabaseTable('products', 'select=*', timeoutMs),
      fetchSupabaseTable('settings', 'id=eq.global&select=*', timeoutMs),
      fetchSupabaseTable('home_content', 'id=eq.global&select=*', timeoutMs),
      fetchSupabaseTable('about_content', 'id=eq.global&select=*', timeoutMs),
      fetchSupabaseTable('subscription_config', 'id=eq.global&select=*', timeoutMs)
    ]);

  const settings = settingsRows?.[0] || {};
  const homeContent = homeRows?.[0] || {};
  const aboutContent = aboutRows?.[0] || {};
  const subConfig = subRows?.[0] || {};

  const products = (productsRaw || [])
    .filter(p => p && p.id && !p.id.startsWith('preorder_'))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .map(p => ({
      id: p.id,
      category: p.category,
      name: cleanText(p.name),
      name_ar: cleanText(p.name_ar || p.name),
      description: cleanText(p.description),
      description_ar: cleanText(p.description_ar || p.description),
      basePrice: Number(p.basePrice ?? 0),
      currency: settings.currency || 'JOD',
      available: p.available !== false,
      isBestSeller: !!p.isBestSeller,
      isFeatured: !!p.isFeatured,
      isPreOrder24h: !!p.isPreOrder24h,
      isImmediateDelivery: !!p.isImmediateDelivery,
      order: p.order ?? 999,
      imageUrl: resolvePublicImageUrl(p.image, p.id),
      optionGroups: (p.optionGroups || []).map(g => ({
        id: g.id,
        name: cleanText(g.name),
        name_ar: cleanText(g.name_ar || g.name),
        required: !!g.required,
        options: (g.options || []).map(o => ({
          id: o.id,
          name: cleanText(o.name),
          name_ar: cleanText(o.name_ar || o.name),
          priceDelta: Number(o.price ?? 0),
          totalPrice: Number((Number(p.basePrice ?? 0) + Number(o.price ?? 0)).toFixed(2)),
          default: !!o.default
        }))
      })),
      modifiers: (p.modifiers || []).map(m => ({
        id: m.id,
        name: cleanText(m.name),
        name_ar: cleanText(m.name_ar || m.name),
        price: Number(m.price ?? 0)
      })),
      ingredients: (p.ingredients || []).map(i => ({
        id: i.id,
        name: cleanText(i.name),
        name_ar: cleanText(i.name_ar || i.name),
        removable: !!i.removable
      }))
    }));

  const mealLibrary = { ...DEFAULT_MEAL_LIBRARY };
  if (subConfig.meal_library) {
    for (const [id, item] of Object.entries(subConfig.meal_library)) {
      const prev = mealLibrary[id] || {};
      mealLibrary[id] = {
        ...prev,
        ...item,
        name: { ...(prev.name || {}), ...(item.name || {}) },
        desc: { ...(prev.desc || {}), ...(item.desc || {}) }
      };
    }
  }

  const dailySchedule =
    subConfig.schedules?.dailyOptionsSchedule || DEFAULT_DAILY_SCHEDULE;
  const pricingMix = subConfig.pricing?.mix || {
    '14_days': { '5_meals': '50', '6_meals': '60' },
    monthly: { '5_meals': '95', '6_meals': '110' }
  };

  return {
    generatedAt: new Date().toISOString(),
    business: {
      ...BUSINESS_INFO,
      restaurantName: settings.restaurantName || BUSINESS_INFO.name,
      phoneDisplay: settings.phoneDisplay || BUSINESS_INFO.phoneDisplay,
      phoneE164: (settings.phoneCallable || BUSINESS_INFO.phoneE164).replace(
        /[^+\d]/g,
        ''
      ),
      whatsappNumber: settings.whatsappNumber || BUSINESS_INFO.whatsappNumber,
      workingHours: parseWorkingHours(settings.workingHours),
      instagramUrl: settings.instagram
        ? `https://www.instagram.com/${settings.instagram}/`
        : BUSINESS_INFO.instagram,
      facebookUrl: settings.facebook || BUSINESS_INFO.facebook
    },
    homeContent,
    aboutContent,
    categories: (categories || [])
      .filter(c => c.enabled !== false && c.id !== 'all')
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    products,
    subscriptions: {
      content: subConfig.content || {},
      pricing: pricingMix,
      mealLibrary,
      dailySchedule
    }
  };
}

export function getJordanScheduleContext(now = new Date()) {
  const parts = {};
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Amman',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  for (const p of dtf.formatToParts(now)) {
    if (p.type !== 'literal') parts[p.type] = parseInt(p.value, 10);
  }
  const hr = parts.hour === 24 ? 0 : parts.hour;
  const jNow = new Date(parts.year, parts.month - 1, parts.day, hr, parts.minute, 0);
  const isToday = jNow.getHours() < 11;
  const targetDate = new Date(jNow);
  if (!isToday) targetDate.setDate(targetDate.getDate() + 1);

  const daysMap = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const dayKey = daysMap[targetDate.getDay()];
  const daysSinceSat = (targetDate.getDay() + 1) % 7;
  const satDate = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate() - daysSinceSat
  );
  const anchorSat = new Date(2026, 10, 7);
  const diffDays = Math.round((satDate.getTime() - anchorSat.getTime()) / 86400000);
  const diffWeeks = Math.floor(diffDays / 7);
  const weekNum = ((((2 - 1 + diffWeeks) % 4) + 4) % 4) + 1;

  const pad = n => String(n).padStart(2, '0');
  const jordanTimeIso = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(hr)}:${pad(parts.minute)}:00+03:00`;

  return {
    jordanTime: jordanTimeIso,
    windowType: isToday ? 'today_before_11am' : 'tomorrow_preorder',
    dayKey,
    weekKey: `week${weekNum}`,
    isFridayOff: dayKey === 'fri'
  };
}
