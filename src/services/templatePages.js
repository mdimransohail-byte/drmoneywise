/* ════════════════════════════════════════════════════════════════════════
   TEMPLATES SHOP PAGES
     /templates                      the shop
     /templates/<slug>               one template: what's inside, buy
     /templates/thanks?session_id=   back from Stripe: confirms and shows downloads
     /templates/download/<token>     the buyer's private download page
   Products and prices: src/data/templates.js
   ════════════════════════════════════════════════════════════════════════ */

import { buildHeadTags, pageShell } from './seoService.js';
import { TEMPLATES, BUNDLE, productBySlug, templateBySlug, listValue } from '../data/templates.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (n) => `$${Number(n).toFixed(2)}`;

/* A small picture of the spreadsheet: header, three numbers, a chart and rows */
export function previewSvg(t, big = false) {
  const c = t.colour;
  const W = 360; const H = 230;
  const tiles = {
    'simple-budget': [['Left to spend', '1,931'], ['Per day', '64.37'], ['Still to plan', '160']],
    'complete-budget': [['Money in', '4,617'], ['Left per week', '531'], ['Bills to pay', '180']],
    'portfolio-rebalancer': [['Portfolio', '38,850'], ['On target', '6 of 7'], ['Add', '+2,000']],
    'dividend-income-tracker': [['Per year', '1,391'], ['Per month', '116'], ['Yield on cost', '4.0%']],
    'halal-portfolio-zakat': [['Passing', '90%'], ['Zakat due', '481'], ['To purify', '2.46']],
  }[t.slug] || [['Total', '—'], ['Left', '—'], ['Goal', '—']];
  const bars = [38, 62, 45, 80, 55, 70, 90, 66, 74, 50, 85, 60];
  const rows = [0, 1, 2, 3].map((i) => `<rect x="20" y="${150 + i * 18}" width="320" height="14" rx="3" fill="${i % 2 ? '#f5efe2' : '#fff'}"/><rect x="26" y="${154 + i * 18}" width="${70 + (i * 23) % 50}" height="6" rx="3" fill="#c9c2b0"/><rect x="${250 - (i * 17) % 40}" y="${154 + i * 18}" width="${50 + (i * 17) % 40}" height="6" rx="3" fill="${['#1baf7a', '#e8a317', '#1baf7a', '#d23b3b'][i]}"/>`).join('');
  return `<svg class="tp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Preview of ${esc(t.name)}">
    <rect width="${W}" height="${H}" rx="14" fill="#fbf7ef"/>
    <rect width="${W}" height="34" rx="14" fill="#0a1128"/><rect y="20" width="${W}" height="14" fill="#0a1128"/>
    <text x="16" y="22" fill="#c9a227" font-family="Georgia,serif" font-size="13" font-weight="700">${esc(t.name)}</text>
    ${tiles.map(([l, v], i) => `<rect x="${20 + i * 110}" y="44" width="100" height="42" rx="8" fill="#fff" stroke="#e3dccb"/><text x="${70 + i * 110}" y="66" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="${i === 0 ? c : '#0a1128'}">${esc(v)}</text><text x="${70 + i * 110}" y="80" text-anchor="middle" font-family="Arial" font-size="8" fill="#6b6f80">${esc(l)}</text>`).join('')}
    ${bars.map((b, i) => `<rect x="${24 + i * 26}" y="${142 - b * 0.5}" width="16" height="${b * 0.5}" rx="2" fill="${c}" opacity="${0.55 + (i % 3) * 0.15}"/>`).join('')}
    ${rows}
  </svg>`;
}

const formats = '<span class="tp-fmt">Excel</span><span class="tp-fmt">Google Sheets</span>';
const buyBtn = (slug, label) => `<button type="button" class="pf-btn gold tp-buy" data-buy="${esc(slug)}">${esc(label)}</button>`;
const PROMISES = [['⚡', 'Instant download', 'Your files are ready the moment you pay, with a link emailed to you.'], ['⇄', 'Excel and Google Sheets', 'Every template in both, with live prices in Google Sheets.'], ['↻', 'Free updates for life', 'Your download link always gives you the newest version.'], ['✓', '30-day promise', 'If a template doesn’t work as described and we can’t fix it, you get your money back.'], ['✉', 'Setup help', 'Reply to your receipt or write to hello@drmoneywise.com.'], ['◎', 'Linked to Dr MoneyWise', 'Investing templates link each company to its report card and Shariah check.']];

const FAQ = [
  ['How do I get my files?', 'Straight after paying you land on your download page, and the same link is emailed to you. Download the Excel file, or press “Make a copy” for Google Sheets.'],
  ['Do I need to pay for anything else?', 'No subscription. Google Sheets is free with a Google account; Excel needs Microsoft Excel or the free Excel on the web.'],
  ['Can I use them on my phone?', 'Yes. The Google Sheets copy works in the Google Sheets app, and Excel files open in the Excel app.'],
  ['Do they work in any currency?', 'Yes. The templates show plain numbers, so use any currency you like.'],
  ['Do I need a Dr MoneyWise membership?', 'No. Anyone can buy a template. Members and non-members pay the same price.'],
  ['What if I need help?', 'Reply to your receipt email or write to hello@drmoneywise.com and we’ll help you set up.'],
  ['Can I get a refund?', 'If a template doesn’t work as described and we can’t fix it, we refund you in full within 30 days. Because files can’t be returned once downloaded, we don’t offer refunds for a change of mind.'],
  ['Is this financial advice?', 'No. The templates help you organise your own numbers and plans; the decisions are yours.'],
];
const faqHtml = () => `<div class="tp-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
const buyScript = `<script>
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-buy]'); if (!b) return;
  b.disabled = true; const t = b.textContent; b.textContent = 'Opening secure checkout…';
  let tok = ''; try { tok = JSON.parse(localStorage.getItem('drmoneywise-session') || '{}').token || ''; } catch (x) {}
  try {
    const r = await fetch('/api/templates/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { 'x-session-token': tok } : {}) }, body: JSON.stringify({ slug: b.dataset.buy }) });
    const d = await r.json(); if (!r.ok || !d.url) throw new Error(d.error || 'Please try again.');
    location.href = d.url;
  } catch (err) { b.disabled = false; b.textContent = t; alert('Sorry, checkout could not open: ' + err.message); }
});
</script>`;

function card(t) {
  return `<article class="tp-card" style="--c:${t.colour}">
      <a href="/templates/${t.slug}" class="tp-pic" aria-label="${esc(t.name)}">${previewSvg(t)}</a>
      <div class="tp-body">
        <div class="tp-tags"><span class="tp-group">${esc(t.group)}</span>${formats}</div>
        <h3><a href="/templates/${t.slug}">${esc(t.name)}</a></h3>
        <p>${esc(t.short)}</p>
        <div class="tp-foot"><b class="tp-price">${$(t.price)}</b><a class="pf-btn ghost" href="/templates/${t.slug}">Details</a>${buyBtn(t.slug, `Buy now · ${$(t.price)}`)}</div>
      </div>
    </article>`;
}

export function renderTemplatesShop(origin) {
  const head = buildHeadTags({
    title: 'Budget and investing spreadsheet templates (Excel and Google Sheets) | Dr MoneyWise',
    description: 'Budget, portfolio rebalancing, dividend income and halal investing and zakat templates for Excel and Google Sheets. Instant download, no subscription, free updates.',
    canonical: `${origin}/templates`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: TEMPLATES.map((t, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Product', name: t.name, description: t.short, url: `${origin}/templates/${t.slug}`, offers: { '@type': 'Offer', price: t.price.toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock' } } })) },
  });
  const saved = listValue() - BUNDLE.price;
  const body = `
    <section class="block tp-page">
      <div class="tp-hero">
        <div><span class="tp-eyebrow">Budgeting and investing templates</span>
          <h1>Know your numbers. Decide before the money moves.</h1>
          <p>Spreadsheets that do the maths for you: fill in your own numbers and plans, and see where you stand at a glance. For Excel and Google Sheets, with a Start Here guide inside each one.</p>
          <div class="tp-hero-points"><span>Instant download</span><span>No subscription</span><span>Free updates</span></div>
          <a class="pf-btn gold" href="#shop">See the templates</a></div>
        <div class="tp-hero-pic">${previewSvg(TEMPLATES[3], true)}</div>
      </div>

      <div class="tp-promises">${PROMISES.map(([i, h, p]) => `<div><i>${i}</i><b>${esc(h)}</b><span>${esc(p)}</span></div>`).join('')}</div>

      <h2 id="shop">The templates</h2>
      <div class="tp-grid">${TEMPLATES.map(card).join('')}</div>

      <div class="tp-bundle">
        <div><span class="tp-eyebrow">Best value</span><h2>${esc(BUNDLE.name)}</h2><p>${esc(BUNDLE.short)} Bought separately they cost ${$(listValue())}: you save ${$(saved)}.</p>
          <ul>${TEMPLATES.map((t) => `<li><a href="/templates/${t.slug}">${esc(t.name)}</a></li>`).join('')}</ul></div>
        <div class="tp-bundle-buy"><b class="tp-price">${$(BUNDLE.price)}</b><s>${$(listValue())}</s>${buyBtn(BUNDLE.slug, `Buy all five · ${$(BUNDLE.price)}`)}</div>
      </div>

      <h2>Good questions</h2>
      ${faqHtml()}
      <p class="pf-sub">Templates are tools to organise your own money. They are not financial, tax or religious advice. Payments are handled securely by Stripe.</p>
    </section>${buyScript}`;
  return pageShell({ head, body, active: 'tools' });
}

export function renderTemplateDetail(origin, slug, query = {}) {
  const t = templateBySlug(slug);
  if (!t) return null;
  const head = buildHeadTags({
    title: `${t.name}: ${t.group.toLowerCase()} template for Excel and Google Sheets | Dr MoneyWise`,
    description: `${t.short} Instant download, Excel and Google Sheets, free updates. ${$(t.price)}.`,
    canonical: `${origin}/templates/${t.slug}`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'Product', name: t.name, description: t.short, brand: { '@type': 'Brand', name: 'Dr MoneyWise' }, offers: { '@type': 'Offer', price: t.price.toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: `${origin}/templates/${t.slug}` } },
  });
  const others = TEMPLATES.filter((x) => x.slug !== slug);
  const body = `
    <section class="block tp-page" style="--c:${t.colour}">
      <p class="nl-back"><a href="/templates">← All templates</a></p>
      ${query.checkout === 'cancelled' ? '<p class="note-box">Checkout was cancelled, so nothing was charged. You can try again whenever you like.</p>' : ''}
      <div class="tp-detail">
        <div class="tp-detail-pic">${previewSvg(t, true)}</div>
        <div>
          <div class="tp-tags"><span class="tp-group">${esc(t.group)}</span>${formats}</div>
          <h1>${esc(t.name)}</h1>
          <p class="tp-lead">${esc(t.short)}</p>
          <div class="tp-buybox"><b class="tp-price">${$(t.price)}</b>${buyBtn(t.slug, `Buy now · ${$(t.price)}`)}<span>Instant download · No subscription · Free updates</span></div>
          <h2>What it does for you</h2>
          <ul class="tp-ticks">${t.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
          <p><b>Made for:</b> ${esc(t.forWho)}</p>
        </div>
      </div>

      <h2>What’s inside</h2>
      <div class="tp-tabs">${t.tabs.map(([n, d], i) => `<div><span>${i + 1}</span><b>${esc(n)}</b><p>${esc(d)}</p></div>`).join('')}</div>

      <h2>What you get</h2>
      <div class="tp-promises four">${PROMISES.slice(0, 4).map(([i, h, p]) => `<div><i>${i}</i><b>${esc(h)}</b><span>${esc(p)}</span></div>`).join('')}</div>

      <div class="tp-bundle small"><div><b>Want them all?</b> ${esc(BUNDLE.name)} for ${$(BUNDLE.price)} instead of ${$(listValue())}.</div>${buyBtn(BUNDLE.slug, `Buy all five · ${$(BUNDLE.price)}`)}</div>

      <h2>Good questions</h2>
      ${faqHtml()}

      <h2>More templates</h2>
      <div class="tp-grid">${others.map(card).join('')}</div>
    </section>${buyScript}`;
  return pageShell({ head, body, active: 'tools' });
}

/* The buyer's download page (also shown straight after paying) */
export function downloadPageHtml(origin, order, sheets, { justPaid = false } = {}) {
  const head = buildHeadTags({ title: 'Your templates | Dr MoneyWise', description: 'Your template downloads.', canonical: `${origin}/templates` }) + '<meta name="robots" content="noindex" />';
  const items = order.items.map((s) => templateBySlug(s)).filter(Boolean);
  const body = `
    <section class="block tp-page">
      <div class="tp-thanks">
        <h1>${justPaid ? 'Thank you! Your templates are ready.' : 'Your templates'}</h1>
        <p>${justPaid ? `We’ve also emailed this page’s link to <b>${esc(order.email)}</b>. ` : ''}Bookmark this page: it always has the newest version of your template${items.length > 1 ? 's' : ''}, free.</p>
      </div>
      <div class="tp-dl">${items.map((t) => `
        <article style="--c:${t.colour}">
          <div class="tp-dl-pic">${previewSvg(t)}</div>
          <div>
            <h2>${esc(t.name)}</h2>
            <div class="tp-dl-btns">
              <a class="pf-btn gold" href="/templates/file/${esc(order.token)}/${esc(t.slug)}">⬇ Download for Excel</a>
              ${sheets[t.slug] ? `<a class="pf-btn ghost" href="${esc(sheets[t.slug])}" target="_blank" rel="noopener">Make a copy in Google Sheets</a>` : '<span class="tp-note">Google Sheets: open drive.google.com, press New → File upload, choose the Excel file, then open it with Google Sheets.</span>'}
            </div>
            <p class="pf-sub">Open the <b>Start Here</b> tab first: it explains each tab in a few lines.</p>
          </div>
        </article>`).join('')}
      </div>
      <div class="tp-help">
        <h2>Getting started</h2>
        <ol><li>Download the Excel file or make your Google Sheets copy.</li><li>Open the Start Here tab and follow the steps.</li><li>Type over the example rows with your own numbers: yellow cells are yours to fill in.</li></ol>
        <p>Need a hand? Reply to your receipt email or write to <a href="mailto:hello@drmoneywise.com">hello@drmoneywise.com</a>.</p>
      </div>
      <p class="pf-sub">For your personal use. Please don’t share the file or this link.</p>
    </section>`;
  return pageShell({ head, body, active: 'tools' });
}

export function pendingPageHtml(origin, sessionId) {
  const head = buildHeadTags({ title: 'Your payment is processing | Dr MoneyWise', description: 'Your payment is processing.', canonical: `${origin}/templates` }) + '<meta name="robots" content="noindex" />';
  const body = `<section class="block tp-page"><div class="tp-thanks"><h1>Your payment is still processing</h1><p>This usually takes a few seconds. This page will refresh by itself, and we’ll email your download link as soon as the payment is confirmed.</p></div></section>
    <script>setTimeout(function(){ location.href = '/templates/thanks?session_id=${encodeURIComponent(sessionId)}'; }, 5000);</script>`;
  return pageShell({ head, body, active: 'tools' });
}

export const templatesSitemap = (origin) => [`${origin}/templates`, ...TEMPLATES.map((t) => `${origin}/templates/${t.slug}`)];
