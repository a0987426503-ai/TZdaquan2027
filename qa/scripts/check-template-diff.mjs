import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const corpusPath = path.join(rootDir, 'qa/corpus/reference-corpus.json');
const cssPath = path.join(rootDir, 'src/styles/tdq27-almanac.css');
const homeHtmlPath = path.join(rootDir, 'dist/index.html');

if (!fs.existsSync(corpusPath) || !fs.existsSync(homeHtmlPath)) {
  console.error('Missing corpus or dist/index.html');
  process.exit(1);
}

const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
const ownCss = fs.readFileSync(cssPath, 'utf8');
const ownHtml = fs.readFileSync(homeHtmlPath, 'utf8');

const ownColors = new Set((ownCss.match(/#[0-9a-fA-F]{6}\b/g) || []).map((c) => c.toLowerCase()));
const ownVars = new Set((ownCss.match(/--([a-z0-9]+)-/gi) || []).map((v) => v.toLowerCase()));
const ownClasses = new Set();
(ownHtml.match(/class=["']([^"']+)["']/gi) || []).forEach((m) => {
  m.replace(/class=["']|["']/gi, '')
    .split(/\s+/)
    .forEach((cls) => {
      if (cls && cls.length > 2) ownClasses.add(cls);
    });
});

function jaccard(a, b) {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const uni = new Set([...a, ...b]).size;
  return uni === 0 ? 0 : inter / uni;
}

const siteScores = [];
for (const sib of corpus.sites) {
  const tf = sib.templateFingerprint || { colors: [], varPrefixes: [], sampleClasses: [] };
  const cSim = jaccard(ownColors, new Set(tf.colors));
  const vSim = jaccard(ownVars, new Set(tf.varPrefixes));
  const clsSim = jaccard(ownClasses, new Set(tf.sampleClasses));
  // Weighted structural & visual fingerprint similarity
  const combinedPct = Number(((cSim * 0.3 + vSim * 0.35 + clsSim * 0.35) * 100).toFixed(2));
  siteScores.push({
    site: sib.site,
    colorJaccardPct: Number((cSim * 100).toFixed(2)),
    varPrefixJaccardPct: Number((vSim * 100).toFixed(2)),
    classJaccardPct: Number((clsSim * 100).toFixed(2)),
    combinedSimilarityPct: combinedPct,
  });
}

siteScores.sort((a, b) => b.combinedSimilarityPct - a.combinedSimilarityPct);
const maxSim = siteScores[0]?.combinedSimilarityPct ?? 0;
const avgSim = Number(
  (siteScores.reduce((s, x) => s + x.combinedSimilarityPct, 0) / Math.max(siteScores.length, 1)).toFixed(2)
);

const report = {
  timestamp: new Date().toISOString(),
  ownCssPrefix: [...ownVars],
  ownColorCount: ownColors.size,
  ownClassCount: ownClasses.size,
  comparedSites: siteScores.length,
  maxTemplateSimilarityPct: maxSim,
  avgTemplateSimilarityPct: avgSim,
  top5Closest: siteScores.slice(0, 5),
};

fs.mkdirSync(path.join(rootDir, 'qa/reports'), { recursive: true });
fs.writeFileSync(path.join(rootDir, 'qa/reports/template-diff-report.json'), JSON.stringify(report, null, 2));

console.log(
  `Template/Visual Fingerprint Check vs ${siteScores.length} sites: max=${maxSim}%, avg=${avgSim}%, top=${JSON.stringify(siteScores.slice(0, 3))}`
);

if (maxSim > 5.0) {
  console.error('[FAIL] Template/visual fingerprint similarity exceeded 5%!');
  process.exit(1);
}
console.log('[PASS] Template/visual fingerprint similarity <= 5% gate passed.');
