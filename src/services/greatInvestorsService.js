/* ════════════════════════════════════════════════════════════════════════
   GREAT INVESTORS SCORECARD — /great-investors
   Each company is checked against simple rules based on the published
   principles of six well-known investors. Each check scores 100 (meets
   the rule), 50 (close) or 0 (doesn't); a missing figure is left out.
   An investor's score is the average of his checks (at least 3 needed);
   the overall score is the average of the investors' scores.

   Figures: SEC filings (sales, profit, earnings per share, cash flow,
   debt, equity, assets) and closing prices / price history. US companies
   only (overseas companies' per-share figures are for local shares).
   The rules are our own simplified reading of each investor's published
   books, letters and interviews; the investors have not reviewed or
   endorsed them. To change a rule, edit INVESTORS below.

   Featured companies: shown to everyone (FEATURED), refreshed monthly by
   the "investors" data job into data/market/great-investors.json.
   Look-ups of any other US-listed company (fetched from the SEC on first
   request, see companyLookup.js): Regular 15 a month, Premium unlimited.
   Free readers see the published scores only.
   ════════════════════════════════════════════════════════════════════════ */

import fs from 'node:fs/promises';
import path from 'node:path';

import { readPrices } from './dataEngine.js';
import { getCompany } from './companyLookup.js';
import { whatIfScenarios } from './stockPages.js';
import { canAccess } from '../config.js';

const marketDir = path.join(process.cwd(), 'data', 'market');
const SNAPSHOT = path.join(marketDir, 'great-investors.json');
const HISTORY_DIR = path.join(marketDir, 'history');

export const FEATURED = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'JPM', 'V', 'MA', 'JNJ', 'KO', 'PEP', 'PG', 'COST', 'WMT', 'MCD', 'HD', 'XOM', 'UNH', 'AVGO'];
// Look-ups of companies outside the published list: Free none, Regular 15 a month, Premium unlimited (null)
export const MONTHLY_LIMIT = { free: 0, regular: 15, premium: null };

/* ── Figures for one company ─────────────────────────────────────────── */
const latest = (s) => s?.at?.(-1)?.value ?? null;
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function cagr(series) {
  const s = (series || []).filter((x) => fin(x.value));
  if (s.length < 3) return null;
  const a = s[0]; const b = s.at(-1);
  const yrs = (b.year || Number(String(b.end).slice(0, 4))) - (a.year || Number(String(a.end).slice(0, 4)));
  if (!(yrs > 0) || a.value <= 0 || b.value <= 0) return null;
  return (Math.pow(b.value / a.value, 1 / yrs) - 1) * 100;
}
async function trend(ticker) {
  try {
    const rows = (JSON.parse(await fs.readFile(path.join(HISTORY_DIR, `${ticker}.json`), 'utf8')).rows || []).filter((r) => fin(r.c));
    if (rows.length < 220) return null;
    const avg = (n, end = rows.length) => rows.slice(end - n, end).reduce((a, r) => a + r.c, 0) / n;
    const year = rows.slice(-252);
    const hi = Math.max(...year.map((r) => (fin(r.h) ? r.h : r.c)));
    const lo = Math.min(...year.map((r) => (fin(r.l) ? r.l : r.c)));
    const last = rows.at(-1).c;
    return { last, ma50: avg(50), ma150: avg(150), ma200: avg(200), ma200monthAgo: avg(200, rows.length - 21), fromHigh: (last / hi - 1) * 100, aboveLow: (last / lo - 1) * 100, asOf: rows.at(-1).d };
  } catch { return null; }
}

export async function figuresFor(c, livePrice) {
  const t = await trend(c.ticker);
  // Latest closing price; if the daily price feed is off, the last close in the saved price history
  const price = livePrice || t?.last || null;
  const rev = latest(c.revenue); const ni = latest(c.netIncome); const ocf = latest(c.operatingCashFlow);
  const capex = latest(c.capex); const op = latest(c.operatingIncome); const gp = latest(c.grossProfit);
  const eq = c.equity; const debt = c.longTermDebt ?? null; const cash = c.cash ?? null; const shares = c.sharesOutstanding;
  const epsSc = whatIfScenarios(c).find((x) => x.label === 'Earnings per share');
  const eps = epsSc?.available ? epsSc.base : latest(c.eps);
  const epsGrowth = epsSc?.available ? epsSc.pastRate * 100 : null;
  const profits = (c.netIncome || []).filter((x) => fin(x.value));
  const epsS = (c.eps || []).filter((x) => fin(x.value));
  const mcap = price && shares ? price * shares : null;
  return {
    price, priceDate: livePrice ? null : t?.asOf || null, mcap,
    pe: price && eps > 0 ? price / eps : null,
    pb: price && shares && eq > 0 ? price / (eq / shares) : null,
    roe: ni !== null && eq > 0 ? (ni / eq) * 100 : null,
    margin: rev && ni !== null ? (ni / rev) * 100 : null,
    grossMargin: rev && gp !== null ? (gp / rev) * 100 : null,
    opMargin: rev && op !== null ? (op / rev) * 100 : null,
    fcf: ocf !== null ? ocf - Math.abs(capex || 0) : null,
    capexShare: ocf > 0 && capex !== null ? (Math.abs(capex) / ocf) * 100 : null,
    debtToProfit: debt === 0 ? 0 : debt !== null && ni > 0 ? debt / ni : null,
    debtToEquity: debt === 0 ? 0 : debt !== null && eq > 0 ? debt / eq : null,
    netCash: cash !== null && debt !== null ? cash - debt : null,
    cashToDebt: debt === 0 ? 99 : cash !== null && debt > 0 ? cash / debt : null,
    profitYears: profits.length ? profits.filter((x) => x.value > 0).length : null,
    yearsOfData: profits.length || null,
    salesGrowth: cagr(c.revenue),
    epsGrowth,
    epsGrowthTotal: epsS.length >= 5 && epsS[0].value > 0 ? (epsS.at(-1).value / epsS[0].value - 1) * 100 : null,
    peg: price && eps > 0 && epsGrowth > 0 ? (price / eps) / epsGrowth : null,
    earningsYield: mcap && op !== null ? (op / (mcap + (debt || 0) - (cash || 0))) * 100 : null,
    returnOnCapital: op !== null && c.totalAssets ? (op / (c.totalAssets - (cash || 0))) * 100 : null,
    divRaises: c.derived?.yearsOfDividendRaises || 0,
    paysDividend: (c.derived?.latestDividendPerShare || 0) > 0,
    trend: t,
  };
}

/* ── The six investors and their checks ──────────────────────────────
   Each check: label, the rule in words, value(f) → number or null,
   score(v) → 100 / 50 / 0, show(v) → text                               */
const p1 = (v) => `${v.toFixed(1)}%`;
const x1 = (v) => v.toFixed(1);
const band = (v, good, ok, higher = true) => (higher ? (v >= good ? 100 : v >= ok ? 50 : 0) : (v <= good ? 100 : v <= ok ? 50 : 0));

export const INVESTORS = [
  {
    id: 'buffett', name: 'Warren Buffett', colour: '#1a6fd1', short: 'Wonderful businesses at a fair price',
    idea: 'Buy a share of a business you understand, with lasting profits, a high return on the owners’ money and little debt, and pay a sensible price for it.',
    source: ['Berkshire Hathaway shareholder letters', 'https://www.berkshirehathaway.com/letters/letters.html'],
    checks: [
      ['Steady profits', 'Made a profit in every recent year', (f) => (f.profitYears !== null ? f.profitYears / f.yearsOfData * 100 : null), (v) => band(v, 100, 80), (v) => `${Math.round(v)}% of years`],
      ['Return on equity', 'At least 15% a year', (f) => f.roe, (v) => band(v, 15, 10), p1],
      ['Little debt', 'Long-term debt under 3 years of profit', (f) => f.debtToProfit, (v) => band(v, 3, 5, false), (v) => (v === 0 ? 'No debt' : `${x1(v)} years`)],
      ['Profit margin', 'At least 15% of sales kept as profit', (f) => f.margin, (v) => band(v, 15, 8), p1],
      ['Real cash', 'Free cash flow above zero', (f) => f.fcf, (v) => (v > 0 ? 100 : 0), (v) => (v > 0 ? 'Positive' : 'Negative')],
      ['Sensible price', 'P/E of 20 or less', (f) => f.pe, (v) => band(v, 20, 30, false), x1],
    ],
  },
  {
    id: 'munger', name: 'Charlie Munger', colour: '#6250d6', short: 'Great businesses, held for a long time',
    idea: 'Pay up for truly great businesses: high returns, strong pricing power, little need for new capital, and growth that lasts. Avoid the mediocre, however cheap.',
    source: ['Poor Charlie’s Almanack (Stripe Press edition)', 'https://press.stripe.com/poor-charlies-almanack'],
    checks: [
      ['High return on equity', 'At least 20% a year', (f) => f.roe, (v) => band(v, 20, 15), p1],
      ['Pricing power', 'Gross margin of 40% or more', (f) => f.grossMargin, (v) => band(v, 40, 25), p1],
      ['Lasting growth', 'Sales growing 7% or more a year', (f) => f.salesGrowth, (v) => band(v, 7, 3), (v) => `${p1(v)} a year`],
      ['Needs little capital', 'Spends under 35% of its operating cash on investment', (f) => f.capexShare, (v) => band(v, 35, 60, false), p1],
      ['Not overpaying', 'P/E of 30 or less', (f) => f.pe, (v) => band(v, 30, 40, false), x1],
    ],
  },
  {
    id: 'graham', name: 'Benjamin Graham', colour: '#0f8a76', short: 'A margin of safety',
    idea: 'The defensive investor buys solid, unfashionable companies only when the price is well covered by earnings and assets: a margin of safety against mistakes.',
    source: ['The Intelligent Investor, chapter 14', 'https://www.harpercollins.com/products/the-intelligent-investor-rev-ed-benjamin-graham'],
    checks: [
      ['Cheap on earnings', 'P/E of 15 or less', (f) => f.pe, (v) => band(v, 15, 20, false), x1],
      ['Cheap on assets', 'P/E × price-to-book of 22.5 or less', (f) => (f.pe && f.pb ? f.pe * f.pb : null), (v) => band(v, 22.5, 40, false), x1],
      ['Strong balance sheet', 'Long-term debt under half of equity', (f) => f.debtToEquity, (v) => band(v, 0.5, 1, false), (v) => `${x1(v)}× equity`],
      ['No losses', 'A profit in every year we have', (f) => (f.profitYears !== null ? f.yearsOfData - f.profitYears : null), (v) => (v === 0 ? 100 : v <= 1 ? 50 : 0), (v) => (v === 0 ? 'No loss years' : `${v} loss year${v > 1 ? 's' : ''}`)],
      ['Dividend record', 'Pays a dividend and has raised it for 10 years', (f) => (f.paysDividend ? f.divRaises : -1), (v) => (v >= 10 ? 100 : v >= 0 ? 50 : 0), (v) => (v < 0 ? 'No dividend' : `${v} years of raises`)],
      ['Earnings growth', 'Earnings per share up a third or more over the years we have', (f) => f.epsGrowthTotal, (v) => band(v, 33, 1), (v) => `${v > 0 ? '+' : ''}${Math.round(v)}%`],
    ],
  },
  {
    id: 'lynch', name: 'Peter Lynch', colour: '#e5566f', short: 'Growth at a reasonable price',
    idea: 'Find companies growing steadily, ideally 10–25% a year, and don’t pay more than the growth is worth: the P/E should not be far above the growth rate.',
    source: ['One Up on Wall Street (Simon & Schuster)', 'https://www.simonandschuster.com/books/One-Up-On-Wall-Street/Peter-Lynch/9780743200400'],
    checks: [
      ['Price for the growth (PEG)', 'P/E ÷ earnings growth of 1 or less', (f) => f.peg, (v) => band(v, 1, 1.5, false), (v) => v.toFixed(2)],
      ['Steady growth', 'Earnings per share growing 10–25% a year', (f) => f.epsGrowth, (v) => (v >= 10 && v <= 25 ? 100 : (v >= 5 && v < 10) || (v > 25 && v <= 40) ? 50 : 0), (v) => `${p1(v)} a year`],
      ['Low debt', 'Long-term debt under 35% of equity', (f) => f.debtToEquity, (v) => band(v, 0.35, 0.8, false), (v) => `${x1(v)}× equity`],
      ['Cash cushion', 'More cash than long-term debt', (f) => f.cashToDebt, (v) => band(v, 1, 0.5), (v) => (v >= 99 ? 'No debt' : `${x1(v)}× debt`)],
      ['Sales growing', 'Sales growing 5% or more a year', (f) => f.salesGrowth, (v) => band(v, 5, 0.01), (v) => `${p1(v)} a year`],
    ],
  },
  {
    id: 'greenblatt', name: 'Joel Greenblatt', colour: '#c9a227', short: 'Good companies at bargain prices',
    idea: 'From The Little Book That Still Beats the Market: rank companies by how much they earn on the money they use (return on capital) and how cheaply you can buy those earnings (earnings yield). Buy the best of both.',
    source: ['The Little Book That Still Beats the Market', 'https://www.magicformulainvesting.com/'],
    checks: [
      ['Earnings yield', 'Operating profit ÷ (market value + debt − cash) of 8% or more', (f) => f.earningsYield, (v) => band(v, 8, 5), p1],
      ['Return on capital', 'Operating profit ÷ money used in the business of 25% or more', (f) => f.returnOnCapital, (v) => band(v, 25, 15), p1],
      ['Operating margin', 'Operating profit of 15% or more of sales', (f) => f.opMargin, (v) => band(v, 15, 8), p1],
    ],
  },
  {
    id: 'minervini', name: 'Mark Minervini', colour: '#eb6834', short: 'Strong companies in strong uptrends',
    idea: 'A trader’s approach: buy leading companies whose earnings and sales are growing fast, only while the share price is in a clear uptrend near its high (his checklist for a stock in a strong uptrend).',
    source: ['Trade Like a Stock Market Wizard (McGraw Hill)', 'https://www.minervini.com/'],
    checks: [
      ['Above long averages', 'Price above its 150- and 200-day averages', (f) => (f.trend ? (f.trend.last > f.trend.ma150 ? 1 : 0) + (f.trend.last > f.trend.ma200 ? 1 : 0) : null), (v) => (v === 2 ? 100 : v === 1 ? 50 : 0), (v) => `${v} of 2`],
      ['Rising trend', 'The 200-day average higher than a month ago', (f) => (f.trend ? (f.trend.ma200 / f.trend.ma200monthAgo - 1) * 100 : null), (v) => band(v, 0.0001, -1), (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}% in a month`],
      ['Near its high', 'Within 25% of its 52-week high', (f) => f.trend?.fromHigh ?? null, (v) => band(v, -25, -35), (v) => `${v.toFixed(0)}% from high`],
      ['Well off its low', 'At least 30% above its 52-week low', (f) => f.trend?.aboveLow ?? null, (v) => band(v, 30, 15), (v) => `+${v.toFixed(0)}% from low`],
      ['Fast earnings growth', 'Earnings per share growing 20% or more a year', (f) => f.epsGrowth, (v) => band(v, 20, 10), (v) => `${p1(v)} a year`],
      ['Fast sales growth', 'Sales growing 15% or more a year', (f) => f.salesGrowth, (v) => band(v, 15, 8), (v) => `${p1(v)} a year`],
    ],
  },
];

export const verdict = (s) => (s === null ? 'Not enough data' : s >= 80 ? 'Strong fit' : s >= 60 ? 'Good fit' : s >= 40 ? 'Mixed' : 'Weak fit');
export const verdictColour = (s) => (s === null ? '#a39c8a' : s >= 80 ? '#0f8a54' : s >= 60 ? '#1baf7a' : s >= 40 ? '#e8a317' : '#d23b3b');

/** Score one company. Returns null if we don't cover it. */
export async function scoreTicker(ticker) {
  const t = String(ticker || '').toUpperCase().trim().replace(/\./gu, '-');
  const [c, { prices }] = await Promise.all([getCompany(t), readPrices()]);
  if (c?.busy) return { busy: true };
  if (!c || c.notFound || !c.revenue?.length) return null;
  // No saved price history yet (a company nobody has looked at): fetch it if the price feed is on
  if (!prices?.[t]?.price) {
    try { await fs.access(path.join(HISTORY_DIR, `${t}.json`)); } catch {
      try { const { getPriceHistory } = await import('./marketstackClient.js'); await getPriceHistory(t); } catch { /* scored without price checks */ }
    }
  }
  if (c.foreignFiler) return { ticker: t, name: c.displayName || c.name || t, foreign: true };
  const f = await figuresFor(c, prices?.[t]?.price || null);
  const price = f.price;
  const priceDate = prices?.[t]?.date ? String(prices[t].date).slice(0, 10) : f.priceDate;
  const investors = INVESTORS.map((inv) => {
    const checks = inv.checks.map(([label, rule, value, score, show]) => {
      const v = value(f);
      const ok = fin(v);
      return { label, rule, value: ok ? show(v) : 'No figure', score: ok ? score(v) : null };
    });
    const rated = checks.filter((k) => k.score !== null);
    const s = rated.length >= 3 ? Math.round(rated.reduce((a, k) => a + k.score, 0) / rated.length) : null;
    return { id: inv.id, name: inv.name, colour: inv.colour, score: s, verdict: verdict(s), checks };
  });
  const scored = investors.filter((i) => i.score !== null);
  const overall = scored.length >= 3 ? Math.round(scored.reduce((a, i) => a + i.score, 0) / scored.length) : null;
  return {
    ticker: t, name: c.displayName || c.name || t, price, priceDate,
    accountsTo: c.latestFiscalYearEnd || null, overall, verdict: verdict(overall), investors,
    best: scored.slice().sort((a, b) => b.score - a.score)[0]?.name || null,
  };
}

/* ── Monthly snapshot of the featured companies ─────────────────────── */
export async function buildSnapshot() {
  const rows = [];
  for (const t of FEATURED) { const r = await scoreTicker(t).catch(() => null); if (r?.investors) rows.push(r); }
  rows.sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));
  const data = { updatedAt: new Date().toISOString(), rows };
  await fs.mkdir(marketDir, { recursive: true });
  await fs.writeFile(SNAPSHOT, JSON.stringify(data));
  return { ok: rows.length > 0, message: `${rows.length} featured companies scored` };
}
export async function readSnapshot() {
  try { return JSON.parse(await fs.readFile(SNAPSHOT, 'utf8')); } catch { return null; }
}
let lastTry = 0;
/** Snapshot, built on first use if the monthly job hasn't run yet */
export async function featured() {
  const s = await readSnapshot();
  if (s?.rows?.length) return s;
  // Build on first use, at most once every 10 minutes (if the filings service is down)
  if (Date.now() - lastTry > 10 * 60 * 1000) { lastTry = Date.now(); await buildSnapshot().catch(() => {}); }
  return (await readSnapshot()) || { updatedAt: null, rows: [] };
}
/** The homepage card: this month's top-scoring featured company */
export async function stockOfTheMonth() {
  const s = await readSnapshot();
  return s?.rows?.find((r) => r.overall !== null) ? { ...s.rows.find((r) => r.overall !== null), updatedAt: s.updatedAt } : null;
}

/* ── Look-ups and the monthly allowance ──────────────────────────────── */
export function planOf(user) {
  if (!user) return null;
  if (user.role === 'admin') return 'admin';
  return canAccess(user.plan || 'free', 'premium') ? 'premium' : canAccess(user.plan || 'free', 'regular') ? 'regular' : 'free';
}
const monthKey = () => new Date().toISOString().slice(0, 7);
/** How many look-ups this member has left this month (read from the stored member).
    limit/left null = unlimited */
export async function allowance(user) {
  const plan = planOf(user);
  if (!plan) return { plan: null, limit: 0, used: 0, left: 0, checked: [] };
  if (plan === 'admin' || MONTHLY_LIMIT[plan] === null) return { plan, limit: null, used: 0, left: null, checked: [] };
  const { readStore } = await import('./storeService.js');
  const u = ((await readStore()).users || []).find((x) => x.id === user.id);
  const rec = u?.investorChecks?.month === monthKey() ? u.investorChecks : { tickers: [] };
  const limit = MONTHLY_LIMIT[plan];
  return { plan, limit, used: rec.tickers.length, left: Math.max(0, limit - rec.tickers.length), checked: rec.tickers };
}

export async function lookUp(user, ticker) {
  const t = String(ticker || '').toUpperCase().replace(/\./gu, '-').replace(/[^A-Z0-9-]/gu, '').slice(0, 10);
  if (!t) throw Object.assign(new Error('Type a company name or ticker.'), { status: 400 });
  const isFeatured = FEATURED.includes(t);
  if (!isFeatured && !user) throw Object.assign(new Error('Scoring companies outside our list is for Regular and Premium members.'), { status: 401, join: true });
  const a = await allowance(user);
  if (!isFeatured && a.plan === 'free') throw Object.assign(new Error('Free members can see all ${FEATURED.length} published scores. To score any other company, Regular members get 15 checks a month and Premium members unlimited.'), { status: 403, upgrade: true });
  const counted = !isFeatured && a.limit !== null && !a.checked.includes(t);
  if (counted && a.left <= 0) throw Object.assign(new Error(`You have used your ${a.limit} checks for this month. They start again on the 1st, or Premium members can score as many as they like.`), { status: 429, upgrade: true });
  const result = await scoreTicker(t);
  if (result?.busy) throw Object.assign(new Error('The official filings service is busy. Please try again in a minute.'), { status: 503 });
  if (!result) throw Object.assign(new Error(`We couldn’t find yearly accounts for ${t} in US SEC filings. The scorecard covers companies listed in the US (about 6,000 with full accounts).`), { status: 404 });
  if (result.foreign) throw Object.assign(new Error(`${result.name} reports in another currency, so these US-based rules can’t be applied fairly.`), { status: 422 });
  if (counted) {
    const { updateStore } = await import('./storeService.js');
    await updateStore((store) => {
      const u = (store.users || []).find((x) => x.id === user.id);
      if (u) {
        if (u.investorChecks?.month !== monthKey()) u.investorChecks = { month: monthKey(), tickers: [] };
        if (!u.investorChecks.tickers.includes(t)) u.investorChecks.tickers.push(t);
      }
      return store;
    });
  }
  return { result, allowance: user ? await allowance(user) : null, counted };
}
