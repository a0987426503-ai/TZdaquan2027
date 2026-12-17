import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const parentDir = 'd:/公司赞助';
const outDir = path.join(rootDir, 'qa/corpus');
fs.mkdirSync(outDir, { recursive: true });

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function walkFiles(dir, matcher, depth = 0) {
  const out = [];
  if (depth > 5 || !fs.existsSync(dir)) return out;
  let items = [];
  try {
    items = fs.readdirSync(dir);
  } catch {
    return out;
  }
  for (const it of items) {
    if (it === 'node_modules' || it === '.git' || it === '.astro') continue;
    const fp = path.join(dir, it);
    let st;
    try {
      st = fs.statSync(fp);
    } catch {
      continue;
    }
    if (st.isDirectory()) out.push(...walkFiles(fp, matcher, depth + 1));
    else if (matcher(fp)) out.push(fp);
  }
  return out;
}

const siblingDirs = fs
  .readdirSync(parentDir)
  .filter((d) => d !== 'tizidaquan2027.top' && fs.statSync(path.join(parentDir, d)).isDirectory())
  .sort();

const sites = [];
for (const siteName of siblingDirs) {
  const sitePath = path.join(parentDir, siteName);
  const distPath = path.join(sitePath, 'dist');
  const docsPath = path.join(sitePath, 'docs');
  const srcPath = path.join(sitePath, 'src');

  let sourceType = 'none';
  let pageFiles = [];
  if (fs.existsSync(distPath)) {
    sourceType = 'dist_html';
    pageFiles = walkFiles(distPath, (f) => f.endsWith('.html'));
  } else if (fs.existsSync(docsPath)) {
    sourceType = 'docs_md';
    pageFiles = walkFiles(docsPath, (f) => /\.(md|html)$/i.test(f));
  } else if (fs.existsSync(srcPath)) {
    sourceType = 'src_pages';
    pageFiles = walkFiles(srcPath, (f) => /\.(md|mdx|astro)$/i.test(f));
  } else {
    pageFiles = walkFiles(sitePath, (f) => /\.(md|html)$/i.test(f));
    sourceType = pageFiles.length > 0 ? 'root_docs' : 'unreadable';
  }

  const pages = [];
  for (const pf of pageFiles) {
    try {
      const raw = fs.readFileSync(pf, 'utf8');
      const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/i) || raw.match(/^#\s+(.+)$/m);
      const title = titleMatch ? stripTags(titleMatch[1]) : path.basename(pf);
      const mainMatch = raw.match(/<main[\s\S]*?<\/main>/i);
      const text = stripTags(mainMatch ? mainMatch[0] : raw).slice(0, 12000);
      if (text.length > 30) {
        pages.push({
          rel: path.relative(sitePath, pf).replace(/\\/g, '/'),
          title,
          text,
        });
      }
    } catch {}
  }

  // CSS & template fingerprint tokens
  const styleFiles = walkFiles(sitePath, (f) => /\.(css|scss)$/i.test(f) || /Layout|Header|Footer/i.test(f)).slice(0, 25);
  const colors = new Set();
  const varPrefixes = new Set();
  const fonts = new Set();
  const classNames = new Set();
  for (const sf of styleFiles) {
    try {
      const c = fs.readFileSync(sf, 'utf8');
      (c.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach((h) => colors.add(h.toLowerCase()));
      (c.match(/--([a-z0-9]+)-/gi) || []).forEach((p) => varPrefixes.add(p.toLowerCase()));
      (c.match(/font-family\s*:[^;}{]+/gi) || []).slice(0, 3).forEach((f) => fonts.add(f.replace(/\s+/g, ' ').trim()));
    } catch {}
  }
  if (pages.length > 0 && pageFiles[0].endsWith('.html')) {
    try {
      const sampleHtml = fs.readFileSync(pageFiles[0], 'utf8');
      (sampleHtml.match(/class=["']([^"']+)["']/gi) || []).slice(0, 80).forEach((m) => {
        m.replace(/class=["']|["']/gi, '').split(/\s+/).forEach((cls) => {
          if (cls && cls.length > 2) classNames.add(cls);
        });
      });
    } catch {}
  }

  sites.push({
    site: siteName,
    path: sitePath,
    sourceType,
    scannedAt: new Date().toISOString(),
    pageCount: pages.length,
    pages,
    templateFingerprint: {
      colors: [...colors].slice(0, 30),
      varPrefixes: [...varPrefixes].slice(0, 15),
      fonts: [...fonts].slice(0, 6),
      sampleClasses: [...classNames].slice(0, 80),
    },
  });
}

const outPath = path.join(outDir, 'reference-corpus.json');
fs.writeFileSync(
  outPath,
  JSON.stringify({ generatedAt: new Date().toISOString(), totalSites: sites.length, sites }, null, 2)
);

console.log(`Built read-only reference corpus for ${sites.length} sibling sites -> ${outPath}`);
for (const s of sites) {
  console.log(`- ${s.site}: source=${s.sourceType}, pages=${s.pageCount}, colors=${s.templateFingerprint.colors.length}`);
}
