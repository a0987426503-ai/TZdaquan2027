import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

if (!fs.existsSync(chromePath)) {
  console.error('Chrome not found at:', chromePath);
  process.exit(1);
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pf_meta': 'application/octet-stream',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

const cspPolicy =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(distDir, '404.html')));
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': mimeTypes[ext] || 'application/octet-stream',
    'Content-Security-Policy': cspPolicy,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const routes = [
  '/',
  '/rankings/',
  '/brands/',
  '/brands/huanqiuti/',
  '/brands/dalaoyun/',
  '/huanqiuti/',
  '/plans/',
  '/compare/',
  '/clients/',
  '/protocols/',
  '/vpn-guide/',
  '/articles/',
  '/articles/huanqiuti-2027-review/',
  '/articles/2027-stable-airport-guide/',
  '/articles/clash-verge-rev-setup-guide/',
  '/articles/avoid-airport-scam-risk-guide/',
  '/articles/guangnianti-2027-review/',
  '/articles/high-bandwidth-tizi-2027/',
  '/articles/vless-vs-trojan-protocol-guide/',
  '/articles/free-vpn-and-ultra-cheap-risks/',
  '/articles/huanqiuti-vs-yunjiexian/',
  '/articles/huanqiuti-student-plan-guide/',
  '/articles/flclash-cross-platform-guide/',
  '/articles/why-legacy-23-brands-isolated/',
  '/articles/under-30-cny-150gb-plans/',
  '/articles/clash-custom-rules-syntax-guide/',
  '/articles/self-hosted-vps-vs-commercial-tizi/',
  '/articles/2027-final-buyer-self-checklist/',
  '/faq/',
  '/search/',
  '/about/',
  '/methodology/',
  '/disclosure/',
  '/privacy/',
];

const viewports = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'narrow-320', width: 320, height: 640 },
];

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
});

const consoleErrors = [];
const pageErrors = [];
const overflowFailures = [];
const h1Failures = [];

try {
  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`${vp.name} ${page.url()}: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      pageErrors.push(`${vp.name} ${page.url()}: ${err.message}`);
    });

    for (const r of routes) {
      await page.goto(`${baseUrl}${r}`, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        const h1s = [...document.querySelectorAll('h1')];
        const visibleH1s = h1s.filter((el) => {
          const st = window.getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return st.display !== 'none' && st.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        });
        return {
          overflow,
          h1Count: h1s.length,
          visibleH1Count: visibleH1s.length,
        };
      });

      if (metrics.overflow > 0) {
        overflowFailures.push({ vp: vp.name, route: r, overflowPx: metrics.overflow });
      }
      if (metrics.h1Count !== 1 || metrics.visibleH1Count !== 1) {
        h1Failures.push({ vp: vp.name, route: r, ...metrics });
      }
    }
    await context.close();
  }

  // Functional interactive checks (desktop + mobile drawer + Pagefind WASM search under CSP)
  const fnCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const fnPage = await fnCtx.newPage();
  fnPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`interactive: ${msg.text()}`);
  });
  fnPage.on('pageerror', (err) => {
    pageErrors.push(`interactive: ${err.message}`);
  });

  // 1) Home quick-picker
  await fnPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await fnPage.selectOption('#tdq27-quick-cycle', 'onetime');
  await fnPage.selectOption('#tdq27-quick-budget', '250');
  const quickText = await fnPage.locator('#tdq27-quick-result').textContent();

  // 2) Plans filter
  await fnPage.goto(`${baseUrl}/plans/`, { waitUntil: 'networkidle' });
  await fnPage.selectOption('#tdq27-plan-cycle', 'onetime');
  const planStatsText = await fnPage.locator('#tdq27-plan-stats').textContent();

  // 3) 1v1 Compare
  await fnPage.goto(`${baseUrl}/compare/`, { waitUntil: 'networkidle' });
  await fnPage.selectOption('#tdq27-cmp-a', 'huanqiuti');
  await fnPage.selectOption('#tdq27-cmp-b', 'yunjiexian');
  const cmpText = await fnPage.locator('#tdq27-cmp-output').textContent();

  // 4) Pagefind Search under simulated Cloudflare CSP
  await fnPage.goto(`${baseUrl}/search/`, { waitUntil: 'networkidle' });
  await fnPage.waitForSelector('.pagefind-ui__search-input', { timeout: 5000 });
  await fnPage.fill('.pagefind-ui__search-input', '环球梯');
  await fnPage.waitForSelector('.pagefind-ui__result', { timeout: 5000 });
  const searchResultsCount = await fnPage.locator('.pagefind-ui__result').count();

  // 5) Mobile menu drawer toggle at 390px
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await mobPage.click('[data-menu-toggle]');
  const drawerVisible = await mobPage.locator('#tdq27-mobile-drawer').isVisible();
  await mobCtx.close();

  const report = {
    timestamp: new Date().toISOString(),
    routesTested: routes.length,
    viewportsTested: viewports.map((v) => v.name),
    totalViewportChecks: routes.length * viewports.length,
    consoleErrors,
    pageErrors,
    overflowFailures,
    h1Failures,
    interactions: {
      quickPickerMatched: Boolean(quickText && quickText.includes('共匹配')),
      plansFilterStats: planStatsText,
      compareLoadedBoth: Boolean(cmpText && cmpText.includes('环球梯') && cmpText.includes('云界线')),
      pagefindSearchResultsForHuanqiuti: searchResultsCount,
      mobileDrawerOpens: drawerVisible,
    },
  };

  fs.mkdirSync(path.join(rootDir, 'qa/reports'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'qa/reports/browser-qa-report.json'), JSON.stringify(report, null, 2));

  console.log(
    `Browser QA: ${report.totalViewportChecks} checks | consoleErr=${consoleErrors.length} | pageErr=${pageErrors.length} | overflow=${overflowFailures.length} | h1Fail=${h1Failures.length} | pagefindResults=${searchResultsCount}`
  );

  if (
    consoleErrors.length > 0 ||
    pageErrors.length > 0 ||
    overflowFailures.length > 0 ||
    h1Failures.length > 0 ||
    searchResultsCount < 1 ||
    !drawerVisible
  ) {
    console.error('[FAIL] Browser QA failed:', JSON.stringify(report, null, 2));
    process.exit(1);
  }
  console.log('[PASS] All browser, CSP/Pagefind WASM, responsive & interactive checks passed.');
} finally {
  await browser.close();
  server.close();
}
