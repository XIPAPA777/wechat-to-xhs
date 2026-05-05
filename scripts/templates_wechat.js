/**
 * WecChat-to-XHS - Warm Parchment Templates
 * Brand: 西哥学AI (职场方法论沉淀 series)
 *
 * Visual identity: warm paper texture, ink-brown text, restrained decoration
 * Feeling: "翻开一本精致的私人笔记本"
 *
 * Block types: intro_text, chapter, quote, callout, infographic, summary_card
 * Image: 1242x1660px CSS viewport (2484x3320 at 2x Retina), 3:4 portrait
 */

const fs = require('fs');

const CARD_WIDTH = 1242;
const CARD_HEIGHT = 1660;
const PAD_TOP = 56;
const PAD_BOTTOM = 52;
const PAD_LEFT = 64;
const PAD_RIGHT = 64;

const THEME = {
  // Warm parchment palette
  coverBg: '#FFFDF5',
  contentBg: '#FFFDF5',
  textDark: '#2C2419',
  textMedium: '#6B5B4E',
  textLight: '#9C8B7A',
  accentOrange: '#C45D35',
  accentWarm: '#B8860B',
  quoteBg: '#FFF8ED',
  stickyBg: '#FEF3C7',
  divider: '#E8DFD3',
  cardBorder: '#D4C5B5',
  coverAccent: '#C45D35',
};

// Brand config for 西哥学AI (warm variant)
const BRAND = {
  author_name: '西哥学AI',
  avatar_text: '西',
  avatar_bg: '#C45D35',
  avatar_color: '#FFFFFF',
};

function esc(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function processText(str) {
  if (!str) return '';
  let s = str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  s = s.replace(/==(.+?)==/g, '<mark>$1</mark>');
  s = s.replace(/\n/g, '<br>');
  return s;
}

// ══════════════════════════════════════════════
// Cover Page - Warm, confident, notebook-like
// ══════════════════════════════════════════════

function generateCoverHTML(coverData, coverImagePath) {
  const {
    main_title = '',
    category_label = '思考沉淀',
    source_label = '职场方法论沉淀',
    article_title = '',
    hook = '',
  } = coverData;

  const hasCoverImage = coverImagePath && fs.existsSync(coverImagePath);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width:${CARD_WIDTH}px; height:${CARD_HEIGHT}px; margin:0; overflow:hidden;
    font-family:"Noto Sans CJK SC","Noto Sans SC","PingFang SC","Source Han Sans CN",sans-serif;
    -webkit-font-smoothing:antialiased;
  }
  .cover {
    width:100%; height:100%; display:flex; flex-direction:column;
    background:${THEME.coverBg}; position:relative;
    padding:48px ${PAD_LEFT}px 72px;
  }

  /* Subtle paper texture via gradient */
  .cover::before {
    content:''; position:absolute; top:0; left:0; right:0; bottom:0;
    background:
      radial-gradient(ellipse at 20% 80%, rgba(200,180,150,0.04) 0%, transparent 50%),
      radial-gradient(ellipse at 80% 20%, rgba(180,160,130,0.03) 0%, transparent 50%);
    pointer-events:none;
  }

  /* Top: brand bar */
  .top-bar {
    display:flex; align-items:center; justify-content:space-between;
    flex-shrink:0; position:relative; z-index:1;
  }
  .brand-row { display:flex; align-items:center; gap:14px; }
  .avatar {
    width:52px; height:52px; border-radius:50%;
    background:${BRAND.avatar_bg}; color:${BRAND.avatar_color};
    display:flex; align-items:center; justify-content:center;
    font-size:24px; font-weight:700;
  }
  .brand-name { font-size:28px; font-weight:700; color:${THEME.textDark}; }
  .category {
    padding:8px 18px;
    background:rgba(196,93,53,0.08); border-radius:8px;
    font-size:24px; font-weight:600; color:${THEME.accentOrange};
    letter-spacing:1px;
  }

  /* Content tag row */
  .content-tag-row {
    display:flex; align-items:center; gap:16px;
    margin-top:28px; flex-shrink:0; position:relative; z-index:1;
  }
  .content-tag-bar {
    width:5px; height:32px; background:${THEME.accentOrange}; border-radius:3px;
  }
  .content-tag-label {
    font-size:30px; font-weight:600; color:${THEME.textMedium};
  }
  .content-tag-pill {
    padding:8px 20px;
    background:${THEME.accentOrange}; border-radius:8px;
    font-size:28px; font-weight:700; color:#FFFFFF;
  }

  /* Middle zone */
  .middle-zone {
    flex:1; display:flex; flex-direction:column; justify-content:center;
    min-height:0; position:relative; z-index:1;
  }

  /* Cover image */
  .cover-image-wrap {
    flex-shrink:0;
    border-radius:16px; overflow:hidden;
    box-shadow:0 4px 20px rgba(44,36,25,0.08);
  }
  .cover-image-wrap img {
    width:100%; height:auto; display:block;
    max-height:560px; object-fit:cover;
  }

  /* Hero title */
  .hero {
    flex-shrink:0; display:flex; flex-direction:column;
    padding:${hasCoverImage ? '28px' : '0'} 0 0;
  }
  .article-title {
    font-size:${hasCoverImage ? '60px' : '72px'}; font-weight:900; line-height:1.5;
    color:${THEME.textDark}; letter-spacing:-0.5px;
  }
  .article-title mark {
    background:linear-gradient(180deg, transparent 50%, rgba(196,93,53,0.25) 50%);
    padding:0 6px; color:inherit; border-radius:2px;
    display:inline; white-space:normal;
  }

  /* Hook / subtitle */
  .hook-text {
    font-size:${hasCoverImage ? '30px' : '34px'}; font-weight:400; line-height:1.75;
    color:${THEME.textMedium}; margin-top:28px;
    padding-top:24px; border-top:1.5px solid ${THEME.divider};
  }

  /* Bottom */
  .bottom-section {
    display:flex; align-items:center; justify-content:flex-end;
    flex-shrink:0; position:relative; z-index:1;
  }
  .bottom-badge {
    padding:10px 20px;
    background:rgba(44,36,25,0.04); border:1.5px solid ${THEME.divider}; border-radius:8px;
    font-size:22px; font-weight:500; color:${THEME.textMedium};
  }
</style>
</head>
<body>
  <div class="cover">
    <div class="top-bar">
      <div class="brand-row">
        <div class="avatar">${esc(BRAND.avatar_text)}</div>
        <div class="brand-name">${esc(BRAND.author_name)}</div>
      </div>
      <div class="category">${esc(category_label)}</div>
    </div>
    <div class="content-tag-row">
      <div class="content-tag-bar"></div>
      <span class="content-tag-label">${esc(source_label)}</span>
      <span class="content-tag-pill">${esc(main_title)}</span>
    </div>
    <div class="middle-zone">
      ${hasCoverImage ? `<div class="cover-image-wrap"><img src="file://${coverImagePath}" /></div>` : ''}
      <div class="hero">
        <div class="article-title">${processText(article_title)}</div>
        ${hook ? `<div class="hook-text">${processText(hook)}</div>` : ''}
      </div>
    </div>
    <div class="bottom-section">
      <div class="bottom-badge">AI产品都在想什么</div>
    </div>
  </div>
</body>
</html>`;
}

// ══════════════════════════════════════════════
// Content Blocks - Warm notebook style
// ══════════════════════════════════════════════

let chapterIndex = 0;

function renderIntroText(data) {
  return `<div class="block para body-text">${processText(data.text)}</div>`;
}

function renderChapter(data) {
  let html = '';
  chapterIndex++;

  if (data.chapter_title) {
    const numStr = String(chapterIndex).padStart(2, '0');
    html += `<div class="block chapter-header-card">
      <div class="ch-number">${numStr}</div>
      <div class="ch-title">${esc(data.chapter_title)}</div>
    </div>`;
  }

  (data.paragraphs || []).forEach(p => {
    html += `<div class="block para body-text">${processText(p)}</div>`;
  });

  (data.bullets || []).forEach(b => {
    html += `<div class="block para body-text bullet-item">${processText(b)}</div>`;
  });

  (data.sub_sections || []).forEach(sub => {
    if (sub.sub_title) {
      html += `<div class="block sub-title">${esc(sub.sub_title)}</div>`;
    }
    (sub.paragraphs || []).forEach(p => {
      html += `<div class="block para body-text">${processText(p)}</div>`;
    });
    (sub.bullets || []).forEach(b => {
      html += `<div class="block para body-text bullet-item">${processText(b)}</div>`;
    });
  });

  return html;
}

function renderQuote(data) {
  const style = data.style === 'light' ? 'light' : 'gold';
  return `<div class="block quote-${style}">
    <div class="q-mark">\u201C</div>
    <div class="q-text">${processText(data.quote)}</div>
    ${data.source ? `<div class="q-source">\u2014\u2014 ${esc(data.source)}</div>` : ''}
  </div>`;
}

function renderCallout(data) {
  const style = data.style === 'conclusion' ? 'conclusion' : 'insight';
  const label = data.label || (style === 'conclusion' ? '\u2605 \u5173\u952E\u7ED3\u8BBA' : '\u25B6 \u6DF1\u5EA6\u6D1E\u5BDF');
  return `<div class="block callout-${style}">
    <div class="co-label">${esc(label)}</div>
    <div class="co-text">${processText(data.text)}</div>
  </div>`;
}

function renderInfographic(data, imagePath) {
  let html = '';
  if (imagePath && fs.existsSync(imagePath)) {
    html += `<div class="block infographic-block"><img src="file://${imagePath}" class="infographic-img" /></div>`;
  }
  if (data.caption) {
    html += `<div class="block infographic-caption">${esc(data.caption)}</div>`;
  }
  return html;
}

function renderSummaryCard(data) {
  const title = data.title || '\u5173\u952E\u6536\u83B7';
  const items = (data.items || []).map((item, i) =>
    `<div class="sm-item"><div class="sm-num">${i + 1}</div><div class="sm-text">${esc(item)}</div></div>`
  ).join('');
  return `<div class="block summary-card">
    <div class="sm-title">${esc(title)}</div>
    <div class="sm-items">${items}</div>
  </div>`;
}

// ══════════════════════════════════════════════
// Content HTML Generator
// ══════════════════════════════════════════════

function generateContentHTML(sections, infographicPaths) {
  chapterIndex = 0;
  let body = '';

  sections.forEach((section, i) => {
    switch (section.type) {
      case 'intro_text':    body += renderIntroText(section); break;
      case 'chapter':       body += renderChapter(section); break;
      case 'quote':         body += renderQuote(section); break;
      case 'callout':       body += renderCallout(section); break;
      case 'infographic':   body += renderInfographic(section, infographicPaths[i] || null); break;
      case 'summary_card':  body += renderSummaryCard(section); break;
    }
    if (i < sections.length - 1) {
      body += '<div class="block section-gap"></div>';
    }
  });

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width:${CARD_WIDTH}px; margin:0;
    font-family:"Noto Sans CJK SC","Noto Sans SC","PingFang SC","Source Han Sans CN",sans-serif;
    background:${THEME.contentBg}; color:${THEME.textDark};
    -webkit-font-smoothing:antialiased;
  }
  .article { padding:${PAD_TOP}px ${PAD_RIGHT}px ${PAD_BOTTOM}px ${PAD_LEFT}px; }

  /* Body text - warmer, more spacious */
  .body-text {
    font-size:42px; font-weight:400; line-height:2.0;
    color:${THEME.textDark}; letter-spacing:0.3px;
  }
  .para { margin-bottom:40px; }
  .para:last-child { margin-bottom:0; }
  .sub-title {
    font-size:48px; font-weight:700; line-height:1.45;
    color:${THEME.textDark}; margin-bottom:36px; margin-top:20px;
    padding-left:20px; border-left:4px solid ${THEME.accentOrange};
  }
  .bullet-item { padding-left:24px; position:relative; }
  .bullet-item::before {
    content:''; position:absolute; left:0; top:28px;
    width:10px; height:10px; border-radius:50%;
    background:${THEME.accentOrange};
  }
  .section-gap { height:80px; }
  mark {
    background:linear-gradient(180deg, transparent 50%, rgba(196,93,53,0.22) 50%);
    padding:0 4px; color:inherit; border-radius:2px;
  }

  /* Chapter Header - notebook style with top border */
  .chapter-header-card {
    border-top:3px solid ${THEME.textDark};
    padding:24px 0 0; margin-bottom:44px;
  }
  .ch-number {
    font-size:20px; font-weight:700; color:${THEME.accentOrange};
    letter-spacing:6px; margin-bottom:12px;
    font-family:"SF Mono","Menlo","Courier New",monospace;
  }
  .ch-title {
    font-size:52px; font-weight:800; color:${THEME.textDark}; line-height:1.4;
  }

  /* Quote - Gold (primary): warm card with large quotation mark */
  .quote-gold {
    background:${THEME.quoteBg};
    border:1.5px solid ${THEME.divider};
    border-radius:16px;
    padding:40px 44px; margin-bottom:44px; position:relative;
  }
  .quote-gold .q-mark {
    font-size:88px; font-weight:900; color:rgba(196,93,53,0.2);
    line-height:0.6; margin-bottom:12px;
    font-family:Georgia,"Times New Roman",serif;
  }
  .quote-gold .q-text { font-size:44px; font-weight:600; line-height:1.7; color:${THEME.textDark}; }
  .quote-gold .q-source { font-size:28px; color:${THEME.textLight}; margin-top:16px; text-align:right; }

  /* Quote - Light: minimal with left bar */
  .quote-light {
    position:relative;
    border-left:4px solid ${THEME.divider};
    padding:8px 0 8px 36px; margin-bottom:44px;
  }
  .quote-light .q-mark {
    font-size:72px; font-weight:900; color:rgba(44,36,25,0.08);
    line-height:0.6; margin-bottom:8px;
    font-family:Georgia,"Times New Roman",serif;
  }
  .quote-light .q-text { font-size:42px; font-weight:500; line-height:1.8; color:${THEME.textMedium}; }
  .quote-light .q-source { font-size:28px; color:${THEME.textLight}; margin-top:12px; text-align:right; }

  /* Callout - Insight: sticky note style */
  .callout-insight {
    background:${THEME.stickyBg};
    border-radius:4px 16px 16px 4px;
    border-left:5px solid ${THEME.accentWarm};
    padding:28px 36px; margin-bottom:44px;
    box-shadow:2px 3px 8px rgba(44,36,25,0.06);
  }
  .callout-insight .co-label {
    font-size:24px; font-weight:700; color:${THEME.accentWarm};
    letter-spacing:2px; margin-bottom:12px;
  }
  .callout-insight .co-text { font-size:42px; font-weight:500; line-height:1.9; color:#5C4A1E; }

  /* Callout - Conclusion: warm bordered */
  .callout-conclusion {
    border:2px solid ${THEME.accentOrange};
    border-radius:16px;
    padding:28px 36px; margin-bottom:44px;
    background:rgba(196,93,53,0.03);
  }
  .callout-conclusion .co-label {
    font-size:24px; font-weight:700; color:${THEME.accentOrange};
    letter-spacing:2px; margin-bottom:12px;
  }
  .callout-conclusion .co-text { font-size:42px; font-weight:500; line-height:1.9; color:${THEME.textDark}; }

  /* Infographic */
  .infographic-block { width:100%; margin-bottom:20px; }
  .infographic-img { width:100%; height:auto; border-radius:12px; box-shadow:0 2px 12px rgba(44,36,25,0.08); }
  .infographic-caption { font-size:28px; color:${THEME.textLight}; text-align:center; margin-bottom:36px; font-style:italic; }

  /* Summary Card - notebook checklist */
  .summary-card {
    background:${THEME.quoteBg};
    border:2px solid ${THEME.divider};
    border-radius:16px; padding:40px 44px;
  }
  .sm-title {
    font-size:32px; font-weight:700; color:${THEME.accentOrange};
    margin-bottom:28px; letter-spacing:2px;
    padding-bottom:16px; border-bottom:1.5px solid ${THEME.divider};
  }
  .sm-items { display:flex; flex-direction:column; gap:24px; }
  .sm-item { display:flex; gap:18px; align-items:flex-start; }
  .sm-num {
    width:40px; height:40px; border-radius:50%;
    border:2px solid ${THEME.accentOrange};
    display:flex; align-items:center; justify-content:center;
    color:${THEME.accentOrange}; font-size:24px; font-weight:700;
    flex-shrink:0; margin-top:6px;
  }
  .sm-text { font-size:40px; font-weight:400; line-height:1.6; color:${THEME.textDark}; }

  /* Pagination */
  .page-container {
    width:${CARD_WIDTH}px; height:${CARD_HEIGHT}px;
    padding:${PAD_TOP}px ${PAD_RIGHT}px ${PAD_BOTTOM}px ${PAD_LEFT}px;
    position:relative; box-sizing:border-box;
    overflow:hidden; background:${THEME.contentBg};
  }
  .page-num {
    position:absolute; bottom:36px; right:56px;
    font-size:22px; color:${THEME.textLight};
    font-family:"SF Mono","Menlo","Courier New",monospace;
    letter-spacing:2px;
  }
  /* Bottom divider line on each page */
  .page-container::after {
    content:''; position:absolute; bottom:70px; left:${PAD_LEFT}px; right:${PAD_RIGHT}px;
    height:1px; background:${THEME.divider};
  }
</style>
</head>
<body>
  <div class="article">${body}</div>
</body>
</html>`;
}

module.exports = {
  CARD_WIDTH, CARD_HEIGHT, PAD_TOP, PAD_BOTTOM, THEME, BRAND,
  generateCoverHTML, generateContentHTML,
};
