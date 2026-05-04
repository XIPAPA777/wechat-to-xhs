#!/usr/bin/env node
/**
 * WecChat-to-XHS - Article Generator (Warm Parchment Theme)
 *
 * Renders structured JSON → cover PNG + content page PNGs
 * Uses templates_wechat.js for the warm notebook visual identity.
 *
 * Usage:
 *   node generate_wechat_article.js \
 *     --input article.json \
 *     --output-dir ./outputs/xhs-from-wechat \
 *     [--cover-image /tmp/cover.jpg] \
 *     [--infographic-0 /tmp/info0.png] \
 *     [--infographic-1 /tmp/info1.png]
 */

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const {
  CARD_WIDTH, CARD_HEIGHT, PAD_TOP, PAD_BOTTOM,
  generateCoverHTML, generateContentHTML,
} = require('./templates_wechat');

// Chrome executable discovery
function findChrome() {
  const candidates = [
    '/ms-playwright/chromium-1208/chrome-linux64/chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  try {
    const found = execSync('find /ms-playwright -name chrome -type f 2>/dev/null | head -1', { encoding: 'utf-8' }).trim();
    if (found) return found;
  } catch (_) {}
  throw new Error('Chrome executable not found.');
}

const CHROME_PATH = process.env.CHROME_PATH || findChrome();

function ensureFonts() {
  try {
    const fontList = execSync('fc-list', { encoding: 'utf-8' });
    if (fontList.includes('Noto Sans CJK SC')) return;
  } catch (_) {}

  const setupScript = path.join(__dirname, '..', '..', 'xhs-daily-deep-post', 'scripts', 'setup_fonts.sh');
  if (fs.existsSync(setupScript)) {
    try {
      execSync(`bash "${setupScript}"`, { stdio: 'inherit' });
    } catch (e) {
      console.warn('[fonts] Font setup failed, falling back to system fonts:', e.message);
    }
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      args[key] = argv[i + 1] || '';
      i++;
    }
  }
  return args;
}

async function main() {
  ensureFonts();

  const args = parseArgs(process.argv);
  const inputPath = args.input;
  const outputDir = path.resolve(args['output-dir'] || './outputs/xhs-from-wechat');

  if (!inputPath) {
    console.error('ERROR: --input is required');
    process.exit(1);
  }

  // Cover image path
  const coverImagePath = args['cover-image'] ? path.resolve(args['cover-image']) : null;

  // Collect infographic paths
  const infographicPaths = {};
  Object.keys(args).forEach(key => {
    const m = key.match(/^infographic-(\d+)$/);
    if (m) infographicPaths[parseInt(m[1], 10)] = path.resolve(args[key]);
  });

  const inputData = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
  const { cover, sections } = inputData;

  if (!cover || !sections || sections.length === 0) {
    console.error('ERROR: Input JSON must have "cover" and "sections"');
    process.exit(1);
  }

  fs.mkdirSync(outputDir, { recursive: true });

  console.log(`Launching browser (Chrome: ${CHROME_PATH})...`);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    protocolTimeout: 300000,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--allow-file-access-from-files',
    ],
  });

  const generatedFiles = [];
  let totalPages = 0;

  // ══════════════════════════════════════════════
  // PHASE 1: Cover Page
  // ══════════════════════════════════════════════
  console.log('Phase 1: Generating cover page (warm parchment)...');

  const coverHTML = generateCoverHTML(cover, coverImagePath);
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const coverTmp = path.join(os.tmpdir(), `xhs-wechat-cover-${uid}.html`);
  fs.writeFileSync(coverTmp, coverHTML, 'utf-8');

  const coverPage = await browser.newPage();
  await coverPage.setViewport({ width: CARD_WIDTH, height: CARD_HEIGHT, deviceScaleFactor: 2 });
  await coverPage.goto(`file://${coverTmp}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(r => setTimeout(r, 500));

  const coverOut = path.join(outputDir, '01_page.png');
  await coverPage.screenshot({ path: coverOut, type: 'png' });
  generatedFiles.push(coverOut);
  totalPages++;
  console.log(`  -> Saved: ${coverOut} (cover)`);

  await coverPage.close();
  fs.unlinkSync(coverTmp);

  // ══════════════════════════════════════════════
  // PHASE 2: Content Pages
  // ══════════════════════════════════════════════
  console.log('Phase 2: Generating content pages...');

  const sectionInfographics = {};
  let infoIdx = 0;
  sections.forEach((s, i) => {
    if (s.type === 'infographic') {
      sectionInfographics[i] = infographicPaths[infoIdx] || null;
      infoIdx++;
    }
  });

  const contentHTML = generateContentHTML(sections, sectionInfographics);
  const contentTmp = path.join(os.tmpdir(), `xhs-wechat-content-${uid}.html`);
  fs.writeFileSync(contentTmp, contentHTML, 'utf-8');

  const contentPage = await browser.newPage();
  await contentPage.setViewport({ width: CARD_WIDTH, height: 30000, deviceScaleFactor: 2 });
  await contentPage.goto(`file://${contentTmp}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(r => setTimeout(r, 500));

  console.log('  Measuring content and calculating page breaks...');

  const contentPageCount = await contentPage.evaluate((CARD_W, CARD_H, P_TOP, P_BOTTOM, coverPages) => {
    const USABLE_H = CARD_H - P_TOP - P_BOTTOM;
    const article = document.querySelector('.article');
    const allBlocks = Array.from(article.querySelectorAll(':scope > .block'));

    if (allBlocks.length === 0) return 0;

    const measured = allBlocks.map(el => {
      const rect = el.getBoundingClientRect();
      const isChapterHeader = el.classList.contains('chapter-header-card');
      const isSubTitle = el.classList.contains('sub-title');
      const isGap = el.classList.contains('section-gap');
      const isBullet = el.classList.contains('bullet-item');
      return { el, top: rect.top, bottom: rect.bottom, height: rect.height, isGap, isChapterHeader, isSubTitle, isBullet };
    });

    for (let i = 1; i < measured.length; i++) {
      measured[i].gapBefore = measured[i].top - measured[i - 1].bottom;
    }
    measured[0].gapBefore = 0;

    const groups = [];
    let i = 0;
    while (i < measured.length) {
      const block = measured[i];
      if (block.isGap) {
        groups.push([block]);
        i++;
      } else if (block.isChapterHeader || block.isSubTitle) {
        const group = [block];
        let j = i + 1;
        while (j < measured.length && measured[j].isGap) j++;
        if (j < measured.length && !measured[j].isChapterHeader) {
          group.push(measured[j]);
          i = j + 1;
        } else {
          i++;
        }
        groups.push(group);
      } else if (block.isBullet) {
        const group = [block];
        let j = i + 1;
        while (j < measured.length && measured[j].isBullet) {
          group.push(measured[j]);
          j++;
        }
        groups.push(group);
        i = j;
      } else {
        groups.push([block]);
        i++;
      }
    }

    const groupMeasures = groups.map(group => {
      const firstTop = group[0].top;
      const lastBottom = group[group.length - 1].bottom;
      const totalHeight = lastBottom - firstTop;
      const isGap = group.length === 1 && group[0].isGap;
      return { blocks: group, height: totalHeight, isGap, gapBefore: group[0].gapBefore };
    });

    const pages = [];
    let currentPage = [];
    let currentH = 0;

    for (let gi = 0; gi < groupMeasures.length; gi++) {
      const group = groupMeasures[gi];
      if (group.isGap && currentPage.length === 0) continue;

      const spaceNeeded = (currentPage.length === 0) ? group.height : group.gapBefore + group.height;

      if (currentPage.length === 0 || currentH + spaceNeeded <= USABLE_H) {
        currentH += spaceNeeded;
        currentPage.push(...group.blocks);
      } else {
        while (currentPage.length > 0 && currentPage[currentPage.length - 1].isGap) currentPage.pop();
        if (currentPage.length > 0) pages.push(currentPage);

        if (group.isGap) {
          currentPage = [];
          currentH = 0;
        } else {
          currentPage = [...group.blocks];
          currentH = group.height;
        }
      }
    }

    while (currentPage.length > 0 && currentPage[currentPage.length - 1].isGap) currentPage.pop();
    if (currentPage.length > 0) pages.push(currentPage);

    const totalContentPages = pages.length;
    if (totalContentPages === 0) return 0;

    while (article.firstChild) article.removeChild(article.firstChild);
    article.style.padding = '0';

    const grandTotal = coverPages + totalContentPages;

    pages.forEach((pageBlocks, pi) => {
      const pageDiv = document.createElement('div');
      pageDiv.className = 'page-container';

      pageBlocks.forEach((b, idx) => {
        if (idx === 0) b.el.style.marginTop = '0';
        pageDiv.appendChild(b.el);
      });

      const pn = document.createElement('div');
      pn.className = 'page-num';
      pn.textContent = `${coverPages + pi + 1}/${grandTotal}`;
      pageDiv.appendChild(pn);

      article.appendChild(pageDiv);
    });

    return totalContentPages;
  }, CARD_WIDTH, CARD_HEIGHT, PAD_TOP, PAD_BOTTOM, 1);

  if (contentPageCount === 0) {
    console.error('ERROR: No content blocks found');
    await browser.close();
    process.exit(1);
  }

  console.log(`  Content split into ${contentPageCount} pages`);

  await contentPage.setViewport({
    width: CARD_WIDTH,
    height: contentPageCount * CARD_HEIGHT,
    deviceScaleFactor: 2,
  });
  await new Promise(r => setTimeout(r, 300));

  for (let i = 0; i < contentPageCount; i++) {
    const pageNum = i + 2;
    const fileName = `${String(pageNum).padStart(2, '0')}_page.png`;
    const outPath = path.join(outputDir, fileName);

    await contentPage.screenshot({
      path: outPath,
      type: 'png',
      clip: { x: 0, y: i * CARD_HEIGHT, width: CARD_WIDTH, height: CARD_HEIGHT },
    });

    generatedFiles.push(outPath);
    console.log(`  -> Saved: ${outPath} (page ${pageNum}/${1 + contentPageCount})`);
  }

  totalPages += contentPageCount;
  await contentPage.close();
  fs.unlinkSync(contentTmp);

  // ══════════════════════════════════════════════
  // PHASE 3: Save text + preview
  // ══════════════════════════════════════════════
  console.log('Phase 3: Saving text files...');

  if (inputData.xhs_title) {
    const p = path.join(outputDir, 'title.txt');
    fs.writeFileSync(p, inputData.xhs_title, 'utf-8');
    generatedFiles.push(p);
  }
  if (inputData.xhs_body) {
    const p = path.join(outputDir, 'body.txt');
    fs.writeFileSync(p, inputData.xhs_body, 'utf-8');
    generatedFiles.push(p);
  }
  if (inputData.xhs_tags) {
    const p = path.join(outputDir, 'tags.txt');
    const content = Array.isArray(inputData.xhs_tags) ? inputData.xhs_tags.join('\n') : inputData.xhs_tags;
    fs.writeFileSync(p, content, 'utf-8');
    generatedFiles.push(p);
  }

  // Preview HTML
  let imagesHtml = '';
  for (let i = 1; i <= totalPages; i++) {
    const fn = `${String(i).padStart(2, '0')}_page.png`;
    imagesHtml += `<div class="card-preview"><img src="./${fn}" alt="page ${i}" /><div class="card-label">${i}/${totalPages}</div></div>\n`;
  }

  const previewHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>${inputData.xhs_title || 'XHS From WeChat - Preview'}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:#FDF8F0; font-family:"PingFang SC",sans-serif; padding:40px; }
  h1 { text-align:center; margin-bottom:10px; font-size:24px; color:#2C2419; }
  .meta { text-align:center; color:#9C8B7A; font-size:14px; margin-bottom:30px; }
  .cards-grid { display:flex; flex-wrap:wrap; gap:20px; justify-content:center; max-width:1600px; margin:0 auto; }
  .card-preview { text-align:center; }
  .card-preview img { width:280px; border-radius:12px; box-shadow:0 4px 20px rgba(44,36,25,0.12); }
  .card-label { margin-top:8px; font-size:13px; color:#9C8B7A; }
  .text-section { max-width:800px; margin:40px auto 0; background:#FFFDF5; padding:30px; border-radius:12px; border:1px solid #E8DFD3; }
  .text-section h2 { font-size:18px; color:#2C2419; margin-bottom:12px; }
  .text-section .title { font-size:20px; font-weight:700; color:#C45D35; margin-bottom:20px; }
  .text-section .body { font-size:15px; line-height:1.8; color:#6B5B4E; white-space:pre-wrap; margin-bottom:20px; }
  .text-section .tags span { display:inline-block; margin:4px 8px 4px 0; padding:4px 12px; background:rgba(196,93,53,0.08); border-radius:20px; font-size:14px; color:#C45D35; }
</style>
</head>
<body>
  <h1>WeChat-to-XHS Preview (Warm Parchment)</h1>
  <div class="meta">Pages: ${totalPages} (cover + ${contentPageCount} content)</div>
  <div class="cards-grid">${imagesHtml}</div>
  <div class="text-section">
    <h2>Title</h2>
    <div class="title">${inputData.xhs_title || ''}</div>
    <h2>Body</h2>
    <div class="body">${inputData.xhs_body || ''}</div>
    <h2>Tags</h2>
    <div class="tags">${(inputData.xhs_tags || []).map(t => `<span>${t}</span>`).join('')}</div>
  </div>
</body></html>`;

  const previewPath = path.join(outputDir, 'preview.html');
  fs.writeFileSync(previewPath, previewHTML, 'utf-8');
  generatedFiles.push(previewPath);

  await browser.close();

  console.log(`\nDone! Generated ${generatedFiles.length} files in ${outputDir}`);
  console.log(JSON.stringify({ files: generatedFiles, outputDir, totalPages }, null, 2));
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
