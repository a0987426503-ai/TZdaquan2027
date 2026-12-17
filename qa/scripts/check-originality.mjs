import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const corpusPath = path.join(rootDir, 'qa/corpus/reference-corpus.json');

if (!fs.existsSync(corpusPath)) {
  console.error('Reference corpus missing. Run qa:corpus first.');
  process.exit(1);
}

const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
const b1 = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/brands-part1.json'), 'utf8'));
const b2 = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/brands-part2.json'), 'utf8'));
const cp = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/data/clients-protocols.json'), 'utf8'));
const allBrands = [...b1, ...b2];

// Strictly minimal objective shared facts permitted under Rule 9.4 (longest-first replacement)
const objectiveStrings = [
  ...allBrands.map((b) => b.name),
  ...allBrands.map((b) => b.affiliateUrl),
  ...allBrands.map((b) => b.officialUrl).filter(Boolean),
  ...allBrands.map((b) => b.inviteCode),
  ...allBrands.map((b) => b.couponCode).filter(Boolean),
  ...allBrands.map((b) => b.lineType),
  ...allBrands.flatMap((b) => b.plans.map((p) => p.name)),
  ...allBrands.flatMap((b) => b.plans.map((p) => p.note)),
  ...allBrands.flatMap((b) => b.plans.map((p) => `¥${p.priceCny}`)),
  ...allBrands.flatMap((b) => b.plans.map((p) => `${p.quotaGb} GB`)),
  ...allBrands.flatMap((b) => b.plans.map((p) => `${p.quotaGb}GB`)),
  ...cp.clients.map((c) => c.name),
  ...cp.lineTypes.map((l) => l.fullName),
  'Clash Verge Rev',
  'Clash for Windows',
  'Quantumult X',
  'Shadowrocket',
  'Clash Meta',
  'OpenClash',
  'PassWall',
  'sing-box',
  'v2rayNG',
  'v2rayN',
  'FlClash',
  'Hiddify',
  'Mihomo',
  'Karing',
  'Clash Mi',
  'Stash',
  'Surge',
  'Loon',
  'Hysteria 2',
  'Shadowsocks',
  'WireGuard',
  'Reality',
  'Trojan',
  'VLESS',
  'IEPL',
  'IPLC',
  'BGP',
  'Clash',
  'Windows',
  'macOS',
  'Android',
  'Linux',
  'iOS',
  'iPadOS',
  'OpenWrt',
  'ChatGPT',
  'Claude',
  'Gemini',
  'Netflix',
  'YouTube',
  'Disney+',
  'TikTok',
  'GitHub',
  'Docker',
  'Pagefind',
  'WebAssembly',
  'FAQPage',
  'nofollow sponsored noopener noreferrer',
  '含推广链接，通过链接注册可能为本站带来佣金。',
  'https://t.me/swbl1100',
  '@swbl1100',
  'tizidaquan2027.top',
  '梯子大全2027',
  '月付（按月重置）',
  '年付（按月重置）',
  '一次性不限时',
  '年付弹性总量',
  '按月续费',
  '按年续费',
  '一次性买断',
  '全年共用',
  '按月重置',
  '每月重计',
  '不清零',
  '固定排位',
  '4–6梯队锁定',
  '10–20梯队锁定',
  '无公开码',
  '暂无公开码',
]
  .filter((x) => typeof x === 'string' && x.length >= 3)
  .sort((a, b) => b.length - a.length);

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function getShingles(text, stripObjective) {
  let s = text;
  if (stripObjective) {
    for (const obj of objectiveStrings) {
      s = s.split(obj).join('\n');
    }
  }
  const chunks = s.split(/[\r\n]+/);
  const set = new Set();
  for (const ch of chunks) {
    const clean = ch.replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
    if (clean.length < 8) continue;
    for (let i = 0; i <= clean.length - 8; i++) {
      set.add(clean.slice(i, i + 8));
    }
  }
  return set;
}

const corpusRawShingles = new Set();
const corpusSubShingles = new Set();
const corpusTitles = new Set();

for (const site of corpus.sites) {
  for (const p of site.pages) {
    if (p.title) corpusTitles.add(p.title.trim().toLowerCase());
    for (const sh of getShingles(p.text, false)) corpusRawShingles.add(sh);
    for (const sh of getShingles(p.text, true)) corpusSubShingles.add(sh);
  }
}

function walkHtml(dir) {
  const out = [];
  for (const it of fs.readdirSync(dir)) {
    const fp = path.join(dir, it);
    if (fs.statSync(fp).isDirectory()) out.push(...walkHtml(fp));
    else if (it.endsWith('.html')) out.push(fp);
  }
  return out;
}

const ownFiles = walkHtml(distDir);
const pageReports = [];
let totalRawShingles = 0;
let hitRawShingles = 0;
let totalSubShingles = 0;
let hitSubShingles = 0;
let exactTitleDupes = 0;

for (const fp of ownFiles) {
  const rel = path.relative(distDir, fp).replace(/\\/g, '/');
  if (rel === '404.html' || rel === 'search/index.html') continue;
  const html = fs.readFileSync(fp, 'utf8');
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : rel;
  if (corpusTitles.has(title.toLowerCase())) exactTitleDupes++;

  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const bodyText = stripTags(mainMatch ? mainMatch[0] : html);

  const rawSet = getShingles(bodyText, false);
  const subSet = getShingles(bodyText, true);

  let rawHits = 0;
  for (const sh of rawSet) if (corpusRawShingles.has(sh)) rawHits++;
  let subHits = 0;
  const sampleSubHits = [];
  for (const sh of subSet) {
    if (corpusSubShingles.has(sh)) {
      subHits++;
      if (sampleSubHits.length < 6) sampleSubHits.push(sh);
    }
  }

  totalRawShingles += rawSet.size;
  hitRawShingles += rawHits;
  totalSubShingles += subSet.size;
  hitSubShingles += subHits;

  const rawRate = rawSet.size ? (rawHits / rawSet.size) * 100 : 0;
  const subRate = subSet.size ? (subHits / subSet.size) * 100 : 0;

  pageReports.push({
    page: rel,
    title,
    rawRatePct: Number(rawRate.toFixed(2)),
    substantiveRatePct: Number(subRate.toFixed(2)),
    sampleSubHits,
  });
}

const siteRawPct = totalRawShingles ? (hitRawShingles / totalRawShingles) * 100 : 0;
const siteSubPct = totalSubShingles ? (hitSubShingles / totalSubShingles) * 100 : 0;
const over5Pages = pageReports.filter((p) => p.substantiveRatePct > 5.0);
const topMatches = [...pageReports].sort((a, b) => b.substantiveRatePct - a.substantiveRatePct).slice(0, 10);
const articlePages = pageReports
  .filter((p) => /^articles\/[^/]+\/index\.html$/.test(p.page))
  .sort((a, b) => a.page.localeCompare(b.page));

const report = {
  timestamp: new Date().toISOString(),
  algorithm: '8-gram character shingle containment against 36-site read-only corpus (entity-delimited objective exclusions)',
  corpusSitesCount: corpus.sites.length,
  corpusReadableSites: corpus.sites.filter((s) => s.pageCount > 0).length,
  ownPagesEvaluated: pageReports.length,
  objectiveExclusionsCount: objectiveStrings.length,
  objectiveExclusions: objectiveStrings,
  siteRawOverlapPct: Number(siteRawPct.toFixed(2)),
  siteSubstantiveOverlapPct: Number(siteSubPct.toFixed(2)),
  over5PctPagesCount: over5Pages.length,
  exactTitleDupes,
  topMatches,
  articlePages,
  over5Pages,
};

fs.mkdirSync(path.join(rootDir, 'qa/reports'), { recursive: true });
fs.writeFileSync(path.join(rootDir, 'qa/reports/originality-report.json'), JSON.stringify(report, null, 2));

console.log(
  `Originality Check vs ${corpus.sites.length} sibling sites: raw=${report.siteRawOverlapPct}%, substantive=${report.siteSubstantiveOverlapPct}%, pages>5%=${over5Pages.length}, exactTitleDupes=${exactTitleDupes}`
);
console.log('Top matches:', topMatches.slice(0, 6));

if (report.siteSubstantiveOverlapPct > 5.0 || over5Pages.length > 0 || exactTitleDupes > 0) {
  console.error('[FAIL] Cross-site 5% content originality gate exceeded!');
  process.exit(1);
}
console.log('[PASS] Cross-site <= 5% content originality gate passed.');
