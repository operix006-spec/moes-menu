import { SITE_URL } from '../../lib/catalog.js';

export const SITE = SITE_URL;
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const plain = html => String(html).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// People search for «جلوتين», the database sometimes says «غلوتين»
export const gluten = s => String(s ?? '').replace(/غلوتين/g, 'جلوتين').replace(/\s+/g, ' ').trim();

export const num = n => Number(Number(n).toFixed(2)).toString();
export const jod = (n, lang = 'ar') => (lang === 'ar' ? `${num(n)} ${Number(n) >= 3 && Number(n) <= 10 && Number.isInteger(Number(n)) ? 'دنانير' : 'دينار'}` : `${num(n)} JOD`);

export function hour(time, lang = 'ar') {
  const [h, m] = String(time).split(':').map(Number);
  const h12 = h % 12 || 12;
  const mm = m ? `:${String(m).padStart(2, '0')}` : '';
  if (lang === 'en') return `${h12}${mm} ${h < 12 ? 'am' : 'pm'}`;
  return `${h12}${mm} ${h === 12 ? 'ظهراً' : h < 12 ? 'صباحاً' : h < 18 ? 'مساءً' : 'مساءً'}`;
}

export const CATEGORY_PATHS = {
  burgers: '/menu/burgers',
  'sandwiches-quesadilla': '/menu/sandwiches',
  'chicken-boxes': '/menu/broasted',
  'daily-meals': '/menu/daily-meals',
  'main-dishes': '/menu/tawasi'
};

export function waLink(number, text) {
  return `https://wa.me/${String(number).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}
