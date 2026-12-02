/* ════════════════════════════════════════════════════════════════════════
   TEMPLATES SHOP — one-off purchases of the spreadsheet templates.
   1. Buy now → POST /api/templates/checkout → a Stripe Checkout page
      (one-off payment; no account needed; Stripe asks for the email).
   2. Back from Stripe → /templates/thanks?session_id=… asks Stripe if it
      was paid, records the order and shows the download page. Stripe's
      webhook (checkout.session.completed) does the same, in case the
      buyer closes the tab before getting back.
   3. The buyer is emailed a private link: /templates/download/<token>.
      It always serves the latest version of each file (free updates).
   Orders are kept in platform-store.json → templateOrders.
   Google Sheets copy links: Admin → Templates (settings.templateSheets).
   ════════════════════════════════════════════════════════════════════════ */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import { stripeRequest } from './billingService.js';
import { readStore, updateStore } from './storeService.js';
import { productBySlug, itemsFor, templateBySlug } from '../data/templates.js';

const FILES = path.join(process.cwd(), 'src', 'templateFiles');
const esc = (s) => String(s ?? '').replace(/[&<>"]/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function createTemplateCheckout({ slug, origin, user }) {
  const product = productBySlug(slug);
  if (!product) throw new Error('That template was not found.');
  const params = {
    mode: 'payment',
    success_url: `${origin}/templates/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/templates/${slug}?checkout=cancelled`,
    locale: 'en-GB',
    metadata: { kind: 'templates', slug, ...(user?.id && user.role !== 'admin' ? { userId: user.id } : {}) },
    line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: Math.round(product.price * 100), product_data: { name: `Dr MoneyWise: ${product.name}`, description: 'Excel and Google Sheets template, instant download, free updates.' } } }],
    allow_promotion_codes: 'true',
  };
  if (user?.email && user.role !== 'admin') params.customer_email = user.email;
  const session = await stripeRequest('POST', '/checkout/sessions', params);
  console.log(`[templates] Checkout started: ${slug}${user?.email ? ` for ${user.email}` : ''}`);
  return { url: session.url };
}

/** Record a paid order once (from the thanks page or the webhook). Returns the order. */
export async function fulfilTemplateSession(session) {
  if (session?.metadata?.kind !== 'templates') return null;
  if (!(session.status === 'complete' && ['paid', 'no_payment_required'].includes(session.payment_status))) return null;
  let order = null; let isNew = false;
  await updateStore((store) => {
    store.templateOrders = store.templateOrders || [];
    order = store.templateOrders.find((o) => o.sessionId === session.id);
    if (!order) {
      isNew = true;
      order = {
        id: crypto.randomUUID(),
        token: crypto.randomBytes(20).toString('hex'),
        sessionId: session.id,
        slug: session.metadata.slug,
        items: itemsFor(session.metadata.slug),
        email: session.customer_details?.email || session.customer_email || '',
        name: session.customer_details?.name || '',
        userId: session.metadata.userId || '',
        amount: (session.amount_total || 0) / 100,
        currency: session.currency || 'usd',
        createdAt: new Date().toISOString(),
        emailed: false,
      };
      store.templateOrders.push(order);
    }
    return store;
  });
  if (isNew) {
    console.log(`[templates] Paid: ${order.slug} by ${order.email} ($${order.amount})`);
    sendDownloadEmail(order).catch((e) => console.error('[templates] Email failed:', e.message));
  }
  return order;
}

export async function confirmTemplateSession(sessionId) {
  if (!/^cs_[A-Za-z0-9_]+$/u.test(String(sessionId || ''))) throw new Error('That payment link is not valid.');
  const session = await stripeRequest('GET', `/checkout/sessions/${sessionId}`);
  const order = await fulfilTemplateSession(session);
  if (!order) return { pending: true };
  return { order };
}

export async function orderByToken(token) {
  if (!/^[a-f0-9]{40}$/u.test(String(token || ''))) return null;
  const store = await readStore();
  return (store.templateOrders || []).find((o) => o.token === token && !o.refunded) || null;
}

/** The xlsx file for a template in a paid order, or null */
export async function templateFile(token, slug) {
  const order = await orderByToken(token);
  const t = templateBySlug(slug);
  if (!order || !t || !order.items.includes(slug)) return null;
  const data = await fs.readFile(path.join(FILES, t.file));
  await updateStore((store) => { const o = (store.templateOrders || []).find((x) => x.token === token); if (o) { o.downloads = (o.downloads || 0) + 1; o.lastDownloadAt = new Date().toISOString(); } return store; }).catch(() => {});
  return { data, name: t.file };
}

export async function sheetLinks() {
  return (await readStore()).settings?.templateSheets || {};
}

export async function sendDownloadEmail(order) {
  const { sendEmail, siteUrl } = await import('./alertsService.js');
  const site = await siteUrl();
  if (!order.email) return { ok: false, message: 'No email on the order' };
  const link = `${site}/templates/download/${order.token}`;
  const product = productBySlug(order.slug);
  const names = order.items.map((s) => templateBySlug(s)?.name).filter(Boolean);
  const html = `<div style="background:#f1e8d6;padding:20px 0;font-family:Arial,Helvetica,sans-serif;color:#0a1128"><div style="max-width:600px;margin:0 auto;background:#fbf7ef;border-radius:14px;overflow:hidden;border:1px solid #d9ccb2">
  <div style="background:#0a1128;padding:16px 22px"><a href="${esc(site)}" style="color:#c9a227;font:700 22px Georgia,serif;text-decoration:none">Dr MoneyWise</a><div style="color:#c9d0e6;font-size:12px">Become financially healthy, wealthy and wise.</div></div>
  <div style="padding:22px">
    <h1 style="font:700 22px Georgia,serif;margin:0 0 10px">Your ${esc(product?.name || 'templates')} ${names.length > 1 ? 'are' : 'is'} ready</h1>
    <p>Thank you for your order${order.name ? `, ${esc(order.name.split(' ')[0])}` : ''}. Your download page has the Excel file${names.length > 1 ? 's' : ''}, the Google Sheets copy link${names.length > 1 ? 's' : ''} and a Start Here guide inside each file.</p>
    <p style="margin:20px 0"><a href="${esc(link)}" style="background:#c9a227;color:#0a1128;padding:12px 20px;border-radius:999px;font-weight:700;text-decoration:none">Open my download page</a></p>
    ${names.length > 1 ? `<p>Included: ${names.map(esc).join(', ')}.</p>` : ''}
    <p>Keep this email: the link always gives you the latest version of your template${names.length > 1 ? 's' : ''}, free.</p>
    <p>Need help setting up? Just reply to this email or write to hello@drmoneywise.com.</p>
  </div>
  <div style="padding:14px 22px;background:#f3ead6;font-size:12px;color:#4a5170">Dr MoneyWise · Helping you become a financially healthy, wealthy and wise investor. Templates are tools, not financial advice.${process.env.BUSINESS_ADDRESS ? `<br>${esc(process.env.BUSINESS_ADDRESS)}` : ''}</div>
  </div></div>`;
  const r = await sendEmail({ to: order.email, subject: `Your Dr MoneyWise template: ${product?.name || 'download link'}`, html });
  if (r.ok) await updateStore((store) => { const o = (store.templateOrders || []).find((x) => x.id === order.id); if (o) o.emailed = true; return store; });
  else console.log(`[templates] Download email not sent to ${order.email}: ${r.message}`);
  return r;
}

export async function adminTemplates() {
  const store = await readStore();
  const orders = (store.templateOrders || []).slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return { orders: orders.slice(0, 300), sheets: store.settings?.templateSheets || {}, totals: { orders: orders.length, revenue: orders.filter((o) => !o.refunded).reduce((a, o) => a + (o.amount || 0), 0) } };
}

export async function saveSheetLinks(links) {
  const clean = {};
  for (const [k, v] of Object.entries(links || {})) {
    if (!templateBySlug(k)) continue;
    const s = String(v || '').trim();
    if (s && !/^https:\/\/docs\.google\.com\/spreadsheets\//u.test(s)) throw new Error(`The link for ${templateBySlug(k).name} must be a Google Sheets link (https://docs.google.com/spreadsheets/…).`);
    // Turn an ordinary sharing link into a "Make a copy" link
    const t = s.replace(/\/(edit|view)([?#].*)?$/u, '/copy');
    clean[k] = s ? (/\/copy$/u.test(t) ? t : t.replace(/\/?$/u, '/copy')) : '';
  }
  await updateStore((store) => { store.settings = store.settings || {}; store.settings.templateSheets = clean; return store; });
  return clean;
}

export async function resendOrder(id) {
  const store = await readStore();
  const order = (store.templateOrders || []).find((o) => o.id === id);
  if (!order) throw new Error('Order not found.');
  return sendDownloadEmail(order);
}
