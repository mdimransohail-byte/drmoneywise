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

const formats = '<span class="tq-fmt"><b>X</b> Excel</span><span class="tq-fmt g"><b>▦</b> Google Sheets</span>';
const buyBtn = (slug, label, cls = '') => `<button type="button" class="tq-buy ${cls}" data-buy="${esc(slug)}">${esc(label)}</button>`;
const img = (f) => `/templates-img/${f}`;

/* A spreadsheet window showing real pictures of the file's tabs; the tab
   bar at the bottom switches between them (public/templates-shop.js). */
export function sheetWindow(t, { large = false, eager = false } = {}) {
  return `<figure class="tq-win${large ? ' large' : ''}" data-win style="--c:${t.colour}">
      <div class="tq-win-bar"><i></i><i></i><i></i><span>${esc(t.file)}</span></div>
      <div class="tq-win-view">${t.images.map(([tab, f], i) => `<a href="${img(f)}" target="_blank" rel="noopener" class="tq-shot${i ? '' : ' on'}" data-shot="${i}" aria-label="${esc(`${t.name}: ${tab} tab, full size`)}"><img src="${img(f)}" alt="${esc(`${t.name}, ${tab} tab`)}" loading="${eager && !i ? 'eager' : 'lazy'}" decoding="async"></a>`).join('')}</div>
      <div class="tq-win-tabs" role="tablist">${t.images.map(([tab], i) => `<button type="button" role="tab" class="${i ? '' : 'on'}" data-tab="${i}">${esc(tab)}</button>`).join('')}<span class="tq-real">Real screens from the file</span></div>
    </figure>`;
}

const PROMISES = [['⚡', 'Instant download', 'Ready the moment you pay, with the link emailed to you.'], ['⇄', 'Excel and Google Sheets', 'One file that opens in both.'], ['↻', 'Free updates for life', 'Your link always gives the newest version.'], ['✓', '30-day promise', 'If it doesn’t work as described and we can’t fix it, full refund.'], ['✉', 'Setup help', 'Write to hello@drmoneywise.com.'], ['◎', 'Linked to our research', 'Investing templates link each company to its report card.']];

const FAQ = [
  ['How do I get my files?', 'Straight after paying you land on your download page, and the same link is emailed to you. Download the Excel file. To use Google Sheets instead, upload the file to your Google Drive and open it with Google Sheets: everything works there too.'],
  ['Which programs do they work in?', 'Excel 2010 or later (Windows and Mac), Microsoft 365, the free Excel on the web, Google Sheets and LibreOffice. You get one file that works in all of them, with no subscription to us: Google Sheets and Excel on the web are free.'],
  ['Do share prices update by themselves?', 'In the investing templates, yes in Google Sheets (free) and in Excel with a Microsoft 365 subscription, when you are online. Older Excel versions (2016, 2019, 2021, 2024) and LibreOffice can’t fetch prices, so you type the latest price in the “Your price” column: it takes a minute. A price you type is always used first.'],
  ['Do they work in any currency?', 'Yes. The templates use plain numbers, so use any currency you like.'],
  ['Do I need a Dr MoneyWise membership?', 'No. Anyone can buy a template, and everyone pays the same price.'],
  ['Can I get a refund?', 'If a template doesn’t work as described and we can’t fix it, we refund you in full within 30 days. Because files can’t be returned once downloaded, we don’t refund a change of mind.'],
  ['What if I need help?', 'Reply to your receipt email or write to hello@drmoneywise.com and we’ll help you set up.'],
  ['Is this financial advice?', 'No. The templates help you organise your own numbers and plans; the decisions are yours.'],
];
const faqHtml = () => `<div class="tq-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
const shopScript = '<script src="/templates-shop.js" defer></script>';

/* One template as a wide row: real screens on one side, the sell on the other */
function showcase(t, i) {
  return `<article class="tq-row${i % 2 ? ' flip' : ''}" id="${t.slug}" style="--c:${t.colour}">
      ${sheetWindow(t)}
      <div class="tq-copy">
        <p class="tq-goal">“${esc(t.goal)}”</p>
        <h3><a href="/templates/${t.slug}">${esc(t.name)}</a></h3>
        <p class="tq-short">${esc(t.short)}</p>
        <ul class="tq-ticks">${t.features.slice(0, 3).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <div class="tq-formats">${formats}<span class="tq-tabcount">${t.tabs.length} tabs</span></div>
        <div class="tq-actions"><span class="tq-price">${$(t.price)}</span>${buyBtn(t.slug, 'Buy and download')}<a class="tq-more" href="/templates/${t.slug}">Look inside →</a></div>
      </div>
    </article>`;
}

export function renderTemplatesShop(origin) {
  const head = buildHeadTags({
    title: 'Budget and investing spreadsheet templates (Excel and Google Sheets) | Dr MoneyWise',
    description: 'Budget, portfolio rebalancing, dividend income and halal investing and zakat templates for Excel and Google Sheets. Instant download, no subscription, free updates.',
    canonical: `${origin}/templates`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: TEMPLATES.map((t, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Product', name: t.name, description: t.short, image: `${origin}${img(t.images[0][1])}`, url: `${origin}/templates/${t.slug}`, offers: { '@type': 'Offer', price: t.price.toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock' } } })) },
  });
  const saved = listValue() - BUNDLE.price;
  const body = `
    <section class="block tq-page">
      <div class="tq-hero">
        <div class="tq-hero-copy">
          <p class="tq-kicker">Dr MoneyWise templates</p>
          <h1>Spreadsheets that do the maths, so you make the decisions.</h1>
          <p>Ready-built files for budgeting, investing and halal investing. Type in your own numbers and they show you what’s left, what’s off target and what to do next.</p>
          <div class="tq-stats"><div><b>${TEMPLATES.length}</b><span>templates</span></div><div><b>2</b><span>formats each</span></div><div><b>${$(Math.min(...TEMPLATES.map((t) => t.price)))}</b><span>from</span></div></div>
          <div class="tq-hero-btns"><a class="tq-buy" href="#pick">Find your template</a>${buyBtn(BUNDLE.slug, `All five for ${$(BUNDLE.price)}`, 'ghost')}</div>
        </div>
        <div class="tq-hero-stack" aria-hidden="true">
          <img src="${img(TEMPLATES[3].images[0][1])}" alt="" class="s1" loading="eager">
          <img src="${img(TEMPLATES[1].images[0][1])}" alt="" class="s2" loading="eager">
          <img src="${img(TEMPLATES[2].images[0][1])}" alt="" class="s3" loading="eager">
        </div>
      </div>

      <div class="tq-pick" id="pick"><h2>What do you want to sort out?</h2>
        <div>${TEMPLATES.map((t) => `<a href="#${t.slug}" style="--c:${t.colour}"><span>${esc(t.goal)}</span><b>${esc(t.name)} · ${$(t.price)}</b></a>`).join('')}</div>
      </div>

      <div class="tq-rows">${TEMPLATES.map(showcase).join('')}</div>

      <div class="tq-bundle">
        <div class="tq-bundle-copy"><p class="tq-kicker">Best value</p><h2>Get all five for ${$(BUNDLE.price)}</h2><p>Every template in the shop, with future updates, for less than the price of three. Bought one by one: ${$(listValue())}. You save ${$(saved)}.</p></div>
        <div class="tq-bundle-thumbs">${TEMPLATES.map((t) => `<img src="${img(t.images[0][1])}" alt="${esc(t.name)}" loading="lazy">`).join('')}</div>
        <div class="tq-bundle-buy"><s>${$(listValue())}</s><span class="tq-price">${$(BUNDLE.price)}</span>${buyBtn(BUNDLE.slug, 'Buy all five')}</div>
      </div>

      <div class="tq-promises">${PROMISES.map(([i, h, p]) => `<div><i>${i}</i><b>${esc(h)}</b><span>${esc(p)}</span></div>`).join('')}</div>

      <h2>Questions</h2>
      ${faqHtml()}
      <p class="pf-sub">Templates are tools to organise your own money. They are not financial, tax or religious advice. Payments are handled securely by Stripe.</p>
    </section>${shopScript}`;
  return pageShell({ head, body, active: 'templates' });
}

export function renderTemplateDetail(origin, slug, query = {}) {
  const t = templateBySlug(slug);
  if (!t) return null;
  const head = buildHeadTags({
    title: `${t.name}: ${t.group.toLowerCase()} template for Excel and Google Sheets | Dr MoneyWise`,
    description: `${t.short} Instant download, Excel and Google Sheets, free updates. ${$(t.price)}.`,
    canonical: `${origin}/templates/${t.slug}`,
    image: `${origin}${img(t.images[0][1])}`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'Product', name: t.name, description: t.short, image: `${origin}${img(t.images[0][1])}`, brand: { '@type': 'Brand', name: 'Dr MoneyWise' }, offers: { '@type': 'Offer', price: t.price.toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: `${origin}/templates/${t.slug}` } },
  });
  const others = TEMPLATES.filter((x) => x.slug !== slug);
  const body = `
    <section class="block tq-page" style="--c:${t.colour}">
      <p class="nl-back"><a href="/templates">← All templates</a></p>
      ${query.checkout === 'cancelled' ? '<p class="note-box">Checkout was cancelled, so nothing was charged. You can try again whenever you like.</p>' : ''}
      <div class="tq-detail">
        <div class="tq-detail-main">
          <p class="tq-goal">“${esc(t.goal)}”</p>
          <h1>${esc(t.name)}</h1>
          <p class="tq-short big">${esc(t.short)}</p>
          ${sheetWindow(t, { large: true, eager: true })}
        </div>
        <aside class="tq-buycard">
          <span class="tq-price">${$(t.price)}</span>
          <p>One-off payment · no subscription</p>
          ${buyBtn(t.slug, 'Buy and download', 'wide')}
          <ul class="tq-mini"><li>Excel <b>and</b> Google Sheets</li><li>Instant download, link emailed</li><li>Free updates for life</li><li>Start Here guide inside</li><li>30-day promise</li></ul>
          <div class="tq-or">or ${buyBtn(BUNDLE.slug, `get all five for ${$(BUNDLE.price)}`, 'link')}</div>
        </aside>
      </div>

      <div class="tq-two">
        <div><h2>What it does for you</h2><ul class="tq-ticks">${t.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul><p><b>Made for:</b> ${esc(t.forWho)}</p></div>
        <div><h2>Inside the file</h2><ol class="tq-inside">${t.tabs.map(([n, d]) => `<li><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join('')}</ol></div>
      </div>

      <h2>Questions</h2>
      ${faqHtml()}

      <h2>More templates</h2>
      <div class="tq-mini-grid">${others.map((o) => `<a href="/templates/${o.slug}" style="--c:${o.colour}"><img src="${img(o.images[0][1])}" alt="${esc(o.name)}" loading="lazy"><b>${esc(o.name)}</b><span>${$(o.price)}</span></a>`).join('')}</div>
    </section>${shopScript}`;
  return pageShell({ head, body, active: 'templates' });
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
          <div class="tp-dl-pic"><img src="/templates-img/${t.images[0][1]}" alt="" loading="lazy"></div>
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
