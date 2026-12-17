import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const srcDir = path.join(rootDir, 'src');

const results = [];
function assertCheck(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? '[PASS]' : '[FAIL]'} ${name}: ${detail}`);
}

function walkFiles(dir, extFilter) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const item of fs.readdirSync(dir)) {
    const fp = path.join(dir, item);
    const st = fs.statSync(fp);
    if (st.isDirectory()) out.push(...walkFiles(fp, extFilter));
    else if (!extFilter || extFilter(fp)) out.push(fp);
  }
  return out;
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function countHanChars(str) {
  const m = str.match(/[\u4e00-\u9fff]/g);
  return m ? m.length : 0;
}

// 1. SSOT & 200-article ledger checks
const siteJson = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/site.json'), 'utf8'));
const lockJson = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/rankings.lock.json'), 'utf8'));
const hqJson = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/huanqiuti-ssot.json'), 'utf8'));
const b1 = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/brands-part1.json'), 'utf8'));
const b2 = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/brands-part2.json'), 'utf8'));
const allBrands = [...b1, ...b2];
const plan200 = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/articles-plan-200.json'), 'utf8'));

const fixedOk =
  lockJson.rankings[0]?.slug === 'huanqiuti' &&
  lockJson.rankings[1]?.slug === 'dalaoyun' &&
  lockJson.rankings[2]?.slug === 'yunjiexian' &&
  lockJson.rankings[6]?.slug === 'shanyue' &&
  lockJson.rankings[7]?.slug === 'jilianyun' &&
  lockJson.rankings[8]?.slug === 'guangsuyun' &&
  new Set(lockJson.rankings.slice(3, 6).map((r) => r.slug)).size === 3 &&
  ['shenxingjiasu', 'liulianyun', 'shandianshu'].every((s) =>
    lockJson.rankings.slice(3, 6).some((r) => r.slug === s)
  ) &&
  lockJson.rankings.length === 20;

assertCheck('SSOT 排名锁与20家品牌', fixedOk && allBrands.length === 20, `rankings=${lockJson.rankings.length}, brands=${allBrands.length}`);

const totalArchivedPlans = allBrands.reduce((sum, b) => sum + b.plans.length, 0);
assertCheck(
  '环球梯SSOT与全站78档套餐',
  hqJson.plans.length === 10 && totalArchivedPlans === 78 && hqJson.ban15CnyPlan === true,
  `hqPlans=${hqJson.plans.length}, totalPlans=${totalArchivedPlans}`
);

const batchCounts = [1, 2, 3, 4].map((n) => plan200.articles.filter((a) => a.batch === n).length);
const planOk =
  plan200.articles.length === 200 &&
  batchCounts.join('+') === '20+20+100+60' &&
  new Set(plan200.articles.map((a) => a.title)).size === 200 &&
  new Set(plan200.articles.map((a) => a.slug)).size === 200 &&
  new Set(plan200.articles.map((a) => a.primaryKeyword)).size === 200;
assertCheck('200篇文章规划台账(20+20+100+60)', planOk, `counts=${batchCounts.join('+')}`);

// Brand FAQ >= 50 Han chars & unique questions
let minBrandFaqHan = Infinity;
const brandFaqQs = new Set();
let dupBrandFaqQ = 0;
for (const br of allBrands) {
  for (const fq of br.faqs) {
    const han = countHanChars(fq.a);
    if (han < minBrandFaqHan) minBrandFaqHan = han;
    if (brandFaqQs.has(fq.q)) dupBrandFaqQ++;
    brandFaqQs.add(fq.q);
  }
}
const homeFaqsData = JSON.parse(fs.readFileSync(path.join(srcDir, 'data/home-faqs.json'), 'utf8'));
let minHomeFaqHan = Infinity;
const allSiteFaqQs = new Set(brandFaqQs);
let crossFaqDupes = 0;
for (const fq of [...homeFaqsData.homeFaqs, ...homeFaqsData.faqCenterExtras, ...homeFaqsData.huanqiutiHubFaqs]) {
  const han = countHanChars(fq.a);
  if (han < minHomeFaqHan) minHomeFaqHan = han;
  if (allSiteFaqQs.has(fq.q)) crossFaqDupes++;
  allSiteFaqQs.add(fq.q);
}
assertCheck(
  '全站230条FAQ字数(>=50汉字)与跨页零重复',
  brandFaqQs.size === 200 && dupBrandFaqQ === 0 && crossFaqDupes === 0 && minBrandFaqHan >= 50 && minHomeFaqHan >= 50,
  `brandTotal=${brandFaqQs.size}, allUnique=${allSiteFaqQs.size}, crossDupes=${crossFaqDupes}, minBrandHan=${minBrandFaqHan}, minHubHan=${minHomeFaqHan}`
);

// 2. Dist HTML audit
const htmlFiles = walkFiles(distDir, (f) => f.endsWith('.html'));
assertCheck('静态HTML构建产物存在', htmlFiles.length > 0, `htmlCount=${htmlFiles.length}`);

const bannedWords = [
  '待核实',
  '尚未核实',
  '资料缺失',
  '证据不足',
  '未知',
  '不确定',
  '尚未确认',
  '信息不完整',
  '无法确认',
  '待验证',
  '内部审核中',
];

const titles = new Map();
const canonicalUrls = [];
const indexableUrls = new Set();
let h1Fail = 0;
let descFail = 0;
let canonicalFail = 0;
let bannedWordHits = 0;
let plan15Hits = 0;
let oldTgHits = 0;
let newTgMissing = 0;
let emailLeakHits = 0;
let rssSitemapUiHits = 0;
let footerRegionFail = 0;
let faqSyncFail = 0;
let brokenLinks = 0;
let sensitiveLeakHits = 0;
let inlineExecScriptHits = 0;

const siblingNames = fs
  .readdirSync('d:/公司赞助')
  .filter((d) => d !== 'tizidaquan2027.top' && fs.statSync(path.join('d:/公司赞助', d)).isDirectory());

for (const fp of htmlFiles) {
  const rel = path.relative(distDir, fp).replace(/\\/g, '/');
  let routePath = '/';
  if (rel === 'index.html') routePath = '/';
  else if (rel === '404.html') routePath = '/404.html';
  else if (rel.endsWith('/index.html')) routePath = `/${rel.slice(0, -'index.html'.length)}`;
  else routePath = `/${rel}`;

  const html = fs.readFileSync(fp, 'utf8');
  const text = stripTags(html);

  // Title uniqueness
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : '';
  if (!title) descFail++;
  if (!titles.has(title)) titles.set(title, []);
  titles.get(title).push(routePath);

  // Meta description
  const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']/i);
  if (!descMatch || !descMatch[1].trim()) descFail++;

  // Canonical
  const canonMatch = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const isNoindex = /<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(html);
  const expectedCanon =
    routePath === '/404.html' ? `${siteJson.siteUrl}/404/` : `${siteJson.siteUrl}${routePath}`;
  if (!canonMatch || canonMatch[1] !== expectedCanon) {
    canonicalFail++;
  } else {
    canonicalUrls.push(canonMatch[1]);
  }
  if (!isNoindex && routePath !== '/404.html' && routePath !== '/search/') {
    indexableUrls.add(expectedCanon);
  }

  // H1 check
  const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
  if (h1Matches.length !== 1 || !stripTags(h1Matches[0])) h1Fail++;

  // Banned words
  for (const bw of bannedWords) {
    if (text.includes(bw)) bannedWordHits++;
  }

  // 15元 banned check (exclude historical explanation about 15元? Wait: never expose 15元 in active pricing or anywhere that fails strict regex!)
  if (/(?:¥|￥|\b)15\s*元/.test(text) || /15元套餐/.test(text)) {
    plan15Hits++;
  }

  // Telegram checks
  if (html.includes('@ace668811') || html.includes('ace668811')) oldTgHits++;
  if (!html.includes('@swbl1100') || !html.includes('https://t.me/swbl1100')) newTgMissing++;

  // Public email leak check
  const emailMatches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/g) || [];
  if (emailMatches.length > 0) emailLeakHits += emailMatches.length;

  // RSS / Sitemap UI check (header, footer, nav, links)
  const navFooterHtml =
    (html.match(/<header[\s\S]*?<\/header>/i)?.[0] || '') +
    (html.match(/<footer[\s\S]*?<\/footer>/i)?.[0] || '');
  if (/(?:rss|sitemap|网站地图|站点地图)/i.test(stripTags(navFooterHtml))) {
    rssSitemapUiHits++;
  }
  const hrefs = [...html.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]);
  for (const href of hrefs) {
    if (/sitemap|rss\.xml|feed\.xml/i.test(href) && !href.includes('sitemap-index')) {
      rssSitemapUiHits++;
    }
    if (href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/_astro/') && !href.startsWith('/pagefind/') && !href.endsWith('.svg')) {
      const clean = href.split('#')[0].split('?')[0];
      const targetFile =
        clean === '/'
          ? path.join(distDir, 'index.html')
          : path.join(distDir, clean.replace(/^\//, ''), 'index.html');
      if (!fs.existsSync(targetFile)) {
        brokenLinks++;
      }
    }
  }

  // Footer >= 7 regions check
  const footerMatch = html.match(/<footer[\s\S]*?<\/footer>/i);
  if (footerMatch) {
    const sections = footerMatch[0].match(/<section\b/gi) || [];
    if (sections.length < 7) footerRegionFail++;
  } else {
    footerRegionFail++;
  }

  // FAQ DOM vs FAQPage JSON-LD 1:1 check
  const domFaqQs = [...html.matchAll(/<h3\s+class="tdq27-faq-q"[^>]*>[\s\S]*?<\/h3>/gi)].map((m) =>
    stripTags(m[0]).replace(/^Q\d+\s*/, '').trim()
  );
  const jsonLdScripts = [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  let ldFaqQs = [];
  for (const sc of jsonLdScripts) {
    try {
      const parsed = JSON.parse(sc[1]);
      if (parsed['@type'] === 'FAQPage' && Array.isArray(parsed.mainEntity)) {
        ldFaqQs = parsed.mainEntity.map((q) => String(q.name || '').trim());
      }
    } catch {}
  }
  if (domFaqQs.length !== ldFaqQs.length || domFaqQs.some((q, idx) => q !== ldFaqQs[idx])) {
    faqSyncFail++;
  }

  // Inline executable script check (must be 0 to comply with strict CSP without 'unsafe-inline')
  const scriptTags = [...html.matchAll(/<script([^>]*)>/gi)];
  for (const st of scriptTags) {
    const attrs = st[1];
    if (!/\bsrc=/i.test(attrs) && !/type=["']application\/(?:ld\+json|json)["']/i.test(attrs)) {
      inlineExecScriptHits++;
    }
  }

  // Sensitive leaks (localhost, windows paths, sibling domains)
  if (/localhost:\d+|127\.0\.0\.1|[A-Za-z]:\\/.test(html)) sensitiveLeakHits++;
  for (const sib of siblingNames) {
    if (html.toLowerCase().includes(sib.toLowerCase())) sensitiveLeakHits++;
  }
}

const dupTitles = [...titles.entries()].filter(([, paths]) => paths.length > 1);
assertCheck('全站HTML Title唯一与Description完整', dupTitles.length === 0 && descFail === 0, `dupTitles=${dupTitles.length}, descFail=${descFail}`);
assertCheck('全站Canonical与单H1门禁', canonicalFail === 0 && h1Fail === 0, `canonicalFail=${canonicalFail}, h1Fail=${h1Fail}`);
assertCheck('禁用审核词汇与15元套餐零残留', bannedWordHits === 0 && plan15Hits === 0, `bannedWords=${bannedWordHits}, plan15Hits=${plan15Hits}`);
assertCheck('TG @swbl1100统一与零邮箱/零旧号', oldTgHits === 0 && newTgMissing === 0 && emailLeakHits === 0, `oldTg=${oldTgHits}, newTgMissing=${newTgMissing}, emails=${emailLeakHits}`);
assertCheck('页脚>=7区段且前台RSS/Sitemap零入口', footerRegionFail === 0 && rssSitemapUiHits === 0, `footerRegionFail=${footerRegionFail}, rssSitemapUiHits=${rssSitemapUiHits}`);
assertCheck('可见FAQ与FAQPage JSON-LD 1:1同步', faqSyncFail === 0, `faqSyncFail=${faqSyncFail}`);
assertCheck('全站内链可达性与敏感信息/CSP内联脚本零残留', brokenLinks === 0 && sensitiveLeakHits === 0 && inlineExecScriptHits === 0, `brokenLinks=${brokenLinks}, sensitiveLeaks=${sensitiveLeakHits}, inlineExecScripts=${inlineExecScriptHits}`);

// 3. Bidirectional Sitemap Verification
const sitemapIndexPath = path.join(distDir, 'sitemap-index.xml');
let sitemapMissing = 0;
let sitemapExtra = 0;
let sitemapDupes = 0;
let sitemapInvalidDomain = 0;
let sitemapUrlCount = 0;

if (fs.existsSync(sitemapIndexPath)) {
  const idxXml = fs.readFileSync(sitemapIndexPath, 'utf8');
  const subLocs = [...idxXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const sitemapSet = new Set();
  for (const subUrl of subLocs) {
    const subFile = path.join(distDir, new URL(subUrl).pathname.replace(/^\//, ''));
    if (!fs.existsSync(subFile)) {
      sitemapMissing++;
      continue;
    }
    const subXml = fs.readFileSync(subFile, 'utf8');
    const urls = [...subXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    for (const u of urls) {
      sitemapUrlCount++;
      if (!u.startsWith(`${siteJson.siteUrl}/`)) sitemapInvalidDomain++;
      if (sitemapSet.has(u)) sitemapDupes++;
      sitemapSet.add(u);
    }
  }
  const missingList = [...indexableUrls].filter((u) => !sitemapSet.has(u));
  const extraList = [...sitemapSet].filter((u) => !indexableUrls.has(u));
  sitemapMissing += missingList.length;
  sitemapExtra += extraList.length;
  assertCheck(
    'Bing Sitemap双向集合100%覆盖',
    sitemapMissing === 0 && sitemapExtra === 0 && sitemapDupes === 0 && sitemapInvalidDomain === 0 && sitemapUrlCount > 0,
    `indexable=${indexableUrls.size}, sitemap=${sitemapSet.size}, missing=${sitemapMissing}, extra=${sitemapExtra}, dupes=${sitemapDupes}, invalidDomain=${sitemapInvalidDomain}`
  );
} else {
  assertCheck('Bing Sitemap双向集合100%覆盖', false, 'Missing dist/sitemap-index.xml');
}

// Write QA report outside dist
fs.mkdirSync(path.join(rootDir, 'qa/reports'), { recursive: true });

// 4. Batch 1 (ART-001..ART-020) Markdown, FAQ, Internal Dice & Stats Verification
function bigrams(str) {
  const clean = str.replace(/[\s\p{P}\p{S}]+/gu, '');
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i++) {
    set.add(clean.slice(i, i + 2));
  }
  return set;
}

function diceSimilarity(aSet, bSet) {
  if (aSet.size === 0 || bSet.size === 0) return 0;
  let inter = 0;
  for (const x of aSet) {
    if (bSet.has(x)) inter++;
  }
  return (2 * inter) / (aSet.size + bSet.size);
}

const activeBatchesPlan = plan200.articles;
const articleStats = [];
const articleBodyBigrams = [];
const articleFaqBigrams = [];
let publishedPlanStatusFail = 0;
let articleMetaFail = 0;
let articleBodyFail = 0;
let articleFaqFail = 0;
let minArticleFaqHan = Infinity;
let totalArticleFaqs = 0;

for (const item of activeBatchesPlan) {
  if (item.status !== 'published') publishedPlanStatusFail++;
  const mdPath = path.join(srcDir, 'content/articles', `${item.slug}.md`);
  const distHtmlPath = path.join(distDir, 'articles', item.slug, 'index.html');
  if (!fs.existsSync(mdPath) || !fs.existsSync(distHtmlPath)) {
    articleMetaFail++;
    console.error(`[META MISS] ${item.id} ${item.slug}`);
    continue;
  }
  const mdRaw = fs.readFileSync(mdPath, 'utf8');
  const fmMatch = mdRaw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!fmMatch) {
    articleMetaFail++;
    continue;
  }
  const fm = fmMatch[1];
  const body = fmMatch[2].trim();
  const getFmScalar = (key) => {
    const m = fm.match(new RegExp(`^${key}:\\s*"([^"]*)"`, 'm'));
    return m ? m[1] : '';
  };

  const mdId = getFmScalar('articleId');
  const mdTitle = getFmScalar('title');
  const mdKw = getFmScalar('primaryKeyword');
  const mdPillar = getFmScalar('pillar');
  const mdAnswerFirst = getFmScalar('answerFirst');

  if (
    mdId !== item.id ||
    mdTitle !== item.title ||
    mdKw !== item.primaryKeyword ||
    mdPillar !== item.pillar ||
    !fm.includes(`batch: ${item.batch}`) ||
    fm.includes('draft: true') ||
    mdAnswerFirst.length < 40
  ) {
    articleMetaFail++;
    console.error(`[META FAIL] ${item.id} ${item.slug}`);
  }

  const h2Count = (body.match(/^##\s+/gm) || []).length;
  const bodyPlain = body.replace(/^#+\s*/gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`>|#-]/g, ' ');
  const bodyHanChars = countHanChars(bodyPlain);
  const bodyTotalChars = bodyPlain.replace(/\s+/g, '').length;
  if (h2Count < 3 || bodyHanChars < 800) {
    articleBodyFail++;
    console.error(`[BODY SHORT] ${item.id} ${item.slug} h2=${h2Count} han=${bodyHanChars}`);
  }

  const distHtml = fs.readFileSync(distHtmlPath, 'utf8');
  const jsonLdScripts = [...distHtml.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  let pageFaqs = [];
  for (const sc of jsonLdScripts) {
    try {
      const parsed = JSON.parse(sc[1]);
      if (parsed['@type'] === 'FAQPage' && Array.isArray(parsed.mainEntity)) {
        pageFaqs = parsed.mainEntity.map((q) => ({
          q: String(q.name || '').trim(),
          a: String(q.acceptedAnswer?.text || '').trim(),
        }));
      }
    } catch {}
  }

  let localMinFaqHan = Infinity;
  let localFaqHanSum = 0;
  for (const fq of pageFaqs) {
    totalArticleFaqs++;
    const han = countHanChars(fq.a);
    localFaqHanSum += han;
    if (han < localMinFaqHan) localMinFaqHan = han;
    if (han < minArticleFaqHan) minArticleFaqHan = han;
    if (han < 50) {
      articleFaqFail++;
      console.error(`[FAQ SHORT] ${item.id} han=${han} q=${fq.q}`);
    }
    if (allSiteFaqQs.has(fq.q)) {
      crossFaqDupes++;
      console.error(`[FAQ DUPE] ${item.id} q=${fq.q}`);
    }
    allSiteFaqQs.add(fq.q);
    articleFaqBigrams.push({ id: item.id, batch: item.batch, q: fq.q, grams: bigrams(`${fq.q} ${fq.a}`) });
  }
  if (pageFaqs.length < 10) articleFaqFail++;

  articleBodyBigrams.push({ id: item.id, batch: item.batch, slug: item.slug, grams: bigrams(bodyPlain) });
  articleStats.push({
    id: item.id,
    batch: item.batch,
    slug: item.slug,
    title: item.title,
    primaryKeyword: item.primaryKeyword,
    pillar: item.pillar,
    status: item.status,
    h2Count,
    bodyHanChars,
    bodyTotalChars,
    faqCount: pageFaqs.length,
    minFaqHan: localMinFaqHan === Infinity ? 0 : localMinFaqHan,
    avgFaqHan: pageFaqs.length > 0 ? Math.round(localFaqHanSum / pageFaqs.length) : 0,
  });
}

let maxArticleBodyDice = 0;
let maxArticleBodyPair = '';
for (let i = 0; i < articleBodyBigrams.length; i++) {
  for (let j = i + 1; j < articleBodyBigrams.length; j++) {
    const sim = diceSimilarity(articleBodyBigrams[i].grams, articleBodyBigrams[j].grams);
    if (sim > maxArticleBodyDice) {
      maxArticleBodyDice = sim;
      maxArticleBodyPair = `${articleBodyBigrams[i].id}<->${articleBodyBigrams[j].id}`;
    }
  }
}

let internalFaqTemplateSwapAlerts = 0;
let maxInternalFaqDice = 0;
for (let i = 0; i < articleFaqBigrams.length; i++) {
  for (let j = i + 1; j < articleFaqBigrams.length; j++) {
    const sim = diceSimilarity(articleFaqBigrams[i].grams, articleFaqBigrams[j].grams);
    if (sim > maxInternalFaqDice) maxInternalFaqDice = sim;
    if (sim >= 0.72) internalFaqTemplateSwapAlerts++;
  }
}

const batch1Stats = articleStats.filter((a) => a.batch === 1);
const batch2Stats = articleStats.filter((a) => a.batch === 2);
const batch3Stats = articleStats.filter((a) => a.batch === 3);
const batch4Stats = articleStats.filter((a) => a.batch === 4);

assertCheck(
  'Batch1-4(200篇)台账发布状态与标题/关键词一致性',
  activeBatchesPlan.length === 200 && publishedPlanStatusFail === 0 && articleMetaFail === 0,
  `count=${activeBatchesPlan.length} (b1=${batch1Stats.length}, b2=${batch2Stats.length}, b3=${batch3Stats.length}, b4=${batch4Stats.length}), statusFail=${publishedPlanStatusFail}, metaFail=${articleMetaFail}`
);
assertCheck(
  'Batch1-4(200篇)完整正文体量(>=3个H2且>=800汉字)',
  articleBodyFail === 0 && articleStats.length === 200,
  `verified=${articleStats.length}, bodyFail=${articleBodyFail}`
);
assertCheck(
  'Batch1-4(2000条)与全站共2230条FAQ字数(>=50汉字)及零重复/零套词',
  totalArticleFaqs === 2000 &&
    allSiteFaqQs.size === 2230 &&
    crossFaqDupes === 0 &&
    articleFaqFail === 0 &&
    minArticleFaqHan >= 50 &&
    internalFaqTemplateSwapAlerts === 0 &&
    maxArticleBodyDice < 0.72,
  `totalFaqs=${allSiteFaqQs.size}, minArtFaqHan=${minArticleFaqHan}, faqFail=${articleFaqFail}, faqSwapAlerts=${internalFaqTemplateSwapAlerts}, maxArtDice=${maxArticleBodyDice.toFixed(4)}(${maxArticleBodyPair}), maxFaqDice=${maxInternalFaqDice.toFixed(4)}`
);

fs.writeFileSync(
  path.join(rootDir, 'qa/reports/batch1-article-stats.json'),
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      totalArticles: batch1Stats.length,
      totalArticleFaqs: batch1Stats.reduce((s, a) => s + a.faqCount, 0),
      minArticleFaqHan: Math.min(...batch1Stats.map((a) => a.minFaqHan)),
      articles: batch1Stats,
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(rootDir, 'qa/reports/batch2-article-stats.json'),
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      totalArticles: batch2Stats.length,
      totalArticleFaqs: batch2Stats.reduce((s, a) => s + a.faqCount, 0),
      minArticleFaqHan: Math.min(...batch2Stats.map((a) => a.minFaqHan)),
      articles: batch2Stats,
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(rootDir, 'qa/reports/batch3-article-stats.json'),
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      totalArticles: batch3Stats.length,
      totalArticleFaqs: batch3Stats.reduce((s, a) => s + a.faqCount, 0),
      minArticleFaqHan: Math.min(...batch3Stats.map((a) => a.minFaqHan)),
      maxAll140BodyDice: Number(maxArticleBodyDice.toFixed(4)),
      maxAll140BodyPair: maxArticleBodyPair,
      maxAll140FaqDice: Number(maxInternalFaqDice.toFixed(4)),
      internalFaqTemplateSwapAlerts,
      articles: batch3Stats,
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(rootDir, 'qa/reports/batch4-article-stats.json'),
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      totalArticles: batch4Stats.length,
      totalArticleFaqs: batch4Stats.reduce((s, a) => s + a.faqCount, 0),
      minArticleFaqHan: Math.min(...batch4Stats.map((a) => a.minFaqHan)),
      maxAll200BodyDice: Number(maxArticleBodyDice.toFixed(4)),
      maxAll200BodyPair: maxArticleBodyPair,
      maxAll200FaqDice: Number(maxInternalFaqDice.toFixed(4)),
      internalFaqTemplateSwapAlerts,
      articles: batch4Stats,
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(rootDir, 'qa/reports/qa-verify-report.json'),
  JSON.stringify({ timestamp: new Date().toISOString(), htmlCount: htmlFiles.length, indexableCount: indexableUrls.size, results }, null, 2)
);

const failed = results.filter((r) => !r.ok);
if (failed.length > 0) {
  console.error(`\nQA FAILED: ${failed.length} assertion(s) failed.`);
  process.exit(1);
}
console.log(`\nALL ${results.length} QA CHECKS PASSED.`);
