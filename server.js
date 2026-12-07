import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';

import {
  APP_NAME,
  INTEREST_OPTIONS,
  PORT,
  REGION_OPTIONS,
  SITE_DOMAIN,
  SUPPORT_EMAIL,
  canAccess,
  getPlanCatalog,
} from './src/config.js';
import {
  getAdminDashboard,
  createCoupon,
  getBusinessSettingsForAdmin,
  listCoupons,
  saveAdminSettings,
  saveBusinessSettingsForAdmin,
  toggleCouponStatus,
  updateMemberPlan,
  validateCoupon,
} from './src/services/adminService.js';
import { attachGammaInfographic, attachPexelsImage, autoGenerateTrendingLearningPoint, deleteArticleById, discoverArticleCandidates, generateLearningPointDraft, getAdminArticles, getArticleBySlug, getHomeExperience, saveAdminArticle } from './src/services/articleService.js';
import { getMediaDir } from './src/services/visualsService.js';
import { ensureAdminUser, getSessionUser, requireAdminUser, signInMember, signOutSession, signUpMember } from './src/services/authService.js';
import { trackEvent } from './src/services/analyticsService.js';
import { getInterestHeadlines, getLiveHeadlines } from './src/services/newsService.js';
import { saveHoldings, saveLearningDone, getAudienceSummary, saveMemberProfile, saveMemberPortfolio, saveMemberPreferences, saveMemberWatchlist, toggleSavedArticle, getMemberProfile, getPortfolioReview, getMembersForAdmin } from './src/services/memberService.js';
import { ensureStore, readStore, updateStore } from './src/services/storeService.js';

/* Keep the website running if one background task fails unexpectedly
   (otherwise Node stops the whole site and visitors see "502"). */
process.on('unhandledRejection', (reason) => { console.error('[server] A background task failed:', reason?.stack || reason); });
process.on('uncaughtException', (error) => { console.error('[server] Unexpected error (site kept running):', error?.stack || error); });
import { getWatchlistSnapshot } from './src/services/watchlistService.js';
import { getPortfolioSnapshot } from './src/services/portfolioService.js';
import { getDataStatus, runJob, startDataEngine } from './src/services/dataEngine.js';
import { renderInfographicPreview } from './src/services/previewService.js';
import { renderDividendTop10, renderEtfTop10, renderTop10Hub } from './src/services/top10Pages.js';
import { renderCryptoTop10, renderToday } from './src/services/marketPages.js';
import { findCompanyPath, renderStockPage, renderStocksIndex, stockDetailsFor } from './src/services/stockPages.js';
import { getHealthReport, sendHealthEmail } from './src/services/healthService.js';
import { renderMembershipPage } from './src/services/membershipPage.js';
import { renderPropertyHub, renderPropertyPlace } from './src/services/propertyPages.js';
import { renderResultsPage, resultCardHtml, resultsStripData } from './src/services/resultsPages.js';
import { examplePortfolioHealth, renderHealthCheckPage } from './src/services/healthCheckPage.js';
import { renderScreenerPage, screenerPreview } from './src/services/screenerPage.js';
import { renderLocalCompanyPage, renderRegionPage, renderWorldHub } from './src/services/worldPages.js';
import { insiderPreview, renderInsidersPage } from './src/services/insiderPage.js';
import { insiderSummary } from './src/services/insiderService.js';
import { MAX_IDEAS, STARTER_IDEAS, cleanIdea, describe as describeIdea, ideasFor, saveIdeas } from './src/services/ideasService.js';
import { renderIdeasPage } from './src/services/ideasPage.js';
import { renderLearningPath } from './src/services/learningPathPage.js';
import { renderReportPage, renderReportsIndex, reportFullHtml } from './src/services/reportPages.js';
import { readReport } from './src/services/reportService.js';
import { ASK_TOPICS, adminAnswer, adminQuestions, askQuestion, draftAnswer, myQuestions } from './src/services/askService.js';
import { renderAskPage } from './src/services/askPage.js';
import { renderShariahHub, renderShariahMarket, renderShariahFunds } from './src/services/shariahPages.js';
import { renderNewsletterPage, renderNewsletterIssue, renderNewsletterMessage } from './src/services/newsletterPage.js';
import * as newsletter from './src/services/newsletterService.js';
import { screenerRows, fundOwners, fundExplorer } from './src/services/screenerService.js';
import { portfolioHealth } from './src/services/healthCheckService.js';
import { impactsFor, latestResults } from './src/services/resultsService.js';
import { EMAIL_KINDS, emailPrefsFor, saveEmailPrefs, sendTestWeekly, unsubscribe } from './src/services/alertsService.js';
import { marketsMembersHtml, renderBondsHub, renderBondsPlace, renderCommoditiesHub, renderCommodity, renderEtf, renderEtfsHub, renderMarketsHub } from './src/services/marketsPages.js';
import { deleteManualRow, getPropertyStatus, saveManualRow } from './src/services/propertyService.js';
import { AD_SLOTS, getAdSettings, publicAdSlots, saveAdSettings } from './src/services/adService.js';
import { renderForumHome, renderForumNew, renderForumRules, renderForumSearch, renderForumSection, renderForumThread } from './src/services/forumPages.js';
import { addReply, addStarterThreads, adminAction, createThread, editPost, getModerationQueue, reportPost } from './src/services/forumService.js';
import { renderCalculator, renderGlossaryIndex, renderGlossaryTerm, renderToolsHub } from './src/services/toolsPages.js';
import {
  confirmCheckoutSession,
  createCheckoutSession,
  createPortalSession,
  refreshMemberSubscription,
  handleWebhook,
} from './src/services/billingService.js';
import {
  buildHeadTags,
  pageShell,
  buildRobotsTxt,
  buildSitemapXml,
  getSiteOrigin,
  isForumEnabled,
  renderArticlePage,
  renderHomePage,
  renderLearnIndex,
  renderInfoPage,
  isInfoPage,
  renderNotFound,
  robotsHeaderFor,
} from './src/services/seoService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

await ensureStore();
await ensureAdminUser();

export const server = http.createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url || '/', `http://${request.headers.host}`);

    // Search-engine header ("noindex" until launch, always on admin/API)
    // is added to every response this request sends.
    const robotsHeaders = robotsHeaderFor(requestUrl.pathname);
    const originalWriteHead = response.writeHead.bind(response);
    response.writeHead = (statusCode, headers = {}) => {
      // Log every page that answers "not found", with the page that linked to it (Admin → Health → Links)
      if (statusCode === 404 && !requestUrl.pathname.startsWith('/api/') && !request.headers['x-link-check']) {
        import('./src/services/linkAuditService.js').then((m) => m.logNotFound(requestUrl.pathname, request.headers.referer || '')).catch(() => {});
      }
      return originalWriteHead(statusCode, { ...headers, ...robotsHeaders });
    };

    // ── Public pages built on the server (readable by Google) ──────────
    // Email apps "one-click unsubscribe" with a POST to the same link
    const oneClick = request.method === 'POST' && ['/email/unsubscribe', '/newsletter/unsubscribe'].includes(requestUrl.pathname);
    if ((request.method === 'GET' || oneClick) && !requestUrl.pathname.startsWith('/api/')) {
      const handled = await handlePublicPage(requestUrl, request, response);
      if (handled) {
        return;
      }
    }
    // ── Stripe webhook: needs the untouched request body ───────────────
    if (requestUrl.pathname === '/api/stripe/webhook' && request.method === 'POST') {
      const rawBody = await readRawBody(request);
      const result = await handleWebhook(rawBody, request.headers['stripe-signature']);
      sendJson(response, result.status, { received: result.ok });
      // Process after replying, so Stripe never waits
      if (result.work) setImmediate(() => result.work().catch((error) => console.error(`[billing] Webhook processing failed: ${error.message}`)));
      return;
    }

    const token = getSessionToken(request);
    const sessionUser = await getSessionUser(token);

    // ── Payments ────────────────────────────────────────────────────────
    if (requestUrl.pathname === '/api/billing/checkout' && request.method === 'POST') {
      if (!sessionUser) {
        return sendJson(response, 401, { error: 'Please create a free account or sign in first.' });
      }
      const body = await parseJsonBody(request);
      return sendJson(response, 200, await createCheckoutSession({
        user: sessionUser,
        planId: String(body.planId || ''),
        cycle: body.billingCycle,
        couponCode: body.couponCode,
        origin: getSiteOrigin(request),
        via: String(body.via || ''),
        promo: String(body.promo || ''),
      }));
    }

    if (requestUrl.pathname === '/api/billing/confirm' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      const result = await confirmCheckoutSession({ user: sessionUser, sessionId: body.sessionId });
      return sendJson(response, 200, { ...result, user: await getSessionUser(token) });
    }

    // ── Templates shop: one-off purchases (no account needed) ─────────────
    if (requestUrl.pathname === '/api/templates/checkout' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      const shop = await import('./src/services/templateShopService.js');
      try {
        return sendJson(response, 200, await shop.createTemplateCheckout({ slug: String(body.slug || ''), origin: getSiteOrigin(request), user: sessionUser }));
      } catch (error) { return sendJson(response, 400, { error: error.message }); }
    }
    if (requestUrl.pathname.startsWith('/api/admin/templates')) {
      await requireAdminUser(token);
      const shop = await import('./src/services/templateShopService.js');
      try {
        if (requestUrl.pathname === '/api/admin/templates' && request.method === 'GET') return sendJson(response, 200, await shop.adminTemplates());
        const body = await parseJsonBody(request);
        if (requestUrl.pathname === '/api/admin/templates/sheets') return sendJson(response, 200, { sheets: await shop.saveSheetLinks(body.sheets) });
        if (requestUrl.pathname === '/api/admin/templates/resend') return sendJson(response, 200, await shop.resendOrder(String(body.id || '')));
        return sendJson(response, 404, { error: 'Not found' });
      } catch (error) { return sendJson(response, 400, { error: error.message }); }
    }

    // Membership page: refresh the plan from Stripe, then return the member
    if (requestUrl.pathname === '/api/billing/status' && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 200, { user: null });
      await refreshMemberSubscription(sessionUser);
      return sendJson(response, 200, { user: await getSessionUser(token) });
    }

    if (requestUrl.pathname === '/api/billing/portal' && request.method === 'POST') {
      return sendJson(response, 200, await createPortalSession({ user: sessionUser, origin: getSiteOrigin(request) }));
    }

    if (requestUrl.pathname === '/api/site/bootstrap' && request.method === 'GET') {
      return sendJson(response, 200, {
        appName: APP_NAME,
        domain: SITE_DOMAIN,
        supportEmail: SUPPORT_EMAIL,
        plans: getPlanCatalog(),
        regions: REGION_OPTIONS,
        interests: INTEREST_OPTIONS,
        sessionUser,
      });
    }

    if (requestUrl.pathname === '/api/site/live-headlines' && request.method === 'GET') {
      return sendJson(response, 200, await getLiveHeadlines());
    }

    if (requestUrl.pathname === '/api/site/interest-headlines' && request.method === 'GET') {
      const interestId = requestUrl.searchParams.get('interest') || 'equities';
      const regions = parseCsv(requestUrl.searchParams.get('regions'));
      return sendJson(response, 200, await getInterestHeadlines(interestId, regions));
    }

    if (requestUrl.pathname === '/api/site/home' && request.method === 'GET') {
      const regionsParam = parseCsv(requestUrl.searchParams.get('regions'));
      const regions = regionsParam.length
        ? regionsParam
        : sessionUser?.regions?.length
          ? sessionUser.regions
          : ['global'];
      const interests = parseCsv(requestUrl.searchParams.get('interests')) || sessionUser?.interests || [];
      const plan = sessionUser?.plan || requestUrl.searchParams.get('plan') || 'free';

      return sendJson(
        response,
        200,
        await getHomeExperience({
          regions,
          interests,
          plan,
        }),
      );
    }

    if (requestUrl.pathname === '/api/site/article' && request.method === 'GET') {
      const slug = requestUrl.searchParams.get('slug') || '';
      const plan = sessionUser?.plan || requestUrl.searchParams.get('plan') || 'free';
      const article = await getArticleBySlug({ slug, plan });
      if (!article) {
        return sendJson(response, 404, { error: 'Article not found.' });
      }

      return sendJson(response, 200, {
        article,
        sessionUser,
      });
    }

    if (requestUrl.pathname === '/api/site/coupons/validate' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      return sendJson(response, 200, await validateCoupon(body.code, body.planId));
    }

    if (requestUrl.pathname === '/api/site/track' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      await trackEvent({
        type: body.type || 'page_view',
        path: body.path || requestUrl.pathname,
        value: Number(body.value || 1),
        articleSlug: body.articleSlug || '',
        userId: sessionUser?.id || null,
      });
      return sendJson(response, 200, { ok: true });
    }

    if (requestUrl.pathname === '/api/auth/signup' && request.method === 'POST') {
      return sendJson(response, 200, await signUpMember(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/auth/login' && request.method === 'POST') {
      return sendJson(response, 200, await signInMember(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/auth/logout' && request.method === 'POST') {
      await signOutSession(token);
      return sendJson(response, 200, { ok: true });
    }

    if (requestUrl.pathname === '/api/auth/me' && request.method === 'GET') {
      let trialDays = 7;
      try { trialDays = Number((await readStore()).settings?.premiumTrialDays ?? 7); } catch { /* default */ }
      return sendJson(response, 200, {
        user: sessionUser,
        trialDays,
      });
    }

    if (requestUrl.pathname === '/api/member/profile' && request.method === 'GET') {
      return sendJson(response, 200, await getMemberProfile(token));
    }

    if (requestUrl.pathname === '/api/member/about-me' && request.method === 'POST') {
      return sendJson(response, 200, { user: await saveMemberProfile(token, await parseJsonBody(request)) });
    }

    // Lesson PDFs (Pro): one lesson, or a whole week's workbook
    if ((requestUrl.pathname === '/api/learn/pdf' || requestUrl.pathname === '/api/learn/pdf-week') && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'Lesson PDFs are for Pro members.' });
      const { getPublishedLearningArticles } = await import('./src/services/seoService.js');
      const { lessonPdf, weekPdf } = await import('./src/services/learnPdfService.js');
      const { COURSE, lessonForArticle, courseArticleMap } = await import('./src/data/learnCourse.js');
      const { levelNames, levelOf } = await import('./src/data/learnLevels.js');
      const names = await levelNames();
      const all = await getPublishedLearningArticles();
      const site = getSiteOrigin(request);
      const forWho = sessionUser.email || sessionUser.name || '';
      let buf; let file;
      if (requestUrl.pathname === '/api/learn/pdf') {
        const a = all.find((x) => x.slug === String(requestUrl.searchParams.get('slug') || ''));
        if (!a) return sendJson(response, 404, { error: 'Lesson not found.' });
        const lesson = lessonForArticle(a);
        const kicker = lesson ? `${names[lesson.level] || 'Lesson'} · Week ${lesson.week} · Lesson ${lesson.n}` : `${names[levelOf(a)] || 'Dr MoneyWise'} lesson`;
        buf = await lessonPdf(a, { kicker, forWho, site });
        file = `drmoneywise-${a.slug}.pdf`;
      } else {
        const level = String(requestUrl.searchParams.get('level') || '');
        const week = (COURSE[level] || []).find((w) => String(w.week) === String(requestUrl.searchParams.get('week') || ''));
        if (!week) return sendJson(response, 404, { error: 'Week not found.' });
        const map = courseArticleMap(all.filter((a) => levelOf(a) === level));
        const lessons = week.lessons.filter((l) => map.has(l.id)).map((l) => ({ lesson: l, article: map.get(l.id) }));
        if (!lessons.length) return sendJson(response, 404, { error: 'No lessons from this week are published yet.' });
        buf = await weekPdf({ levelName: names[level] || level, week, lessons, forWho, site });
        file = `drmoneywise-${level}-week-${week.week}.pdf`;
      }
      response.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${file}"`, 'Content-Length': buf.length, 'Cache-Control': 'private, no-store' });
      response.end(buf);
      return true;
    }

    // Company suggestions while typing (homepage search, portfolio form)
    if (requestUrl.pathname === '/api/site/suggest' && request.method === 'GET') {
      const { searchAllCompanies } = await import('./src/services/companyLookup.js');
      const q = String(requestUrl.searchParams.get('q') || '').slice(0, 40);
      const rows = q.length ? await searchAllCompanies(q, 8).catch(() => []) : [];
      return sendJson(response, 200, { items: rows.slice(0, 8).map((r) => ({ ticker: r.ticker, name: r.name })) });
    }

    // Offer pop-up (homepage): the current offer for this visitor, and view/click counts
    if (requestUrl.pathname === '/api/site/promo' && request.method === 'GET') {
      const { activePromo, countryOf } = await import('./src/services/growthService.js');
      const country = countryOf({ tz: requestUrl.searchParams.get('tz'), header: request.headers['cf-ipcountry'] });
      return sendJson(response, 200, { promo: await activePromo(sessionUser, country) });
    }
    if (requestUrl.pathname === '/api/site/promo/event' && request.method === 'POST') {
      const { promoEvent } = await import('./src/services/growthService.js');
      const body = await parseJsonBody(request);
      await promoEvent(body.id, body.type).catch(() => {});
      return sendJson(response, 200, { ok: true });
    }

    // Admin → Hibernate switch (stops all writing-service spending)
    if (requestUrl.pathname === '/api/admin/hibernate') {
      await requireAdminUser(token);
      const h = await import('./src/services/hibernateService.js');
      if (request.method === 'POST') {
        const body = await parseJsonBody(request);
        return sendJson(response, 200, h.setHibernate(Boolean(body.on)));
      }
      return sendJson(response, 200, h.hibernateStatus());
    }

    // Admin → Offers (pop-up, trial) and Analytics → How members joined
    if (requestUrl.pathname.startsWith('/api/admin/offers') || requestUrl.pathname === '/api/admin/join-stats') {
      await requireAdminUser(token);
      const growth = await import('./src/services/growthService.js');
      try {
        if (requestUrl.pathname === '/api/admin/join-stats') return sendJson(response, 200, await growth.joinStats());
        const sub = requestUrl.pathname.slice('/api/admin/offers'.length);
        if (sub === '' && request.method === 'GET') {
          const store = await readStore();
          return sendJson(response, 200, { ...(await growth.getPromoAdmin()), trialDays: Number(store.settings?.premiumTrialDays ?? 7), welcomeOn: store.settings?.welcomeEmails !== false });
        }
        if (sub === '/upload' && request.method === 'POST') {
          const chunks = []; let size = 0;
          for await (const c of request) { size += c.length; if (size > 4.5 * 1024 * 1024) return sendJson(response, 413, { error: 'The picture must be under 4 MB.' }); chunks.push(c); }
          const type = String(request.headers['content-type'] || '');
          const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : type.includes('jp') ? 'jpg' : '';
          return sendJson(response, 200, { image: await growth.savePromoFile(Buffer.concat(chunks), ext) });
        }
        if (request.method === 'POST') {
          const body = await parseJsonBody(request);
          if (sub === '/save') return sendJson(response, 200, { promo: await growth.savePromo(body) });
          if (sub === '/make-image') return sendJson(response, 200, { image: await growth.makePromoImage(body) });
          if (sub === '/settings') {
            await updateStore((st) => {
              st.settings = st.settings || {};
              if (body.trialDays !== undefined) st.settings.premiumTrialDays = Math.max(0, Math.min(30, Math.round(Number(body.trialDays) || 0)));
              if (body.welcomeOn !== undefined) st.settings.welcomeEmails = Boolean(body.welcomeOn);
              return st;
            });
            return sendJson(response, 200, { ok: true });
          }
        }
        return sendJson(response, 404, { error: 'Not found' });
      } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
    }

    // Monthly research report (Pro)
    const reportApi = requestUrl.pathname.match(/^\/api\/reports\/(\d{4}-\d{2})$/u);
    if (reportApi && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'The monthly report is for Pro members.' });
      const report = await readReport(reportApi[1]);
      if (!report) return sendJson(response, 404, { error: 'No report for that month.' });
      return sendJson(response, 200, { id: report.id, html: reportFullHtml(report) });
    }

    // Learning path (free): ticks saved to the member's account
    if (requestUrl.pathname === '/api/member/learning' && (request.method === 'GET' || request.method === 'POST')) {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      let done = sessionUser.learningDone || [];
      if (request.method === 'POST') {
        const posted = (await parseJsonBody(request)).done;
        done = await saveLearningDone(sessionUser.id, posted).catch((error) => {
          if (sessionUser.role === 'admin') return Array.isArray(posted) ? posted : [];
          throw error;
        });
      }
      return sendJson(response, 200, { done, profile: sessionUser.profile || null });
    }

    // Learn course progress: lessons read and quiz scores
    if (requestUrl.pathname === '/api/member/lessons' && (request.method === 'GET' || request.method === 'POST')) {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in to track your progress.' });
      const { saveLessonRead, lessonProgress } = await import('./src/services/memberService.js');
      let user = sessionUser;
      if (request.method === 'POST') {
        const body = await parseJsonBody(request);
        const read = await saveLessonRead(sessionUser.id, body).catch((error) => {
          if (sessionUser.role === 'admin' && /Member not found/u.test(error.message)) return sessionUser.lessonsRead || [];
          throw error;
        });
        user = { ...sessionUser, lessonsRead: read };
      }
      return sendJson(response, 200, await lessonProgress(user));
    }

    // Ideas that match your rules (Pro)
    if (requestUrl.pathname === '/api/member/ideas' && (request.method === 'GET' || request.method === 'POST')) {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'Idea lists are for Pro members.' });
      let owner = sessionUser;
      if (request.method === 'POST') {
        const posted = (await parseJsonBody(request)).ideas;
        // The admin login is not a stored member: work out the lists without saving
        const saved = await saveIdeas(sessionUser.id, posted).catch((error) => {
          if (sessionUser.role === 'admin') return (Array.isArray(posted) ? posted : []).slice(0, MAX_IDEAS).map((x, i) => ({ ...cleanIdea(x), id: x.id || `admin-${i}-${Date.now()}` }));
          throw error;
        });
        owner = { ...sessionUser, ideas: saved };
      }
      const lists = (await ideasFor(owner)).map(({ allTickers, lastMatches, ...rest }) => rest);
      return sendJson(response, 200, { ideas: lists, max: MAX_IDEAS, starters: STARTER_IDEAS.map((x) => ({ ...x, words: describeIdea(x) })) });
    }

    // Newsletter: public sign-up (double opt-in)
    if (requestUrl.pathname === '/api/site/newsletter' && request.method === 'POST') {
      const ip = String(request.headers['x-forwarded-for'] || request.socket?.remoteAddress || '').split(',')[0].trim();
      const body = await parseJsonBody(request);
      try {
        return sendJson(response, 200, await newsletter.subscribe(body.email, { ip, source: String(body.source || 'site').replace(/[^a-z0-9-]/giu, '').slice(0, 30) }));
      } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
    }
    // Video maker (Admin): Shorts and longer videos
    if (requestUrl.pathname.startsWith('/api/admin/video')) {
      await requireAdminUser(token);
      const video = await import('./src/services/videoService.js');
      const sub = requestUrl.pathname.slice('/api/admin/video'.length);
      try {
        const fileMatch = sub.match(/^\/file\/([a-f0-9]{10})\/([\w.-]+)$/u);
        if (fileMatch && request.method === 'GET') {
          const buf = await video.projectFile(fileMatch[1], fileMatch[2]);
          if (!buf) return sendJson(response, 404, { error: 'File not found' });
          const type = fileMatch[2].endsWith('.mp4') ? 'video/mp4' : fileMatch[2].endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream';
          response.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Content-Disposition': `attachment; filename="drmoneywise-${fileMatch[2]}"` });
          response.end(buf);
          return true;
        }
        if (sub === '' && request.method === 'GET') await video.removeOldWorkFolders().catch(() => 0);
        if (sub === '' && request.method === 'GET') return sendJson(response, 200, { projects: await video.listProjects(), voices: video.VOICES, formats: video.FORMATS, computerVoice: Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY), voiceKeys: { gemini: Boolean(process.env.GEMINI_API_KEY), openai: Boolean(process.env.OPENAI_API_KEY) }, storage: await video.storageReport().catch(() => null) });
        if (sub === '/project' && request.method === 'GET') {
          const p = await video.getProject(String(requestUrl.searchParams.get('id') || ''));
          return sendJson(response, p ? 200 : 404, p || { error: 'Project not found' });
        }
        if (sub === '/audio' && request.method === 'POST') {
          // Raw audio upload: your own voice for one scene, or the whole script
          const chunks = []; let size = 0;
          for await (const c of request) { size += c.length; if (size > 60 * 1024 * 1024) return sendJson(response, 413, { error: 'Recording too large (60 MB limit).' }); chunks.push(c); }
          return sendJson(response, 200, await video.saveRecording(String(requestUrl.searchParams.get('id') || ''), String(requestUrl.searchParams.get('scene') || ''), Buffer.concat(chunks), String(request.headers['content-type'] || '')));
        }
        if (sub === '/voice-preview' && request.method === 'GET') {
          const buf = await video.voicePreview(String(requestUrl.searchParams.get('id') || ''));
          response.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': buf.length });
          response.end(buf);
          return true;
        }
        if (sub === '/voice-sample' && request.method === 'GET') {
          const buf = await video.voiceSample(String(requestUrl.searchParams.get('voice') || ''), String(requestUrl.searchParams.get('accent') || 'us'));
          response.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': buf.length });
          response.end(buf);
          return true;
        }
        if (sub === '/free-space' && request.method === 'POST') return sendJson(response, 200, await video.freeUpSpace());
        if (request.method === 'POST') {
          const body = await parseJsonBody(request);
          if (sub === '/create') { video.cleanOldProjects().catch(() => {}); return sendJson(response, 200, await video.createProject({ url: body.url, format: body.format, origin: getSiteOrigin(request) })); }
          if (sub === '/save') return sendJson(response, 200, await video.updateProject(body.id, body));
          if (sub === '/delete') return sendJson(response, 200, await video.deleteProject(String(body.id || '')));
          if (sub === '/cancel') return sendJson(response, 200, await video.cancelRender(String(body.id || '')));
          if (sub === '/render') { if (body.save) await video.updateProject(body.id, body.save); return sendJson(response, 200, await video.startRender(body.id)); }
        }
        return sendJson(response, 404, { error: 'Not found' });
      } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
    }
    // Social studio: branded pictures for social media (Admin)
    if (requestUrl.pathname.startsWith('/api/admin/social')) {
      await requireAdminUser(token);
      const social = await import('./src/services/socialCardService.js');
      const sub = requestUrl.pathname.slice('/api/admin/social'.length);
      try {
        const fileMatch = sub.match(/^\/file\/([\w-]+\.jpg)$/u);
        if (fileMatch && request.method === 'GET') {
          const buf = await social.socialFile(fileMatch[1]);
          if (!buf) return sendJson(response, 404, { error: 'Picture not found' });
          response.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Disposition': `attachment; filename="drmoneywise-${fileMatch[1]}"`, 'Cache-Control': 'private, max-age=86400' });
          response.end(buf);
          return true;
        }
        if (sub === '/recent' && request.method === 'GET') return sendJson(response, 200, { files: await social.recentCards(), sizes: social.SIZES });
        if (sub === '/gamma' && request.method === 'GET') return sendJson(response, 200, social.gammaJob(String(requestUrl.searchParams.get('job') || '')));
        if (sub === '/gamma-themes' && request.method === 'GET') {
          const { listGammaThemes } = await import('./src/services/visualsService.js');
          const { readStore } = await import('./src/services/storeService.js');
          const { themePreviews } = await import('./src/services/visualsService.js');
          return sendJson(response, 200, { themes: await listGammaThemes(), chosen: (await readStore()).settings?.gammaThemeId || '', previews: await themePreviews() });
        }
        if (request.method === 'POST') {
          const body = await parseJsonBody(request);
          const origin = getSiteOrigin(request);
          if (sub === '/cards') return sendJson(response, 200, await social.makeCards({ ...body, origin }));
          if (sub === '/gamma') return sendJson(response, 200, social.startGamma({ ...body, origin }));
          if (sub === '/theme-preview') return sendJson(response, 200, social.startThemePreview(String(body.themeId || '')));
          if (sub === '/gamma-theme') {
            const { updateStore } = await import('./src/services/storeService.js');
            await updateStore((st) => { st.settings = { ...(st.settings || {}), gammaThemeId: String(body.themeId || '').slice(0, 80) }; return st; });
            return sendJson(response, 200, { ok: true });
          }
        }
        return sendJson(response, 404, { error: 'Not found' });
      } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
    }
    // Newsletter: Admin
    if (requestUrl.pathname.startsWith('/api/admin/newsletter')) {
      const admin = await requireAdminUser(token);
      const sub = requestUrl.pathname.slice('/api/admin/newsletter'.length);
      try {
        if (sub === '' && request.method === 'GET') return sendJson(response, 200, { stats: await newsletter.newsletterStats(), issues: await newsletter.listIssues(), audiences: newsletter.AUDIENCES });
        if (sub === '/subscribers.csv' && request.method === 'GET') {
          response.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="newsletter-subscribers.csv"' });
          response.end(await newsletter.subscribersCsv());
          return true;
        }
        if (request.method === 'POST') {
          const body = await parseJsonBody(request);
          if (sub === '/draft-from-site') return sendJson(response, 200, { draft: await newsletter.draftFromSite() });
          if (sub === '/save') return sendJson(response, 200, { issue: await newsletter.saveIssue(body.id, body) });
          if (sub === '/delete') { await newsletter.deleteIssue(body.id); return sendJson(response, 200, { ok: true }); }
          if (sub === '/test') return sendJson(response, 200, await newsletter.sendTest(body.id, body.to || admin.email, { premiumAs: body.premium ? admin : null }));
          if (sub === '/send') return sendJson(response, 200, await newsletter.startSend(body.id));
          if (sub === '/continue') return sendJson(response, 200, await newsletter.continueSending());
          if (sub === '/stop') { await newsletter.cancelSend(body.id); return sendJson(response, 200, { ok: true }); }
          if (sub === '/send-once') return sendJson(response, 200, await newsletter.sendOnce(body.id, body.emails, body.plan));
          if (sub === '/add-people') return sendJson(response, 200, await newsletter.addSubscribers(body.emails, body.mode === 'gift' ? 'gift' : 'invite', body.plan));
          if (sub === '/limit') return sendJson(response, 200, { dailyLimit: await newsletter.saveDailyLimit(body.limit) });
          if (sub === '/auto') return sendJson(response, 200, { on: await newsletter.saveAutoNewsletter(body.on) });
          if (sub === '/auto-now') return sendJson(response, 200, await newsletter.autoWeeklyNewsletter({ force: true }));
          if (sub === '/preview') return sendJson(response, 200, { html: newsletter.newsletterHtml({ ...body, dateLabel: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }, { site: getSiteOrigin(request), extra: body.premiumSection !== false ? '<div style="background:#0a1128;color:#c9a227;border-radius:10px;padding:12px 16px;margin:6px 0 14px;font:700 15px Georgia,serif">★ Pro members also get their own section here: their portfolio’s week, their companies’ news, results expected in the coming week and Pro extras. Use “Send me a test (Pro version)” to see it.</div>' : '', name: 'Sam', webUrl: '#', unsubscribeUrl: '#' }) });
        }
        return sendJson(response, 404, { error: 'Not found' });
      } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
    }

    // Shariah: each company's ratios and purification share (Pro)
    if (requestUrl.pathname === '/api/shariah' && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'Shariah ratios are for Pro members.' });
      const { shariahTable } = await import('./src/services/shariahService.js');
      const market = String(requestUrl.searchParams.get('market') || '');
      const { rows } = await shariahTable();
      return sendJson(response, 200, { rows: rows.filter((r) => !market || r.market === market).map((r) => ({ ticker: r.ticker, ratios: r.ratios, purify: r.purify, results: r.results })) });
    }

    // Homepage: business news by region (free)
    if (requestUrl.pathname === '/api/site/region-news' && request.method === 'GET') {
      const { homeRegionNews, HOME_NEWS_REGIONS } = await import('./src/services/newsLinksService.js');
      const data = await homeRegionNews(String(requestUrl.searchParams.get('region') || 'us'));
      return sendJson(response, data ? 200 : 404, data ? { ...data, regions: HOME_NEWS_REGIONS } : { error: 'Unknown region' });
    }

    // Company bosses' trades (Pro)
    if (requestUrl.pathname === '/api/site/insiders-preview' && request.method === 'GET') {
      return sendJson(response, 200, await insiderPreview());
    }
    if (requestUrl.pathname === '/api/insiders' && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'Company bosses’ trades are for Pro members.' });
      const days = [30, 90, 180].includes(Number(requestUrl.searchParams.get('days'))) ? Number(requestUrl.searchParams.get('days')) : 90;
      const ticker = String(requestUrl.searchParams.get('ticker') || '').toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 10) || null;
      const mine = [...new Set([...(sessionUser.watchlist || []), ...(sessionUser.portfolio || []).map((h) => h.ticker)].map((t) => String(t || '').toUpperCase()))];
      try {
        return sendJson(response, 200, { ...(await insiderSummary({ days, ticker })), mine });
      } catch (error) {
        console.error('[insiders] page data failed:', error);
        return sendJson(response, 500, { error: `server problem: ${error.message}` });
      }
    }

    // Stock screener (Plus) + big-fund data and Fund explorer (Pro)
    if (requestUrl.pathname === '/api/site/screener-preview' && request.method === 'GET') {
      return sendJson(response, 200, await screenerPreview());
    }
    if (requestUrl.pathname.startsWith('/api/screener') && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      const isAdmin = sessionUser.role === 'admin';
      const plan = sessionUser.plan || 'free';
      const premium = isAdmin || canAccess(plan, 'premium');
      if (!isAdmin && !canAccess(plan, 'regular')) return sendJson(response, 403, { error: 'The screener is for Plus and Pro members.' });
      if (requestUrl.pathname === '/api/screener') return sendJson(response, 200, { premium, ...(await screenerRows({ premium })) });
      if (!premium) return sendJson(response, 403, { error: 'This is for Pro members.' });
      if (requestUrl.pathname === '/api/screener/owners') {
        const ticker = String(requestUrl.searchParams.get('ticker') || '').toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 10);
        return sendJson(response, 200, await fundOwners(ticker));
      }
      if (requestUrl.pathname === '/api/screener/funds') return sendJson(response, 200, await fundExplorer());
    }

    // Portfolio health check (Pro)
    if (requestUrl.pathname === '/api/site/portfolio-health-example' && request.method === 'GET') {
      return sendJson(response, 200, await examplePortfolioHealth());
    }

    if ((requestUrl.pathname === '/api/member/portfolio-health' && request.method === 'GET') || (requestUrl.pathname === '/api/member/holdings' && request.method === 'POST')) {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'The portfolio health check is for Pro members.' });
      let holdings = sessionUser.portfolio || [];
      if (request.method === 'POST') {
        const posted = (await parseJsonBody(request)).holdings;
        // The admin login is not a stored member: check without saving
        holdings = await saveHoldings(sessionUser.id, posted).catch((error) => {
          if (sessionUser.role === 'admin') return (Array.isArray(posted) ? posted : []).slice(0, 30);
          throw error;
        });
      }
      return sendJson(response, 200, { holdings, health: await portfolioHealth(holdings) });
    }

    // Member email choices (Membership → Your plan)
    if (requestUrl.pathname === '/api/member/email-prefs' && request.method === 'POST') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      await saveEmailPrefs(sessionUser.id, await parseJsonBody(request));
      const fresh = await getSessionUser(token);
      return sendJson(response, 200, { user: fresh, emails: emailPrefsFor(fresh) });
    }

    if (requestUrl.pathname === '/api/member/email-prefs' && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      return sendJson(response, 200, { emails: emailPrefsFor(sessionUser), kinds: EMAIL_KINDS });
    }

    if (requestUrl.pathname === '/api/admin/alerts/test-weekly' && request.method === 'POST') {
      const admin = await requireAdminUser(token);
      return sendJson(response, 200, await sendTestWeekly(admin));
    }

    // Great Investors Scorecard look-ups (featured companies free; others use the monthly allowance)
    if (requestUrl.pathname === '/api/great-investors/check' && request.method === 'GET') {
      const gi = await import('./src/services/greatInvestorsService.js');
      const ticker = requestUrl.searchParams.get('ticker');
      if (!ticker) return sendJson(response, 200, { allowance: sessionUser ? await gi.allowance(sessionUser) : null });
      try {
        const { result, allowance } = await gi.lookUp(sessionUser, ticker);
        const { scorecardHtml } = await import('./src/services/greatInvestorsPages.js');
        const { investorPhotos } = await import('./src/services/investorPhotos.js');
        return sendJson(response, 200, { html: scorecardHtml(result, await investorPhotos()), allowance });
      } catch (error) {
        return sendJson(response, error.status || 500, { error: error.status ? error.message : 'Something went wrong. Please try again.', join: Boolean(error.join), upgrade: Boolean(error.upgrade), allowance: sessionUser ? await gi.allowance(sessionUser).catch(() => null) : null });
      }
    }

    // Company results: scrolling strip + homepage cards (free)
    if (requestUrl.pathname === '/api/site/results-strip' && request.method === 'GET') {
      if (requestUrl.searchParams.get('cards')) {
        const { homeResultCards } = await import('./src/services/resultsPages.js');
        return sendJson(response, 200, { cards: await homeResultCards() });
      }
      return sendJson(response, 200, await resultsStripData());
    }

    // "What it means" for results — Pro only
    if (requestUrl.pathname === '/api/results/impact' && request.method === 'GET') {
      const user = sessionUser;
      if (!user) return sendJson(response, 401, { error: 'Sign in first.' });
      if (user.role !== 'admin' && !canAccess(user.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'This is for Pro members.' });
      const ids = String(requestUrl.searchParams.get('ids') || '').split(',').map((x) => x.replace(/[^0-9]/gu, '')).filter(Boolean).slice(0, 80);
      return sendJson(response, 200, { impacts: impactsFor(ids) });
    }

    // Ad and partner spaces that are switched on (for the static pages)
    if (requestUrl.pathname === '/api/site/ads' && request.method === 'GET') {
      return sendJson(response, 200, publicAdSlots());
    }

    // Ask Dr MoneyWise: members' questions (Plus and Pro) and the team's answers
    if (requestUrl.pathname === '/api/member/ask' && (request.method === 'GET' || request.method === 'POST')) {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (request.method === 'POST') {
        if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'regular')) return sendJson(response, 403, { error: 'Ask Dr MoneyWise is for Plus and Pro members.' });
        try { await askQuestion(sessionUser, await parseJsonBody(request)); } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
      }
      return sendJson(response, 200, { ...(await myQuestions(sessionUser)), topics: ASK_TOPICS, canAsk: sessionUser.role === 'admin' || canAccess(sessionUser.plan || 'free', 'regular') });
    }
    if (requestUrl.pathname === '/api/admin/ask' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await adminQuestions());
    }
    if ((requestUrl.pathname === '/api/admin/ask/draft' || requestUrl.pathname === '/api/admin/ask/answer') && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      try {
        return sendJson(response, 200, requestUrl.pathname.endsWith('/draft') ? await draftAnswer(body.id) : await adminAnswer(body.id, body));
      } catch (error) { return sendJson(response, error.status || 500, { error: error.message }); }
    }

    if (requestUrl.pathname === '/api/admin/ads' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, { slots: AD_SLOTS, settings: getAdSettings() });
    }

    if (requestUrl.pathname === '/api/admin/ads' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, { slots: AD_SLOTS, settings: await saveAdSettings(await parseJsonBody(request)) });
    }

    // Admin → Property: status of every place + Dubai figures typed by hand
    if (requestUrl.pathname === '/api/admin/property' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await getPropertyStatus());
    }

    if (requestUrl.pathname === '/api/admin/property/manual' && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      if (body.delete) await deleteManualRow(body.place, body.period);
      else await saveManualRow(body.place, body.row);
      return sendJson(response, 200, await getPropertyStatus());
    }

    if (requestUrl.pathname === '/api/admin/audience' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await getAudienceSummary());
    }

    if (requestUrl.pathname === '/api/member/preferences' && request.method === 'POST') {
      return sendJson(response, 200, await saveMemberPreferences(token, await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/member/watchlist' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      return sendJson(response, 200, {
        watchlist: await saveMemberWatchlist(token, body.tickers),
      });
    }

    if (requestUrl.pathname === '/api/member/watchlist/quotes' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      return sendJson(response, 200, await getWatchlistSnapshot({ tickers: body.tickers || [] }));
    }

    if (requestUrl.pathname === '/api/member/portfolio' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      return sendJson(response, 200, {
        portfolio: await saveMemberPortfolio(token, body.holdings),
      });
    }

    if (requestUrl.pathname === '/api/member/portfolio/quotes' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      return sendJson(response, 200, await getPortfolioSnapshot({ holdings: body.holdings || [] }));
    }

    // Portfolio edge (Pro): health scores, sector mix, yield, Shariah
    if (requestUrl.pathname === '/api/member/portfolio-edge' && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      if (sessionUser.role !== 'admin' && !canAccess(sessionUser.plan || 'free', 'premium')) return sendJson(response, 403, { error: 'Pro only.' });
      const { portfolioEdge } = await import('./src/services/portfolioEdgeService.js');
      return sendJson(response, 200, await portfolioEdge(sessionUser));
    }

    // My watchlist / My portfolio pages: facts cut to the member's plan
    if ((requestUrl.pathname === '/api/member/my-watchlist' || requestUrl.pathname === '/api/member/my-portfolio') && request.method === 'GET') {
      if (!sessionUser) return sendJson(response, 401, { error: 'Sign in first.' });
      const lists = await import('./src/services/myListsService.js');
      return sendJson(response, 200, requestUrl.pathname.endsWith('watchlist') ? await lists.myWatchlist(sessionUser) : await lists.myPortfolio(sessionUser));
    }

    if (requestUrl.pathname === '/api/member/portfolio-review' && request.method === 'GET') {
      return sendJson(response, 200, await getPortfolioReview(token));
    }

    if (requestUrl.pathname === '/api/member/saved-articles' && request.method === 'POST') {
      const body = await parseJsonBody(request);
      return sendJson(response, 200, {
        savedArticleSlugs: await toggleSavedArticle(token, body.slug),
      });
    }

    if (requestUrl.pathname === '/api/admin/dashboard' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await getAdminDashboard());
    }

    if (requestUrl.pathname === '/api/admin/articles' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, {
        articles: await getAdminArticles(),
      });
    }

    if (requestUrl.pathname === '/api/admin/articles' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, await saveAdminArticle(await parseJsonBody(request)));
    }

    // Guest article from an invited expert (simplified or as written)
    if (requestUrl.pathname === '/api/admin/guest-article' && request.method === 'POST') {
      await requireAdminUser(token);
      const { saveGuestArticle } = await import('./src/services/articleService.js');
      try { return sendJson(response, 200, { ok: true, article: await saveGuestArticle(await parseJsonBody(request)) }); } catch (e) { return sendJson(response, 400, { error: e.message }); }
    }

    if (requestUrl.pathname === '/api/admin/articles' && request.method === 'DELETE') {
      await requireAdminUser(token);
      const id = requestUrl.searchParams.get('id') || '';
      await deleteArticleById(id);
      return sendJson(response, 200, { ok: true });
    }

    if (requestUrl.pathname === '/api/admin/learning/generate' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, await generateLearningPointDraft(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/admin/learning/generate-trending' && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      const article = await autoGenerateTrendingLearningPoint({
        accessTier: body.accessTier || 'free',
        region: body.region || 'global',
      });
      if (!article) {
        return sendJson(response, 200, { ok: false, message: 'No trending topic available right now — try again in a bit.' });
      }
      return sendJson(response, 200, { ok: true, article });
    }

    if (requestUrl.pathname === '/api/admin/articles/discover' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, await discoverArticleCandidates(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/admin/users' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, {
        users: await getMembersForAdmin(),
      });
    }

    if (requestUrl.pathname === '/api/admin/users/plan' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, {
        user: await updateMemberPlan(await parseJsonBody(request)),
      });
    }

    if (requestUrl.pathname === '/api/admin/coupons' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, {
        coupons: await listCoupons(),
      });
    }

    if (requestUrl.pathname === '/api/admin/coupons' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, await createCoupon(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/admin/coupons/toggle' && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      return sendJson(response, 200, await toggleCouponStatus(body.id));
    }

    if (requestUrl.pathname === '/api/admin/learn-levels') {
      await requireAdminUser(token);
      const { levelNames } = await import('./src/data/learnLevels.js');
      if (request.method === 'POST') {
        const body = await parseJsonBody(request);
        const clean = (v) => String(v || '').replace(/[<>]/gu, '').trim().slice(0, 30);
        const { updateStore } = await import('./src/services/storeService.js');
        await updateStore((st) => { st.settings = { ...(st.settings || {}), learnLevelNames: { beginner: clean(body.beginner), intermediate: clean(body.intermediate), technical: clean(body.technical), lords: clean(body.lords) }, learnLevelNamesV: 2 }; return st; });
      }
      return sendJson(response, 200, { names: await levelNames() });
    }

    if (requestUrl.pathname === '/api/admin/settings' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, await saveAdminSettings(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/admin/business-settings' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await getBusinessSettingsForAdmin());
    }

    if (requestUrl.pathname === '/api/admin/business-settings' && request.method === 'POST') {
      await requireAdminUser(token);
      return sendJson(response, 200, await saveBusinessSettingsForAdmin(await parseJsonBody(request)));
    }

    if (requestUrl.pathname === '/api/admin/articles/visual/pexels' && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      const article = await attachPexelsImage(body.articleId, body.query);
      return sendJson(response, 200, { article });
    }

    if (requestUrl.pathname === '/api/admin/articles/visual/gamma' && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      const article = await attachGammaInfographic(body.articleId);
      return sendJson(response, 200, { article });
    }

    // ── Full backup download (admin only) ─────────────────────────────────
    // Bundles everything on the Railway volume (data/) into one JSON file:
    // site data, business settings and saved API keys.
    if (requestUrl.pathname === '/api/admin/backup' && request.method === 'GET') {
      await requireAdminUser(token);
      const dataDir = path.join(process.cwd(), 'data');
      const readOrNull = async (fileName) => {
        try {
          return await readFile(path.join(dataDir, fileName), 'utf8');
        } catch {
          return null;
        }
      };
      const storeRaw = await readOrNull('platform-store.json');
      const settingsRaw = await readOrNull('business-settings.json');
      const envRaw = await readOrNull('.env');
      let platformStore = null;
      let businessSettings = null;
      try { platformStore = storeRaw ? JSON.parse(storeRaw) : null; } catch { platformStore = storeRaw; }
      try { businessSettings = settingsRaw ? JSON.parse(settingsRaw) : null; } catch { businessSettings = settingsRaw; }
      console.log('[backup] Admin downloaded a full backup of data/');
      return sendJson(response, 200, {
        createdAt: new Date().toISOString(),
        site: APP_NAME,
        files: {
          'platform-store.json': platformStore,
          'business-settings.json': businessSettings,
          '.env': envRaw,
        },
      });
    }

    // ── Data engine (Admin → APIs & More → Data engine) ────────────────
    if (requestUrl.pathname === '/api/admin/data-status' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await getDataStatus());
    }

    if (requestUrl.pathname === '/api/admin/data-run' && request.method === 'POST') {
      await requireAdminUser(token);
      const body = await parseJsonBody(request);
      // Runs in the background — the company job takes a couple of minutes.
      runJob(String(body.job || ''), { manual: true }).catch((error) => console.error('[data] Run now failed:', error.message));
      return sendJson(response, 200, { started: true });
    }

    // ── Forum actions (public/forum.js) ─────────────────────────────────
    if (requestUrl.pathname.startsWith('/api/forum/') && !isForumEnabled()) {
      return sendJson(response, 404, { error: 'The forum is not open yet.' });
    }

    if (requestUrl.pathname.startsWith('/api/forum/') && request.method === 'POST') {
      const body = await parseJsonBody(request);
      let result = null;
      let m;
      if (requestUrl.pathname === '/api/forum/threads') result = await createThread(sessionUser, body);
      else if ((m = requestUrl.pathname.match(/^\/api\/forum\/threads\/([a-z0-9-]+)\/replies$/u))) result = await addReply(sessionUser, m[1], body);
      else if ((m = requestUrl.pathname.match(/^\/api\/forum\/posts\/([a-z0-9-]+)\/edit$/u))) result = await editPost(sessionUser, m[1], body);
      else if ((m = requestUrl.pathname.match(/^\/api\/forum\/posts\/([a-z0-9-]+)\/report$/u))) result = await reportPost(sessionUser, m[1], body.reason);
      if (result) return sendJson(response, result.error ? result.status || 400 : 200, result);
    }

    if (requestUrl.pathname === '/api/admin/forum/action' && request.method === 'POST') {
      const result = await adminAction(sessionUser, await parseJsonBody(request));
      return sendJson(response, result.error ? result.status || 400 : 200, result);
    }

    if (requestUrl.pathname === '/api/admin/forum/queue' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, await getModerationQueue());
    }

    if (requestUrl.pathname === '/api/admin/forum/starters' && request.method === 'POST') {
      const result = await addStarterThreads(sessionUser);
      return sendJson(response, result.error ? result.status || 400 : 200, result);
    }

    // ── Members-only company numbers (company pages → public/members.js) ─
    // Members-only "Deeper look" on commodity, bond and ETF pages
    if (requestUrl.pathname === '/api/markets/details' && request.method === 'GET') {
      const user = sessionUser;
      if (!user) return sendJson(response, 401, { error: 'Sign in to see the deeper look.' });
      if (user.role !== 'admin' && !canAccess(user.plan || 'free', 'regular')) {
        return sendJson(response, 403, { error: 'The deeper look is for members.', plan: user.plan || 'free' });
      }
      const kind = String(requestUrl.searchParams.get('kind') || '');
      const id = String(requestUrl.searchParams.get('id') || '').slice(0, 40);
      const html = await marketsMembersHtml(kind, id, requestUrl.searchParams.get('other') || '');
      if (!html) return sendJson(response, 404, { error: 'Not found.' });
      return sendJson(response, 200, { html });
    }

    // Chart check (technical analysis): headline signals for everyone, all for members
    if (requestUrl.pathname === '/api/technical' && request.method === 'GET') {
      const { getPriceHistory } = await import('./src/services/marketstackClient.js');
      const { analyse, chartSvg } = await import('./src/services/technicalService.js');
      const hist = await getPriceHistory(requestUrl.searchParams.get('t'));
      if (!hist.ok) return sendJson(response, 200, { ok: false, reason: hist.reason });
      const a = analyse(hist.rows);
      const full = Boolean(sessionUser && (sessionUser.role === 'admin' || canAccess(sessionUser.plan || 'free', 'regular')));
      return sendJson(response, 200, { ok: true, full, ticker: hist.ticker, date: a.date, price: a.price, picture: full ? a.picture : null, good: a.good, weak: a.weak, levels: full ? a.levels : null, signals: full ? a.signals : a.signals.filter((x) => x.free), hidden: full ? 0 : a.signals.filter((x) => !x.free).length, chart: full ? chartSvg(a) : '' });
    }

    // Property: city scorecard (Pro)
    if (requestUrl.pathname === '/api/property/cities-premium' && request.method === 'GET') {
      const user = sessionUser;
      if (!user || (user.role !== 'admin' && !canAccess(user.plan || 'free', 'premium'))) return sendJson(response, 403, { error: 'Pro only.' });
      const { premiumCities } = await import('./src/services/propertyCityPages.js');
      return sendJson(response, 200, { cities: await premiumCities() });
    }

    // Financial Health Check: industry ranking (Pro)
    if (requestUrl.pathname === '/api/health/rank' && request.method === 'GET') {
      const user = sessionUser;
      if (!user || (user.role !== 'admin' && !canAccess(user.plan || 'free', 'premium'))) return sendJson(response, 403, { error: 'Pro only.' });
      const { industryRank } = await import('./src/services/financialHealthService.js');
      const { readCompanies } = await import('./src/services/dataEngine.js');
      const ticker = String(requestUrl.searchParams.get('ticker') || '').toUpperCase().slice(0, 10);
      const rank = industryRank(ticker, (await readCompanies()).companies);
      return sendJson(response, 200, { rank });
    }

    if (requestUrl.pathname === '/api/stock/details' && request.method === 'GET') {
      const user = sessionUser;
      if (!user) return sendJson(response, 401, { error: 'Sign in to see full results.' });
      if (user.role !== 'admin' && !canAccess(user.plan || 'free', 'regular')) {
        return sendJson(response, 403, { error: 'Full results are for members.', plan: user.plan || 'free' });
      }
      const details = await stockDetailsFor(requestUrl.searchParams.get('ticker'));
      if (!details) return sendJson(response, 404, { error: 'Company not found.' });
      return sendJson(response, 200, details);
    }

    // ── Site health (Admin → Health) ───────────────────────────────────
    if (requestUrl.pathname === '/api/admin/health' && request.method === 'GET') {
      await requireAdminUser(token);
      return sendJson(response, 200, {
        ...(await getHealthReport()),
        email: { configured: Boolean(process.env.RESEND_API_KEY && process.env.HEALTH_EMAIL_TO), to: process.env.HEALTH_EMAIL_TO || '' },
        memberEmail: (() => {
          const from = process.env.ALERTS_EMAIL_FROM || '';
          const ready = Boolean(process.env.RESEND_API_KEY && from && !/resend\.dev/iu.test(from));
          return { ready, from, address: process.env.BUSINESS_ADDRESS || '', note: !process.env.RESEND_API_KEY ? 'add a Resend key first' : !from ? 'add a sending address on your own (verified) domain' : /resend\.dev/iu.test(from) ? 'resend.dev addresses only reach your own inbox' : `sending from ${from}` };
        })(),
      });
    }

    if (requestUrl.pathname === '/api/admin/health/email' && request.method === 'POST') {
      await requireAdminUser(token);
      const result = await sendHealthEmail();
      return sendJson(response, result.ok ? 200 : 400, result.ok ? result : { error: result.message });
    }

    if (requestUrl.pathname.startsWith('/api/')) {
      return sendJson(response, 404, {
        error: 'API route not found. Restart the website after uploading the latest server files.',
      });
    }

    if (requestUrl.pathname.startsWith('/media/') && request.method === 'GET') {
      return serveMediaFile(requestUrl.pathname, response);
    }

    if (request.method === 'GET') {
      return serveStatic(requestUrl.pathname, response);
    }

    return sendJson(response, 404, {
      error: 'Not found',
    });
  } catch (error) {
    return sendJson(response, 500, {
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

server.listen(PORT, () => {
  console.log(`${APP_NAME} is running at http://localhost:${PORT}`);
  startDataEngine();
  // Clear old video work folders from the saved-data space at start-up
  import('./src/services/videoService.js').then((v) => v.removeOldWorkFolders()).catch(() => {});
});

/**
 * Clean page addresses + SEO files. Returns true when it sent a response.
 *   /                 homepage with head tags and latest explainers in the HTML
 *   /learn            all explainers
 *   /learn/<slug>     one explainer
 *   /article.html?slug=x  → permanent redirect to /learn/x
 *   /robots.txt, /sitemap.xml
 */
async function handlePublicPage(requestUrl, request, response) {
  const pathname = requestUrl.pathname.replace(/\/+$/u, '') || '/';
  const origin = getSiteOrigin(request);

  if (pathname === '/robots.txt') {
    response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    response.end(buildRobotsTxt(origin));
    return true;
  }

  if (pathname === '/sitemap-news.xml') {
    const { buildNewsSitemap } = await import('./src/services/newsPages.js');
    response.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900' });
    response.end(await buildNewsSitemap(origin));
    return true;
  }
  const resultArticle = pathname.match(/^\/results\/([a-z0-9-]{4,40})$/u);
  if (resultArticle) {
    const { renderResultArticle } = await import('./src/services/newsPages.js');
    const html = await renderResultArticle(origin, resultArticle[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  if (pathname === '/sitemap.xml') {
    response.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    response.end(await buildSitemapXml(origin));
    return true;
  }

  if ((pathname === '/article' || pathname === '/article.html') && requestUrl.searchParams.get('slug')) {
    response.writeHead(301, { Location: `/learn/${encodeURIComponent(requestUrl.searchParams.get('slug'))}` });
    response.end();
    return true;
  }

  if (pathname === '/' || pathname === '/index' || pathname === '/index.html') {
    const { withSharedChrome } = await import('./src/services/seoService.js');
    const template = withSharedChrome(await readFile(path.join(publicDir, 'index.html'), 'utf8'), '');
    return sendHtml(response, 200, await renderHomePage(template, origin));
  }

  if (isInfoPage(pathname.slice(1))) {
    return sendHtml(response, 200, renderInfoPage(pathname.slice(1), origin));
  }

  // China and Brazil pages were removed (November 2026): send readers to the world page
  if (/^\/stocks\/world\/(china|brazil)(\/|$)/u.test(pathname)) { response.writeHead(301, { Location: '/stocks/world' }); response.end(); return true; }
  if (pathname === '/stocks/world') return sendHtml(response, 200, await renderWorldHub(origin));
  const worldMatch = pathname.match(/^\/stocks\/world\/([a-z-]{2,20})(?:\/([a-z0-9-]{2,60}))?$/u);
  if (worldMatch) {
    const html = worldMatch[2] ? await renderLocalCompanyPage(origin, worldMatch[1], worldMatch[2]) : await renderRegionPage(origin, worldMatch[1]);
    if (html) return sendHtml(response, 200, html);
  }

  if (pathname === '/stocks') {
    const q = requestUrl.searchParams.get('q') || '';
    const direct = q ? await findCompanyPath(q) : null;
    if (direct) {
      response.writeHead(302, { Location: direct });
      response.end();
      return true;
    }
    return sendHtml(response, 200, await renderStocksIndex(origin, q));
  }

  const stockMatch = pathname.match(/^\/stock\/([A-Za-z0-9.\-]{1,10})$/u);
  if (stockMatch) {
    // Bonds / preference shares / warrants (e.g. F-PB) → the company's main page (F)
    const { mainTickerFor } = await import('./src/services/companyLookup.js');
    const main = await mainTickerFor(decodeURIComponent(stockMatch[1]));
    if (main) {
      response.writeHead(301, { Location: `/stock/${encodeURIComponent(main)}` });
      response.end();
      return true;
    }
    const page = await renderStockPage(origin, decodeURIComponent(stockMatch[1]));
    return sendHtml(response, page.status, page.html);
  }

  if (pathname === '/today') {
    return sendHtml(response, 200, await renderToday(origin));
  }

  if (pathname === '/top-10/crypto') {
    return sendHtml(response, 200, await renderCryptoTop10(origin));
  }

  if (pathname === '/top-10') {
    return sendHtml(response, 200, await renderTop10Hub(origin));
  }

  if (pathname === '/top-10/dividend-stocks') {
    return sendHtml(response, 200, await renderDividendTop10(origin));
  }

  if (pathname.startsWith('/top-10/stocks/')) {
    const { renderStockTop10 } = await import('./src/services/top10Pages.js');
    const html = await renderStockTop10(origin, decodeURIComponent(pathname.slice('/top-10/stocks/'.length)).replace(/\/$/u, ''));
    if (html) return sendHtml(response, 200, html);
  }

  if (pathname === '/top-10/etfs') {
    return sendHtml(response, 200, await renderEtfTop10(origin));
  }

  if (pathname.startsWith('/investor-photo/')) {
    const f = await (await import('./src/services/investorPhotos.js')).photoFile(pathname.slice('/investor-photo/'.length));
    if (f) { response.writeHead(200, { 'Content-Type': f.type, 'Cache-Control': 'public, max-age=604800' }); response.end(f.body); return true; }
  }
  if (pathname === '/great-investors' || pathname === '/great-investors/') return sendHtml(response, 200, await (await import('./src/services/greatInvestorsPages.js')).renderGreatInvestorsPage(origin));
  if (pathname.startsWith('/great-investors/')) {
    const html = await (await import('./src/services/greatInvestorsPages.js')).renderGreatInvestorsTicker(origin, decodeURIComponent(pathname.slice('/great-investors/'.length)).replace(/\/$/u, ''));
    if (html) return sendHtml(response, 200, html);
  }
  if (pathname === '/results') return sendHtml(response, 200, await renderResultsPage(origin));
  if (pathname === '/my/watchlist' || pathname === '/my/portfolio') return sendHtml(response, 200, (await import('./src/services/myListsPages.js')).renderMyList(origin, pathname.slice(4)));
  if (pathname === '/my' || pathname === '/watchlist' || pathname === '/portfolio') { response.writeHead(302, { Location: pathname === '/portfolio' ? '/my/portfolio' : '/my/watchlist' }); response.end(); return true; }
  if (pathname === '/portfolio-health') return sendHtml(response, 200, renderHealthCheckPage(origin));
  if (pathname === '/screener') return sendHtml(response, 200, renderScreenerPage(origin));
  if (pathname === '/insiders') return sendHtml(response, 200, renderInsidersPage(origin));
  if (pathname === '/ideas') return sendHtml(response, 200, renderIdeasPage(origin));
  if (pathname === '/reports') return sendHtml(response, 200, await renderReportsIndex(origin));
  if (pathname === '/ask') return sendHtml(response, 200, await renderAskPage(origin));
  const reportMatch = pathname.match(/^\/reports\/(\d{4}-\d{2})$/u);
  if (reportMatch) {
    const html = await renderReportPage(origin, reportMatch[1]);
    if (html) return sendHtml(response, 200, html);
  }

  // Shariah-compliant investing
  if (pathname === '/shariah') return sendHtml(response, 200, await renderShariahHub(origin));
  if (pathname === '/shariah/funds') return sendHtml(response, 200, await renderShariahFunds(origin));
  if (pathname === '/shariah/method') return sendHtml(response, 200, await (await import('./src/services/shariahPages.js')).renderShariahMethod(origin));
  if (pathname === '/shariah/islamic-finance') return sendHtml(response, 200, (await import('./src/services/islamicFinancePage.js')).renderIslamicFinance(origin));
  const shariahMatch = pathname.match(/^\/shariah\/([a-z-]{2,20})$/u);
  if (shariahMatch) {
    const html = await renderShariahMarket(origin, shariahMatch[1]);
    if (html) return sendHtml(response, 200, html);
  }

  // Newsletter pages
  if (pathname === '/newsletter') return sendHtml(response, 200, await renderNewsletterPage(origin));
  if (pathname === '/newsletter/confirm') {
    const ok = await newsletter.confirmSubscriber(String(requestUrl.searchParams.get('t') || ''));
    return sendHtml(response, ok ? 200 : 400, renderNewsletterMessage(origin, ok ? { title: 'You’re signed up', text: 'Thank you for confirming. The next Dr MoneyWise newsletter will come straight to your inbox.' } : { ok: false, title: 'This link didn’t work', text: 'The link may be old or already used. Please sign up again on the newsletter page.' }));
  }
  if (pathname === '/newsletter/unsubscribe') {
    const ok = await newsletter.unsubscribeSubscriber(String(requestUrl.searchParams.get('t') || ''));
    return sendHtml(response, ok ? 200 : 400, renderNewsletterMessage(origin, ok ? { title: 'You are unsubscribed', text: 'You won’t get the newsletter any more. You can sign up again at any time.' } : { ok: false, title: 'This link didn’t work', text: 'The link may be old. If you still get newsletters, reply to one and we’ll remove you.' }));
  }
  const nlMatch = pathname.match(/^\/newsletter\/([a-f0-9]{8})$/u);
  if (nlMatch) {
    const html = await renderNewsletterIssue(origin, nlMatch[1]);
    if (html) return sendHtml(response, 200, html);
  }

  // One-click unsubscribe link from member emails
  if (pathname === '/email/unsubscribe') {
    const done = await unsubscribe(String(requestUrl.searchParams.get('u') || ''), String(requestUrl.searchParams.get('k') || ''), String(requestUrl.searchParams.get('t') || ''));
    const head = buildHeadTags({ title: 'Email settings | Dr MoneyWise', description: 'Your Dr MoneyWise email settings.', canonical: `${origin}/email/unsubscribe` });
    return sendHtml(response, done ? 200 : 400, pageShell({ head, active: 'membership', body: `<section class="block" style="max-width:640px;margin:40px auto"><h1>${done ? 'You are unsubscribed' : 'This link has expired'}</h1><p class="lede-dark">${done ? 'You will not get these emails any more. You can switch them back on at any time on your Membership page.' : 'Please change your email choices on your Membership page instead.'}</p><p><a class="pill-gold" href="/membership">Go to Membership</a></p></section>` }));
  }

  // ── Markets: hub, commodities, bonds, ETFs ──────────────────────────
  if (pathname === '/markets') return sendHtml(response, 200, await renderMarketsHub(origin));
  if (pathname === '/commodities') {
    const pick = String(requestUrl.searchParams.get('pick') || '').replace(/[^a-z-]/gu, '');
    if (pick) { response.writeHead(302, { Location: `/commodities/${pick}` }); response.end(); return true; }
    return sendHtml(response, 200, await renderCommoditiesHub(origin));
  }
  const commodityMatch = pathname.match(/^\/commodities\/([a-z-]{2,40})$/u);
  if (commodityMatch) {
    const html = await renderCommodity(origin, commodityMatch[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }
  if (pathname === '/bonds') {
    const pick = String(requestUrl.searchParams.get('pick') || '').replace(/[^a-z-]/gu, '');
    if (pick) { response.writeHead(302, { Location: `/bonds/${pick}` }); response.end(); return true; }
    return sendHtml(response, 200, await renderBondsHub(origin));
  }
  const bondMatch = pathname.match(/^\/bonds\/([a-z-]{2,40})$/u);
  if (bondMatch) {
    const html = await renderBondsPlace(origin, bondMatch[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }
  if (pathname === '/etfs') {
    const q = String(requestUrl.searchParams.get('q') || '').toUpperCase().replace(/[^A-Z0-9.-]/gu, '').slice(0, 10);
    if (q) { response.writeHead(302, { Location: `/etfs/${q}` }); response.end(); return true; }
    return sendHtml(response, 200, await renderEtfsHub(origin));
  }
  const etfMatch = pathname.match(/^\/etfs\/([A-Za-z0-9.-]{1,10})$/u);
  if (etfMatch) {
    if (etfMatch[1] !== etfMatch[1].toUpperCase()) { response.writeHead(301, { Location: `/etfs/${etfMatch[1].toUpperCase()}` }); response.end(); return true; }
    const html = await renderEtf(origin, etfMatch[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  if (pathname === '/property') {
    const pick = String(requestUrl.searchParams.get('place') || '').replace(/[^a-z-]/gu, '');
    if (pick) {
      response.writeHead(302, { Location: `/property/${pick}` });
      response.end();
      return true;
    }
    return sendHtml(response, 200, await renderPropertyHub(origin));
  }

  const embedMatch = pathname.match(/^\/embed\/([a-z-]{1,40})$/u);
  if (embedMatch) {
    const { renderCalculatorEmbed } = await import('./src/services/toolsPages.js');
    const html = await renderCalculatorEmbed(origin, embedMatch[1]);
    if (!html) return sendHtml(response, 404, renderNotFound());
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    response.end(html);
    return true;
  }
  const learnTa = pathname.match(/^\/learn\/technical\/([A-Za-z0-9.-]{1,10})$/u);
  if (learnTa) { response.writeHead(301, { Location: `/technical/${learnTa[1].toUpperCase()}` }); response.end(); return true; }
  const promoImg = pathname.match(/^\/promo-images\/([\w-]+\.(?:png|jpg|webp))$/u);
  if (promoImg) {
    const { readPromoImage } = await import('./src/services/growthService.js');
    const img = await readPromoImage(promoImg[1]);
    if (!img) return false;
    response.writeHead(200, { 'Content-Type': img.type, 'Content-Length': img.buf.length, 'Cache-Control': 'public, max-age=31536000, immutable' });
    response.end(img.buf);
    return true;
  }
  const nlChart = pathname.match(/^\/newsletter-charts\/([\w.-]+\.png)$/u);
  if (nlChart) {
    const { readChart } = await import('./src/services/newsletterCharts.js');
    const buf = await readChart(nlChart[1]);
    if (!buf) return false;
    response.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=31536000, immutable' });
    response.end(buf);
    return true;
  }
  if (pathname === '/technical' || /^\/technical\/[A-Za-z0-9.-]{1,10}$/u.test(pathname)) {
    const { renderTechnical } = await import('./src/services/technicalPage.js');
    return sendHtml(response, 200, await renderTechnical(origin, pathname.split('/')[2] || ''));
  }
  if (pathname === '/compare') {
    const { renderCompareIndex } = await import('./src/services/comparePages.js');
    return sendHtml(response, 200, await renderCompareIndex(origin));
  }
  const compareMatch = pathname.match(/^\/compare\/([A-Za-z0-9.-]{1,10}-vs-[A-Za-z0-9.-]{1,10})$/u);
  if (compareMatch) {
    const { renderCompare } = await import('./src/services/comparePages.js');
    const r = await renderCompare(origin, compareMatch[1]);
    if (r.redirect) { response.writeHead(301, { Location: r.redirect }); response.end(); return true; }
    return sendHtml(response, r.status, r.html || renderNotFound());
  }
  if (pathname === '/property/cities') {
    const { renderPropertyCities } = await import('./src/services/propertyCityPages.js');
    return sendHtml(response, 200, await renderPropertyCities(origin));
  }
  const propertyMatch = pathname.match(/^\/property\/([a-z-]{2,40})$/u);
  if (propertyMatch) {
    const html = await renderPropertyPlace(origin, propertyMatch[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  if (pathname === '/membership') {
    return sendHtml(response, 200, renderMembershipPage(origin, { trialDays: Number((await readStore()).settings?.premiumTrialDays ?? 7) }));
  }

  // ── Forum (hidden with a 404 while switched off in Admin → Forum) ──────
  if ((pathname === '/forum' || pathname.startsWith('/forum/')) && !isForumEnabled()) {
    return sendHtml(response, 404, renderNotFound());
  }
  if (pathname === '/forum') return sendHtml(response, 200, await renderForumHome(origin));
  if (pathname === '/forum/new') return sendHtml(response, 200, await renderForumNew(origin, requestUrl.searchParams));
  if (pathname === '/forum/rules') return sendHtml(response, 200, renderForumRules(origin));
  if (pathname === '/forum/search') return sendHtml(response, 200, await renderForumSearch(origin, String(requestUrl.searchParams.get('q') || '').slice(0, 100)));
  const forumThread = pathname.match(/^\/forum\/t\/([a-z0-9-]{6,20})(?:\/[a-z0-9-]*)?$/u);
  if (forumThread) {
    const html = await renderForumThread(origin, forumThread[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }
  const forumSection = pathname.match(/^\/forum\/([a-z-]{2,30})$/u);
  if (forumSection) {
    const html = await renderForumSection(origin, forumSection[1], requestUrl.searchParams);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  if (pathname === '/tools') {
    return sendHtml(response, 200, await renderToolsHub(origin));
  }

  // Templates shop (src/services/templatePages.js)
  if (pathname === '/templates' || pathname.startsWith('/templates/')) {
    const tp = await import('./src/services/templatePages.js');
    const shop = await import('./src/services/templateShopService.js');
    if (pathname === '/templates') return sendHtml(response, 200, tp.renderTemplatesShop(origin));
    if (pathname === '/templates/thanks') {
      const sid = requestUrl.searchParams.get('session_id') || '';
      try {
        const r = await shop.confirmTemplateSession(sid);
        if (r.pending) return sendHtml(response, 200, tp.pendingPageHtml(origin, sid));
        return sendHtml(response, 200, tp.downloadPageHtml(origin, r.order, await shop.sheetLinks(), { justPaid: true }));
      } catch (error) {
        console.error('[templates] Thanks page:', error.message);
        return sendHtml(response, 400, renderNotFound());
      }
    }
    const dl = pathname.match(/^\/templates\/download\/([a-f0-9]{40})$/u);
    if (dl) {
      const order = await shop.orderByToken(dl[1]);
      return order ? sendHtml(response, 200, tp.downloadPageHtml(origin, order, await shop.sheetLinks())) : sendHtml(response, 404, renderNotFound());
    }
    const file = pathname.match(/^\/templates\/file\/([a-f0-9]{40})\/([a-z-]{2,40})$/u);
    if (file) {
      const f = await shop.templateFile(file[1], file[2]);
      if (!f) return sendHtml(response, 404, renderNotFound());
      response.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${f.name}"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' });
      response.end(f.data);
      return true;
    }
    const one = pathname.match(/^\/templates\/([a-z-]{2,40})$/u);
    if (one) {
      const html = tp.renderTemplateDetail(origin, one[1], Object.fromEntries(requestUrl.searchParams));
      return sendHtml(response, html ? 200 : 404, html || renderNotFound());
    }
  }

  const toolMatch = pathname.match(/^\/tools\/([a-z-]{1,40})$/u);
  if (toolMatch) {
    const html = await renderCalculator(origin, toolMatch[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  if (pathname === '/glossary') {
    return sendHtml(response, 200, await renderGlossaryIndex(origin));
  }

  const glossMatch = pathname.match(/^\/glossary\/([a-z0-9-]{1,60})$/u);
  if (glossMatch) {
    const html = await renderGlossaryTerm(origin, glossMatch[1]);
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  if (pathname === '/preview/infographics') {
    return sendHtml(response, 200, await renderInfographicPreview(requestUrl.searchParams.get('ticker')));
  }

  if (pathname === '/learn') {
    return sendHtml(response, 200, await renderLearnIndex(origin));
  }
  if (pathname === '/learn/path') return sendHtml(response, 200, await renderLearningPath(origin));
  if (/^\/[a-z-]+$/u.test(pathname) && (await import('./src/services/topicHubPages.js')).isHub(pathname.slice(1))) {
    const { renderHub } = await import('./src/services/topicHubPages.js');
    return sendHtml(response, 200, await renderHub(pathname.slice(1), origin));
  }
  if (pathname === '/guides') {
    const { renderGuidesIndex } = await import('./src/services/guidesPage.js');
    return sendHtml(response, 200, await renderGuidesIndex(origin));
  }
  if (pathname === '/health-check') {
    const { renderHealthCheckIndex } = await import('./src/services/financialHealthPages.js');
    return sendHtml(response, 200, await renderHealthCheckIndex(origin));
  }
  if (pathname === '/learn/beginners' || pathname === '/learn/intermediate' || pathname === '/learn/advanced' || pathname === '/learn/technical') {
    const { renderLevelPage } = await import('./src/services/learnLevelPages.js');
    return sendHtml(response, 200, await renderLevelPage(pathname.slice(7), origin));
  }

  const learnMatch = pathname.match(/^\/learn\/([^/]+)$/u);
  if (learnMatch) {
    const slug = decodeURIComponent(learnMatch[1]);
    const { withSharedChrome } = await import('./src/services/seoService.js');
    const template = withSharedChrome(await readFile(path.join(publicDir, 'article.html'), 'utf8'), 'learn');
    const html = await renderArticlePage(template, slug, origin);
    if (!html) {
      // An article whose address changed: send readers to its new address
      const { readStore: rs } = await import('./src/services/storeService.js');
      const moved = ((await rs()).articles || []).find((a) => a.status === 'published' && (a.oldSlugs || []).includes(slug));
      if (moved) { response.writeHead(301, { Location: `/learn/${encodeURIComponent(moved.slug)}` }); response.end(); return true; }
    }
    return sendHtml(response, html ? 200 : 404, html || renderNotFound());
  }

  return false;
}

function sendHtml(response, statusCode, html) {
  response.writeHead(statusCode, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  response.end(html);
  return true;
}

async function serveStatic(requestPath, response) {
  const mappedPath = normalizeStaticPath(requestPath);
  const filePath = path.join(publicDir, mappedPath);
  const normalized = path.normalize(filePath);

  if (!normalized.startsWith(publicDir)) {
    return sendJson(response, 403, { error: 'Forbidden' });
  }

  try {
    const contents = await readFile(normalized);
    const extension = path.extname(normalized).toLowerCase();
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
      'Cache-Control': ['.html', '.js', '.css'].includes(extension) ? 'no-cache' : 'public, max-age=300',
    });
    response.end(contents);
  } catch {
    return sendHtml(response, 404, renderNotFound());
  }
}

// Serves generated images (Pexels-linked metadata doesn't need this — only
// Gamma's downloaded PNGs, which live on the persistent data/ volume, not
// in publicDir). Same path-traversal protection as serveStatic above.
async function serveMediaFile(requestPath, response) {
  const mediaDir = getMediaDir();
  const filename = requestPath.replace(/^\/media\//u, '');
  const normalized = path.normalize(path.join(mediaDir, filename));

  if (!normalized.startsWith(mediaDir)) {
    return sendJson(response, 403, { error: 'Forbidden' });
  }

  try {
    const contents = await readFile(normalized);
    const extension = path.extname(normalized).toLowerCase();
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
      // Generated images are content-addressed (random filename per
      // generation) and never change once created, so cache forever.
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    response.end(contents);
  } catch {
    return sendJson(response, 404, {
      error: 'Image not found',
    });
  }
}

function normalizeStaticPath(requestPath) {
  const normalizedPath = requestPath.replace(/\/+$/u, '') || '/';

  if (normalizedPath === '/' || normalizedPath === '/index' || normalizedPath === '/index.html') {
    return 'index.html';
  }

  if (normalizedPath === '/article' || normalizedPath === '/article.html') {
    return 'article.html';
  }

  if (normalizedPath === '/admin' || normalizedPath === '/admin.html') {
    return 'admin.html';
  }

  return normalizedPath.replace(/^\/+/u, '');
}

async function readRawBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function parseJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) {
    return {};
  }

  return JSON.parse(raw);
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

function getSessionToken(request) {
  const headerToken = request.headers['x-session-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }

  const authHeader = request.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return '';
}

function parseCsv(rawValue) {
  if (!rawValue) {
    return [];
  }

  return String(rawValue)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}