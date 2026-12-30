/**
 * Light versions of the photos, icons and share images.
 * File names contain a hash of the source, so they can be cached for a year and
 * are only rebuilt when the original photo changes.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const hash = buf => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
const exists = f => fs.access(f).then(() => true, () => false);

export async function buildImages(root, raw) {
  const outDir = path.join(root, 'assets/images/opt');
  await fs.mkdir(outDir, { recursive: true });
  const used = new Set();
  const images = {}; // original path -> [light, w, h, originalW, originalH]

  async function light(key, buf, name, width, { quality = 72, height = null, fit = 'inside' } = {}) {
    const meta = await sharp(buf).metadata();
    const file = `${name}-${width}.${hash(buf)}.webp`;
    const abs = path.join(outDir, file);
    if (!(await exists(abs))) {
      await sharp(buf).resize({ width, height, fit, withoutEnlargement: true }).webp({ quality, effort: 6 }).toFile(abs);
    }
    used.add(file);
    const m = await sharp(abs).metadata();
    const entry = [`/assets/images/opt/${file}`, m.width, m.height, meta.width, meta.height];
    if (key) images[key] = entry;
    return entry;
  }
  // 4:3 crop around the middle, for the dish cards (some photos are very wide banners)
  async function thumb(buf, name) {
    const meta = await sharp(buf).metadata();
    const h = Math.min(360, meta.height, Math.floor(meta.width * 0.75));
    const w = Math.round(h / 0.75);
    const file = `${name}-card.${hash(buf)}.webp`;
    const abs = path.join(outDir, file);
    if (!(await exists(abs))) await sharp(buf).resize({ width: w, height: h, fit: 'cover' }).webp({ quality: 72, effort: 6 }).toFile(abs);
    used.add(file);
    return [`/assets/images/opt/${file}`, w, h];
  }
  const read = rel => fs.readFile(path.join(root, rel));

  // Photos the pages use at a known size
  const fixed = [
    ['assets/images/hero_home_sec.webp', 720, 68],
    ['assets/images/hero_home_bg.webp', 369, 45],
    ['assets/images/logo_new.jpg', 240, 82],
    ['assets/images/logo_transparent.png', 240, 82],
    ['assets/images/logo_circle.png', 240, 82],
    ['assets/images/jfda_cert.jpg', 720, 72],
    ['assets/images/about_hero_main.webp', 720, 72],
    ['assets/images/subscription_hero.jpg', 800, 68]
  ];
  await Promise.all(fixed.map(async ([rel, w, q]) => light(rel, await read(rel), path.parse(rel).name, w, { quality: q })));

  // Dish photos: files in the project, or photos stored inside the database
  const dishes = {}; // product id -> { card, large }
  const productColumn = async p => {
    const src = p.image || '';
    if (!src) return;
    let buf;
    let key = null;
    if (src.startsWith('data:')) {
      buf = Buffer.from(src.slice(src.indexOf(',') + 1), 'base64');
    } else if (/^https?:/.test(src)) {
      return;
    } else {
      key = src.replace(/^\//, '').replace(/\?.*$/, '');
      if (!(await exists(path.join(root, key)))) {
        console.warn(`  photo missing on disk: ${key} (${p.id})`);
        return;
      }
      buf = await read(key);
    }
    const size = await sharp(buf).metadata();
    const scale = size.width > size.height * 2 ? 2 : 1; // wide banners: the dish is small in the middle
    dishes[p.id] = {
      card: await light(key, buf, p.id, 480 * scale, { quality: 70 }),
      large: await light(null, buf, p.id, 960 * scale, { quality: 74 }),
      thumb: await thumb(buf, p.id),
      buf
    };
  };
  for (const p of raw.products) await productColumn(p);

  // Ingredient icons and category artwork referenced by the database stay as they are.

  // Subscription brochures (the first one may be stored inside the database)
  const slides = [];
  const slidesSmall = []; // phones
  for (const [i, s] of (raw.subscription.slider || []).entries()) {
    const url = String(s.url || '');
    if (!url) continue;
    const buf = url.startsWith('data:') ? Buffer.from(url.slice(url.indexOf(',') + 1), 'base64') : await read(url.replace(/^\//, ''));
    slides.push(await light(url.startsWith('data:') ? null : url, buf, `brochure-${i + 1}`, 900, { quality: 74 }));
    slidesSmall.push(await light(null, buf, `brochure-${i + 1}`, 680, { quality: 72 }));
  }

  const subHeroSmall = await light(null, await read('assets/images/subscription_hero.jpg'), 'subscription_hero', 680, { quality: 56 });

  // Remove light versions nobody uses any more (only files this script created)
  for (const f of await fs.readdir(outDir)) if (!used.has(f)) await fs.rm(path.join(outDir, f));

  await buildIcons(root);
  const share = await buildShareImages(root, dishes);
  return { images, dishes, slides, slidesSmall, subHeroSmall, share };
}

async function buildIcons(root) {
  const dir = path.join(root, 'assets/icons');
  await fs.mkdir(dir, { recursive: true });
  const logo = await fs.readFile(path.join(root, 'assets/images/logo_circle.png'));
  const square = await sharp(logo).trim().resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const jobs = [48, 96, 192, 512].map(async s => {
    const f = path.join(dir, `icon-${s}.png`);
    if (!(await exists(f))) await sharp(square).resize(s, s).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(f);
  });
  const pad = async (file, size, inner) => {
    const f = path.join(dir, file);
    if (await exists(f)) return;
    const img = await sharp(square).resize(inner, inner).toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: '#F7F3EA' } })
      .composite([{ input: img }]).png({ palette: true, quality: 90 }).toFile(f);
  };
  jobs.push(pad('apple-touch-icon.png', 180, 160), pad('maskable-512.png', 512, 380));
  jobs.push((async () => {
    const f = path.join(root, 'favicon.ico');
    if (await exists(f)) return;
    const pngs = await Promise.all([16, 32, 48].map(s => sharp(square).resize(s, s).png().toBuffer()));
    const head = Buffer.alloc(6 + 16 * pngs.length);
    head.writeUInt16LE(1, 2);
    head.writeUInt16LE(pngs.length, 4);
    let offset = head.length;
    pngs.forEach((p, i) => {
      const at = 6 + 16 * i;
      const size = [16, 32, 48][i];
      head.writeUInt8(size, at);
      head.writeUInt8(size, at + 1);
      head.writeUInt16LE(1, at + 4);
      head.writeUInt16LE(32, at + 6);
      head.writeUInt32LE(p.length, at + 8);
      head.writeUInt32LE(offset, at + 12);
      offset += p.length;
    });
    await fs.writeFile(f, Buffer.concat([head, ...pngs]));
  })());
  await Promise.all(jobs);
}

// 1200x630 pictures for WhatsApp, Facebook and search results: dish photo + logo on brand green (no text to render)
async function buildShareImages(root, dishes) {
  const dir = path.join(root, 'assets/share');
  await fs.mkdir(dir, { recursive: true });
  const logo = await sharp(await fs.readFile(path.join(root, 'assets/images/logo_circle.png'))).trim().resize(300, 300, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const file = rel => fs.readFile(path.join(root, rel));
  const sources = {
    home: () => file('assets/images/hero_home_sec.webp'),
    menu: () => dishes['zinger-box']?.buf,
    burgers: () => dishes['classic-burger']?.buf,
    sandwiches: () => dishes['prod-mv77bhgh-kpaja']?.buf || dishes['zinger-wrap']?.buf,
    broasted: () => dishes['broasted-8']?.buf,
    'daily-meals': () => dishes['caesar-salad']?.buf,
    tawasi: () => dishes['mandi']?.buf,
    subscriptions: () => file('assets/images/subscription_hero.jpg'),
    about: () => file('assets/images/about_hero_main.webp')
  };
  const share = {};
  for (const [name, load] of Object.entries(sources)) {
    const buf = (await load()) || (await sources.home());
    const out = `${name}.${hash(buf)}.jpg`;
    const abs = path.join(dir, out);
    if (!(await exists(abs))) {
      for (const f of await fs.readdir(dir)) if (f.startsWith(`${name}.`)) await fs.rm(path.join(dir, f));
      const photo = await sharp(buf).flatten({ background: '#F7F3EA' }).resize(780, 630, { fit: 'cover' }).toBuffer();
      await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#063B29' } })
        .composite([{ input: photo, left: 420, top: 0 }, { input: logo, left: 60, top: 165 }])
        .jpeg({ quality: 82, mozjpeg: true }).toFile(abs);
    }
    share[name] = `/assets/share/${out}`;
  }
  return share;
}
