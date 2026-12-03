/* Pages for the Great Investors Scorecard (see greatInvestorsService.js).
   /great-investors            explainer, this month's featured table, look-up box
   /great-investors/<TICKER>   full scorecard of a featured company (for search engines)
   scorecardHtml() is also sent to public/greatinvestors.js for look-ups. */

import { buildHeadTags, pageShell } from './seoService.js';
import { FEATURED, INVESTORS, featured, scoreTicker, verdict, verdictColour } from './greatInvestorsService.js';
import { investorPhotos } from './investorPhotos.js';

/** Round picture of an investor: his free-licence photo, or his coloured initials */
function face(inv, photos, cls = 'gi-av') {
  const p = photos?.[inv.id];
  return p ? `<span class="${cls} gi-photo" style="--c:${inv.colour}"><img src="${p.src}" alt="${esc(inv.name)}" loading="lazy" /></span>` : `<span class="${cls}" style="--c:${inv.colour}">${initials(inv.name)}</span>`;
}
/** Photo credits (required by the photos' licences) */
function photoCredits(photos) {
  const list = INVESTORS.filter((i) => photos?.[i.id]).map((i) => { const p = photos[i.id]; return `${esc(i.name)}: <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.author)}</a>, ${p.licenceUrl ? `<a href="${esc(p.licenceUrl)}" target="_blank" rel="noopener">${esc(p.licence)}</a>` : esc(p.licence)}`; });
  return list.length ? `<p class="gi-credits">Photos from Wikimedia Commons. ${list.join(' · ')}.</p>` : '';
}

const esc = (v) => String(v ?? '').replace(/[&<>"]/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const initials = (n) => n.split(' ').map((w) => w[0]).join('');
const mark = (s) => (s === 100 ? ['✓', 'gi-yes'] : s === 50 ? ['~', 'gi-part'] : s === 0 ? ['✗', 'gi-no'] : ['–', 'gi-none']);

/** Round score dial */
export function dial(score, size = 120) {
  const r = 52; const c = 2 * Math.PI * r; const pct = score === null ? 0 : score / 100;
  return `<svg class="gi-dial" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Average score ${score ?? 'not available'} out of 100">
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="#ece6d6" stroke-width="12"/>
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="${verdictColour(score)}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="64" text-anchor="middle" font-size="30" font-weight="800" fill="#1d1a14">${score ?? '–'}</text>
    <text x="60" y="84" text-anchor="middle" font-size="11" fill="#6b6455">out of 100</text></svg>`;
}

/** The full scorecard for one company */
export function scorecardHtml(r, photos = {}) {
  const bars = r.investors.map((i) => `<div class="gi-bar"><span>${esc(i.name.split(' ').pop())}</span><i><b style="width:${i.score ?? 0}%;background:${i.colour}"></b></i><em>${i.score ?? '–'}</em></div>`).join('');
  const panels = r.investors.map((i) => `
        <article class="gi-panel" style="--c:${i.colour}">
          <header>${face(INVESTORS.find((x) => x.id === i.id), photos)}<div><h3>${esc(i.name)}</h3><p>${esc(INVESTORS.find((x) => x.id === i.id).short)}</p></div><strong class="gi-pill" style="background:${verdictColour(i.score)}">${i.score ?? '–'}</strong></header>
          <ul>${i.checks.map((k) => { const [m, cls] = mark(k.score); return `<li class="${cls}"><span class="gi-mk">${m}</span><div><b>${esc(k.label)}</b><small>${esc(k.rule)}</small></div><em>${esc(k.value)}</em></li>`; }).join('')}</ul>
          <footer>${esc(i.verdict)}</footer>
        </article>`).join('');
  return `
      <div class="gi-card">
        <div class="gi-top">
          ${dial(r.overall)}
          <div class="gi-top-text">
            <p class="gi-kicker">${esc(r.ticker)}${r.price ? ` · $${r.price.toFixed(2)}${r.priceDate ? ` on ${fmtDate(r.priceDate)}` : ''}` : ''}</p>
            <h2><a href="/stock/${encodeURIComponent(r.ticker)}">${esc(r.name)}</a></h2>
            <p class="gi-verdict" style="color:${verdictColour(r.overall)}">${esc(r.verdict)}${r.best ? ` · closest to ${esc(r.best)}’s style` : ''}</p>
            <p class="gi-small">Average of the six investors’ scores. Figures from the company’s latest yearly accounts filed with the SEC and the latest closing price.</p>
          </div>
          <div class="gi-bars">${bars}</div>
        </div>
        <div class="gi-panels">${panels}</div>
        <p class="gi-legend"><span class="gi-yes">✓ Meets the rule (100)</span><span class="gi-part">~ Close (50)</span><span class="gi-no">✗ Doesn’t (0)</span><span class="gi-none">– No figure (left out)</span></p>
      </div>`;
}

const chip = (s) => `<span class="gi-chip" style="background:${verdictColour(s)}">${s ?? '–'}</span>`;

function featuredTable(snap) {
  if (!snap.rows.length) return '<p class="note-box">This month’s scores are being worked out. Please check back shortly.</p>';
  return `
        <div class="gi-table-wrap"><table class="gi-table">
          <thead><tr><th>Company</th>${INVESTORS.map((i) => `<th style="--c:${i.colour}"><span class="gi-th">${esc(i.name.split(' ').pop())}</span></th>`).join('')}<th class="gi-avg-h">Average</th></tr></thead>
          <tbody>${snap.rows.map((r, n) => `<tr><td><a href="/great-investors/${encodeURIComponent(r.ticker)}"><span class="gi-rank">${n + 1}</span><b>${esc(r.ticker)}</b><small>${esc(r.name)}</small></a></td>${r.investors.map((i) => `<td>${chip(i.score)}</td>`).join('')}<td class="gi-avg">${chip(r.overall)}</td></tr>`).join('')}</tbody>
        </table></div>`;
}

export async function renderGreatInvestorsPage(origin) {
  const [snap, photos] = await Promise.all([featured(), investorPhotos()]);
  const top = snap.rows.find((r) => r.overall !== null);
  const head = buildHeadTags({
    title: 'Great Investors Scorecard: stocks rated the Buffett, Munger and Lynch way | Dr MoneyWise',
    description: 'Big companies scored against the published rules of Warren Buffett, Charlie Munger, Benjamin Graham, Peter Lynch, Joel Greenblatt and Mark Minervini: P/E, debt, sales growth, margins and more, with an average score.',
    canonical: `${origin}/great-investors`,
  });
  const cards = INVESTORS.map((i) => `
          <article class="gi-inv" style="--c:${i.colour}">
            <div class="gi-inv-head">${face(i, photos)}<div><h3>${esc(i.name)}</h3><p>${esc(i.short)}</p></div></div>
            <p class="gi-idea">${esc(i.idea)}</p>
            <ul>${i.checks.map(([label, rule]) => `<li><b>${esc(label)}:</b> ${esc(rule)}</li>`).join('')}</ul>
            <a class="gi-src" href="${i.source[1]}" target="_blank" rel="noopener">Source: ${esc(i.source[0])} ↗</a>
          </article>`).join('');
  const body = `
      <section class="gi-hero">
        <div class="gi-hero-text">
          <p class="eyebrow">Great Investors Scorecard</p>
          <h1>Would the great investors buy it?</h1>
          <p>We check companies against simple rules taken from six famous investors’ own books and letters: price, debt, profits, sales growth and more. Each rule scores 0, 50 or 100; each investor gets an average, and the company gets one overall score.</p>
          <div class="gi-hero-btns"><a class="button" href="#gi-check">Score a company</a><a class="button ghost" href="#gi-featured">This month’s scores</a></div>
        </div>
        <div class="gi-hero-faces" aria-hidden="true">${INVESTORS.map((i, n) => `<span style="--c:${i.colour};--n:${n}">${face(i, photos, 'gi-hf')}<small>${esc(i.name.split(' ').pop())}</small></span>`).join('')}</div>
      </section>

      ${top ? `<section class="block gi-spot">
        <div class="gi-spot-in">
          ${dial(top.overall, 110)}
          <div><p class="gi-kicker">Top scorer this month</p><h2>${esc(top.name)} <small>${esc(top.ticker)}</small></h2><p>${esc(top.verdict)}${top.best ? `, closest to ${esc(top.best)}’s style` : ''}. <a href="/great-investors/${encodeURIComponent(top.ticker)}">See every check →</a></p></div>
        </div>
      </section>` : ''}

      <section class="block" id="gi-featured">
        <div class="block-head"><div><h2>This month’s scores: ${FEATURED.length} of the world’s biggest companies</h2><p>Click a company to see every check. ${snap.updatedAt ? `Updated ${fmtDate(snap.updatedAt)}; scores are refreshed on the 1st of each month, so new yearly results are picked up as they are filed.` : ''}</p></div></div>
        ${featuredTable(snap)}
        <p class="gi-legend"><span style="--b:#0f8a54">80+ Strong fit</span><span style="--b:#1baf7a">60–79 Good fit</span><span style="--b:#e8a317">40–59 Mixed</span><span style="--b:#d23b3b">Under 40 Weak fit</span></p>
      </section>

      <section class="block gi-check" id="gi-check">
        <div class="gi-check-in">
          <div>
            <h2>Score any US-listed company</h2>
            <p>Type a company name or ticker and we work out its scores from its official SEC filings.</p>
            <div class="gi-plans">
              <span><em>Free</em><small>All readers can view the ${FEATURED.length} scores listed above.</small></span>
              <span><em>Regular</em><small>Members can score 15 more companies of their choice each month.</small></span>
              <span><em>Premium</em><small>Members can score as many companies as they like.</small></span>
            </div>
            <p class="gi-join">To join, <a href="/membership">click here</a>.</p>
          </div>
          <form id="giForm" class="gi-form" autocomplete="off">
            <label><span class="sr-only">Company name or ticker</span><input id="giInput" type="text" placeholder="e.g. Nike or NKE" data-suggest="ticker" required /></label>
            <button class="button" type="submit">Score it</button>
            <p id="giLeft" class="gi-left" aria-live="polite"></p>
          </form>
        </div>
        <div id="giResult" aria-live="polite"></div>
      </section>

      <section class="block">
        <div class="block-head"><div><h2>The six investors and their rules</h2><p>Each investor’s approach turned into simple checks we can measure from company accounts and share prices.</p></div></div>
        <div class="gi-invs">${cards}</div>
      </section>

      <section class="block gi-how">
        <div class="gi-how-grid">
          <div style="--c:#1baf7a"><b>1</b><h3>Every rule is scored</h3><p>100 if the company meets it, 50 if it is close, 0 if not. If a figure is missing, that rule is left out rather than scored as a fail.</p></div>
          <div style="--c:#2a78d6"><b>2</b><h3>Each investor gets an average</h3><p>The average of that investor’s rules. We need at least three rules with figures to give a score.</p></div>
          <div style="--c:#e8a33d"><b>3</b><h3>One overall score</h3><p>The average of the six investors. A high score means the company fits several different styles at once.</p></div>
          <div style="--c:#e5566f"><b>4</b><h3>Know the limits</h3><p>These are our simplified readings of each investor’s published ideas, not their own picks. They have not reviewed or endorsed this page. Not advice to buy or sell.</p></div>
        </div>
      </section>
      ${photoCredits(photos)}
      <script src="/greatinvestors.js" defer></script>`;
  return pageShell({ head, body, active: 'top10' });
}

export async function renderGreatInvestorsTicker(origin, rawTicker) {
  const t = String(rawTicker || '').toUpperCase().replace(/\./gu, '-').replace(/[^A-Z0-9-]/gu, '').slice(0, 10);
  if (!t) return null;
  const [snap, photos] = await Promise.all([featured(), investorPhotos()]);
  const others = snap.rows.filter((x) => x.ticker !== t).slice(0, 8).map((x) => `<a href="/great-investors/${x.ticker}">${chip(x.overall)}<b>${esc(x.ticker)}</b><small>${esc(x.name)}</small></a>`).join('');
  const more = `<section class="block"><div class="block-head"><div><h2>Published scorecards</h2></div><a class="go-link" href="/great-investors#gi-check">Score another company →</a></div><div class="gi-more">${others}</div></section>${photoCredits(photos)}`;

  if (!FEATURED.includes(t)) {
    // Not published: members' look-up, filled in by public/greatinvestors.js (uses a monthly check)
    const head = buildHeadTags({ title: `${t}: Great Investors Scorecard | Dr MoneyWise`, description: `How ${t} scores against the rules of Buffett, Munger, Graham, Lynch, Greenblatt and Minervini.`, canonical: `${origin}/great-investors/${t}` });
    const body = `
      <section class="block gi-one">
        <p class="crumbs"><a href="/great-investors">Great Investors Scorecard</a> › ${esc(t)}</p>
        <div id="giResult" data-ticker="${esc(t)}" aria-live="polite"><div class="pf-loading">Working out ${esc(t)}’s scores from its SEC filings…</div></div>
        <p id="giLeft" class="gi-left"></p>
        <p class="gi-small">Simplified rules based on each investor’s published books and letters; they have not reviewed or endorsed them. Not advice to buy or sell. <a href="/stock/${encodeURIComponent(t)}">See the full company page →</a></p>
      </section>
      ${more}
      <script src="/greatinvestors.js" defer></script>`;
    return pageShell({ head: head + '<meta name="robots" content="noindex" />', body, active: 'top10' });
  }

  const r = snap.rows.find((x) => x.ticker === t) || (await scoreTicker(t));
  if (!r || r.foreign || r.busy) return null;
  const head = buildHeadTags({
    title: `${r.name} (${t}) rated by Buffett, Munger, Graham, Lynch, Greenblatt and Minervini rules | Dr MoneyWise`,
    description: `${r.name} scores ${r.overall ?? '–'} out of 100 (${verdict(r.overall)}) against six great investors’ rules: P/E, debt, return on equity, margins, sales and earnings growth.`,
    canonical: `${origin}/great-investors/${t}`,
  });
  const body = `
      <section class="block gi-one">
        <p class="crumbs"><a href="/great-investors">Great Investors Scorecard</a> › ${esc(r.name)}</p>
        ${scorecardHtml(r, photos)}
        <p class="gi-small">${snap.updatedAt ? `Scores worked out on ${fmtDate(snap.updatedAt)} and refreshed monthly.` : ''} Simplified rules based on each investor’s published books and letters; they have not reviewed or endorsed them. Not advice to buy or sell. <a href="/stock/${encodeURIComponent(t)}">See ${esc(r.name)}’s full company page →</a></p>
      </section>
      ${more}`;
  return pageShell({ head, body, active: 'top10' });
}

/** Box for the company page (/stock/<TICKER>): links to its scorecard */
export async function companyBoxHtml(ticker, name) {
  const t = String(ticker || '').toUpperCase();
  const [snap, photos] = await Promise.all([featured().catch(() => ({ rows: [] })), investorPhotos().catch(() => ({}))]);
  const r = snap.rows.find((x) => x.ticker === t);
  const faces = `<span class="gi-cb-faces">${INVESTORS.map((i) => face(i, photos, 'gi-cbf')).join('')}</span>`;
  return `<section class="block"><a class="gi-cbox" href="/great-investors/${encodeURIComponent(t)}">
        ${r ? dial(r.overall, 76) : faces}
        <div><em>Great Investors Scorecard</em><strong>${r ? `${esc(name)} scores ${r.overall ?? '–'}/100 (${esc(r.verdict)}) against six great investors’ rules` : `Would Buffett, Munger or Lynch buy ${esc(name)}?`}</strong>
        <span>${r ? r.investors.map((i) => `<i class="gi-mini" style="background:${i.colour}">${esc(i.name.split(' ').pop())} ${i.score ?? '–'}</i>`).join(' ') : 'Scored against six great investors’ rules: P/E, debt, profits, sales growth and more.'}</span></div>
        <b class="gi-home-go">${r ? 'See every check →' : 'See its scores →'}</b>${r ? '' : '<span class="members-badge gi-cb-badge">Regular</span>'}
      </a></section>`;
}

/** Small card for the homepage: what the scorecard is, the six investors' faces, this month's top scorer */
export async function homeCardHtml() {
  const { stockOfTheMonth } = await import('./greatInvestorsService.js');
  const [r, photos] = await Promise.all([stockOfTheMonth().catch(() => null), investorPhotos().catch(() => ({}))]);
  const faces = INVESTORS.map((inv) => {
    return `<span class="gi-hm" title="${esc(inv.name)}">${face(inv, photos, 'gi-hmf')}<small>${esc(inv.name.split(' ').pop())}</small></span>`;
  }).join('');
  return `<a class="gi-home" href="/great-investors">
            <div class="gi-home-text">
              <em>Great Investors Scorecard${r ? ` · ${new Date(r.updatedAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` : ''}</em>
              <strong>Stocks rated the way Buffett, Munger and other great investors pick them</strong>
              <span>Each company is checked against the published rules of six famous investors: price (P/E), debt, profits, sales growth and more. Every rule is scored, then averaged into one score out of 100.</span>
              <span class="gi-home-row">${faces}</span>
            </div>
            ${r ? `<div class="gi-home-top">${dial(r.overall, 84)}<span><small>Top scorer this month</small><b>${esc(r.name)}</b><i>${esc(r.ticker)} · ${esc(r.verdict)}</i></span></div>` : ''}
            <b class="gi-home-go">See all scores →</b>
          </a>`;
}
