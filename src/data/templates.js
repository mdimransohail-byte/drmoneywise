/* ════════════════════════════════════════════════════════════════════════
   TEMPLATES SHOP — the spreadsheets sold at /templates.
   Each product is one .xlsx file in src/templateFiles/ (not public: it is
   sent only to buyers through their private download link). Buyers also
   get a Google Sheets "Make a copy" link when one is saved in
   Admin → Templates.
   To change a price or wording, edit this list. Prices are in US dollars.
   ════════════════════════════════════════════════════════════════════════ */

export const TEMPLATES = [
  {
    slug: 'simple-budget', images: [['Budget', 'simple-budget-1.webp'], ['History', 'simple-budget-2.webp']], goal: 'I want to stop running out before payday', name: 'The Simple Budget', group: 'Budgeting', price: 7.99, colour: '#1baf7a',
    short: 'Plan every payday in a few minutes and always know what is left to spend, in total and per day.',
    file: 'dmw-simple-budget.xlsx',
    tabs: [['Budget', 'This pay period: money in, your plan by category, spent, left and a status for each'], ['Spending', 'A quick log: date, category, amount, note'], ['History', 'Spending by category for every month of the year']],
    features: ['“Left to spend” and “per day you can spend” until the next payday', 'Every category marked On track, Nearly used or Over', '“Still to plan” so every bit of your pay has a job', 'Share of your pay going to savings', 'Month-by-month history for the whole year'],
    forWho: 'Anyone starting to budget, or who wants a calm, five-minutes-a-week system.',
  },
  {
    slug: 'complete-budget', images: [['Dashboard', 'complete-budget-1.webp'], ['Debts', 'complete-budget-2.webp'], ['Year View', 'complete-budget-3.webp']], goal: 'I want my bills, goals and debts under control', name: 'The Complete Budget', group: 'Budgeting', price: 17.99, colour: '#2a78d6',
    short: 'Income, bills with due dates, a budget for every category, savings goals and a debt payoff plan, all in one file.',
    file: 'dmw-complete-budget.xlsx',
    tabs: [['Dashboard', 'Money in, planned, spent, left, left per week, bills still to pay, goals and debt'], ['Income', 'Any pay frequency, turned into a monthly amount'], ['Bills', 'Due days, monthly, quarterly or yearly; which are due this month and the next due date'], ['Budget', 'Monthly budget per category, spent, left and left per week'], ['Spending', 'Your spending log'], ['Savings Goals', 'Progress and the amount to put aside each month'], ['Debts', 'Smallest-first or highest-interest-first payoff order, months to clear and interest cost'], ['Year View', 'Every category for every month, with a chart']],
    features: ['Weekly, two-weekly, monthly or yearly income all handled', 'Bills due this month highlighted until you mark them paid', 'Savings goals tell you exactly what to put aside each month', 'Debt payoff plan: snowball or avalanche, with months to clear each debt', 'Year view with a chart of your spending'],
    forWho: 'Households and anyone with several bills, goals or debts to keep on top of.',
  },
  {
    slug: 'portfolio-rebalancer', images: [['Dashboard', 'portfolio-rebalancer-2.webp'], ['Targets', 'portfolio-rebalancer-1.webp']], goal: 'I want my investments to stay on plan', name: 'Portfolio Rebalancer', group: 'Investing', price: 14.99, colour: '#6250d6',
    short: 'See everything you own in one place, compare it with your target mix, and get the exact amounts to buy or sell.',
    file: 'dmw-portfolio-rebalancer.xlsx',
    tabs: [['Dashboard', 'Your mix today against your target, in charts'], ['Holdings', 'Every investment, its value and share of your portfolio, with a link to its Dr MoneyWise report card'], ['Targets', 'Target mix, how far off each part is, and the amount to buy or sell'], ['New Money', 'Where to put new money so you rebalance without selling']],
    features: ['Live prices in Google Sheets and Microsoft 365 Excel; type prices in other Excel versions', 'Seven parts: US and international shares, bonds, property, gold, cash and crypto', 'A band you set, so you only act when something is really off target', 'Rebalance with new money first, no selling needed', 'One-click link to each company’s report card on Dr MoneyWise'],
    forWho: 'Investors with more than a few holdings who want a simple, disciplined way to stay on plan.',
  },
  {
    slug: 'dividend-income-tracker', images: [['Dashboard', 'dividend-income-tracker-2.webp'], ['Calendar', 'dividend-income-tracker-1.webp']], goal: 'I want to live off dividends one day', name: 'Dividend Income Tracker', group: 'Investing', price: 24.99, colour: '#c9a227',
    short: 'Know what your dividends really pay: income per holding, a 12-month calendar, a payment log, history and a 30-year snowball.',
    file: 'dmw-dividend-income-tracker.xlsx',
    tabs: [['Dashboard', 'Yearly and monthly income, yield, yield on cost, progress to your goal and a chart'], ['Holdings', 'Income, yield and yield on cost for each holding, with live prices in Google Sheets and Microsoft 365 Excel'], ['Calendar', 'Expected income from each holding in each month, with the lightest month shaded'], ['Dividend Log', 'Every payment, tax withheld and whether you reinvested'], ['History', 'What you received by month and year, with growth on last year'], ['Snowball', '30-year projection with reinvesting, monthly additions, dividend growth and tax']],
    features: ['Yield and yield on cost for every holding', 'Payment calendar shows your thin months so you can fill them', 'Income history and year-on-year growth', 'Snowball projection with tax on dividends allowed for', 'Monthly income goal tracker'],
    forWho: 'Income investors building a stream of dividends for today or for retirement.',
  },
  {
    slug: 'halal-portfolio-zakat', images: [['Zakat', 'halal-portfolio-zakat-1.webp'], ['Giving', 'halal-portfolio-zakat-2.webp']], goal: 'I want to invest halal and work out zakat', name: 'Halal Portfolio and Zakat Tracker', group: 'Halal investing', price: 19.99, colour: '#0f8a76',
    short: 'Each holding’s Shariah status and check date, purification of dividends, a full zakat calculator with the main rulings, and a giving log.',
    file: 'dmw-halal-portfolio-zakat.xlsx',
    tabs: [['Holdings', 'Status under the standard you follow, last checked date, and purification due on this year’s dividends'], ['Purification Log', 'Each dividend, the part to give and whether you have given it'], ['Zakat', 'Savings, gold, jewellery, crypto, shares, pensions, property and business, with your choice of rulings'], ['Zakat History', 'Each year’s zakat due and paid'], ['Giving', 'Every zakat, purification and sadaqah payment, totalled by year']],
    features: ['The four statuses used on Dr MoneyWise: Pass, Fail, Not checked, Business activity excluded', 'Reminds you when a holding hasn’t been checked for 6 months', 'Purification worked out for every dividend', 'Zakat with choices for jewellery, long-term shares and gold or silver nisab', 'Links to each company’s Shariah check on Dr MoneyWise'],
    forWho: 'Muslim investors who want their portfolio, purification and zakat in one place.',
  },
];

/* All five together */
export const BUNDLE = {
  slug: 'all-templates', name: 'All five templates', group: 'Bundle', price: 54.99, colour: '#0a1128',
  short: 'Every template in the shop, now and future updates, for less than the price of three.',
  items: TEMPLATES.map((t) => t.slug),
};

export const ALL_PRODUCTS = [...TEMPLATES, BUNDLE];
export const productBySlug = (slug) => ALL_PRODUCTS.find((p) => p.slug === slug) || null;
export const templateBySlug = (slug) => TEMPLATES.find((t) => t.slug === slug) || null;
/** The template slugs a purchase gives access to */
export const itemsFor = (slug) => (slug === BUNDLE.slug ? BUNDLE.items : templateBySlug(slug) ? [slug] : []);
export const listValue = () => TEMPLATES.reduce((a, t) => a + t.price, 0);
