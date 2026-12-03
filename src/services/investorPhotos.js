/* ════════════════════════════════════════════════════════════════════════
   PHOTOS OF THE GREAT INVESTORS (Great Investors Scorecard)
   Only photos that Wikipedia marks as FREE (page_image_free = the image is
   on Wikimedia Commons, which only accepts freely licensed files that may
   be used commercially). Each photo is downloaded once, saved to
   data/investor-photos/<id>.jpg, and shown with its author and licence.
   If an investor has no free photo, the page shows his coloured initials.
   Checked again every 30 days.
   ════════════════════════════════════════════════════════════════════════ */

import fs from 'node:fs/promises';
import path from 'node:path';

const DIR = path.join(process.cwd(), 'data', 'investor-photos');
const INDEX = path.join(DIR, 'index.json');
const UA = `DrMoneyWise/1.0 (https://drmoneywise.com; ${process.env.SUPPORT_EMAIL || 'hello@drmoneywise.com'})`;
const RECHECK_MS = 30 * 24 * 60 * 60 * 1000;

export const WIKI_TITLES = {
  buffett: 'Warren_Buffett', munger: 'Charlie_Munger', graham: 'Benjamin_Graham',
  lynch: 'Peter_Lynch', greenblatt: 'Joel_Greenblatt', minervini: 'Mark_Minervini',
};

let cache = null;
let running = null;

const strip = (h) => String(h || '').replace(/<[^>]+>/gu, '').replace(/\s+/gu, ' ').trim();
async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function readIndex() {
  if (cache) return cache;
  try { cache = JSON.parse(await fs.readFile(INDEX, 'utf8')); } catch { cache = { checkedAt: null, photos: {} }; }
  return cache;
}

/** One investor: find his free lead photo on Wikipedia, download a small copy */
async function fetchOne(id, title) {
  const q = await getJson(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops&redirects=1&titles=${encodeURIComponent(title)}`);
  const page = Object.values(q?.query?.pages || {})[0];
  const file = page?.pageprops?.page_image_free; // only set when the photo is a free Commons file
  if (!file) return null;
  const info = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=240&titles=${encodeURIComponent(`File:${file}`)}`);
  const ii = Object.values(info?.query?.pages || {})[0]?.imageinfo?.[0];
  if (!ii?.thumburl) return null;
  const m = ii.extmetadata || {};
  const licence = strip(m.LicenseShortName?.value);
  if (!licence || /non-?free|fair use/iu.test(licence)) return null;
  const img = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } });
  if (!img.ok) return null;
  const buf = Buffer.from(await img.arrayBuffer());
  if (buf.length < 2000) return null;
  const ext = /\.png$/iu.test(ii.thumburl) ? 'png' : 'jpg';
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${id}.${ext}`), buf);
  return {
    src: `/investor-photo/${id}.${ext}`,
    author: strip(m.Artist?.value).slice(0, 120) || 'Unknown author',
    licence,
    licenceUrl: m.LicenseUrl?.value || null,
    sourceUrl: ii.descriptionurl,
  };
}

/** Fetch any missing photos (runs in the background; safe to call often) */
export function refreshInvestorPhotos(force = false) {
  if (running) return running;
  running = (async () => {
    const idx = await readIndex();
    if (!force && idx.checkedAt && Date.now() - new Date(idx.checkedAt).getTime() < RECHECK_MS) return idx;
    const photos = { ...idx.photos };
    for (const [id, title] of Object.entries(WIKI_TITLES)) {
      try { const p = await fetchOne(id, title); if (p) photos[id] = p; } catch (error) { console.error(`[photos] ${id}: ${error.message}`); }
    }
    cache = { checkedAt: new Date().toISOString(), photos };
    await fs.mkdir(DIR, { recursive: true });
    await fs.writeFile(INDEX, JSON.stringify(cache, null, 1));
    return cache;
  })().finally(() => { running = null; });
  return running;
}

/** { id: {src, author, licence, licenceUrl, sourceUrl} } for the photos we have */
export async function investorPhotos() {
  const idx = await readIndex();
  if (!idx.checkedAt || Date.now() - new Date(idx.checkedAt).getTime() > RECHECK_MS) refreshInvestorPhotos().catch(() => {});
  return idx.photos || {};
}

/** Serves /investor-photo/<id>.jpg — returns { body, type } or null */
export async function photoFile(name) {
  if (!/^[a-z]+\.(jpg|png)$/u.test(name)) return null;
  try { return { body: await fs.readFile(path.join(DIR, name)), type: name.endsWith('png') ? 'image/png' : 'image/jpeg' }; } catch { return null; }
}
