---
name: wechat-to-xhs
description: |
  公众号文章转小红书图文：基于 wechat-article-generator 输出的公众号 Markdown/HTML，
  自动分页生成小红书深度图文卡片（封面 + 内容页 PNG + 文案 + 标签）。
  内容不做大改，仅做分页适配和格式转换。

  Use this skill PROACTIVELY whenever:
  - 用户刚执行完 wechat-article-generator 并说"转小红书"、"再发一份小红书"
  - 用户说"公众号转小红书"、"微信文章转小红书"、"文章转小红书图文"
  - 用户说"把公众号内容做成小红书"、"公众号发小红书"
  - 用户使用 /wechat-to-xhs 命令

  Do NOT trigger when:
  - 用户直接发链接要做小红书（使用 xhs-daily-deep-post）
  - 用户要从飞书直接生成小红书（使用 xhs-generator）
  - 用户只要公众号排版（使用 wechat-article-generator）
  - 用户要小红书灵感卡/短文卡片（使用 xhs-insight-card）
---

# Silent Execution Protocol

CRITICAL: This skill operates in FULL AUTOMATION MODE.

- Do NOT ask for confirmation to proceed at any step.
- Do NOT say "shall I continue?" or "do you want me to...".
- Generate the COMPLETE output in one go from start to finish.
- If data is missing, use the defined defaults (see Error Handling section).
- The ONLY point where you pause for user input: presenting 3 candidate titles at the end for selection.
- If you encounter errors, log them silently and continue with fallback strategies.
- If output exceeds 9 pages, silently truncate to 9 (XHS platform limit).

## Anti-Patterns (NEVER do these)

```
BAD: "我已经解析了公众号文章，要继续转换吗？"
BAD: "文章比较长，需要确认分页方式"
BAD: "配图文件找不到，请问..."
BAD: "以下是标题选项，选择后我再继续渲染"

GOOD: Run the entire pipeline silently, output ALL results at once (images + 3 titles + body + tags), then ask user to pick a title.
```

---

# Account Context

| Field | Value |
|-------|-------|
| account_name | 西哥学AI |
| avatar_text | 西 |
| avatar_bg | #3B7FDE |
| avatar_color | #FFFFFF |
| positioning | AI 时代产品经理职业升级号 |
| tone | 保留公众号原文语气，不做额外改写 |
| fixed_tags | #AI产品经理, #产品经理成长 |
| category_label | 思考沉淀 |
| source_label | 职场方法论沉淀 |
| bottom_badge | AI产品都在想什么 |

---

# Workflow (6 Steps, Fully Automated)

## Step 0: Environment Setup (first-run only)

Run the setup script from xhs-daily-deep-post (共享渲染基础设施):

```bash
bash ~/.claude/skills/xhs-daily-deep-post/scripts/setup.sh
```

If it prints "READY", proceed. If it prints errors, attempt to fix silently. Only alert user if truly unrecoverable.

## Step 1: Locate and Parse Source Article

### 1.1 Locate Input File

Search for the source article in this priority order:

1. If user specified a file path → use that directly
2. If `outputs/` directory exists → find the most recent `*_article.md` file
3. If no `.md` found → find the most recent `outputs/wechat/*_article.html`
4. If nothing found → ERROR: tell user "未找到公众号文章文件，请先运行 /wechat-article-generator 或指定文件路径"

```bash
# Priority 1: Find most recent markdown article
ls -t outputs/*_article.md 2>/dev/null | head -1

# Priority 2: Find most recent HTML article
ls -t outputs/wechat/*_article.html 2>/dev/null | head -1
```

### 1.2 Parse Markdown Structure

Read the Markdown file and extract:

| Element | Extraction Method |
|---------|-------------------|
| **YAML frontmatter** | Parse `title`, `subtitle`, `accent_color` |
| **H2 chapters** | Split by `## ` headings → each becomes a chapter block |
| **H3 sub-sections** | Within each H2 → becomes sub_sections in chapter |
| **`> quote`** | Extract as quote blocks (style: gold) |
| **`:::highlight ... :::`** | Extract as callout blocks (style: insight) |
| **`:::question ... :::`** | Extract as callout blocks (style: conclusion) |
| **`**bold standalone line**`** | If a bold line is alone in a paragraph → quote block (style: light) |
| **`==highlighted text==`** | Preserve as-is (renderer supports `==mark==` syntax) |
| **`![caption](path.png)`** | Record image path for infographic embedding |
| **Regular paragraphs** | Grouped into the parent chapter's `paragraphs` array |

### 1.3 Parse HTML Fallback

If only HTML is available:
1. Strip all HTML tags except semantic content
2. Identify `<section>` boundaries as chapters
3. Extract `<blockquote>` as quotes
4. Extract highlighted text
5. Treat remaining `<p>` as paragraphs

### 1.4 Locate Cover HTML

Check if a cover file exists:

```bash
ls outputs/*_cover.html 2>/dev/null | head -1
```

If found, extract from the cover HTML:
- Main title text (from the largest heading/text element)
- Tag keywords (from pill/tag elements)
- Color scheme (from CSS variables or inline styles)

### 1.5 Locate Existing Images

Find all generated images for this article:

```bash
ls outputs/${SLUG}_img*.png 2>/dev/null
```

Record paths for infographic embedding in content pages.

---

## Step 2: Content Adaptation (Markdown → XHS JSON)

Transform the parsed article into xhs-daily-deep-post's JSON schema. Key principle: **保留原文核心观点和素材，但做小红书风格改写——短句、口语化、有态度、有节奏感。**

### 2.0 小红书风格改写原则（CRITICAL）

公众号文章通常偏「长段落+书面语」，直接搬到小红书会显得又臭又长。必须做以下适配：

**语气改写：**
- 长句拆短句（每句不超过 25 字）
- 书面语 → 口语：「因此」→「所以」、「值得注意」→「有个细节很有意思」、「此外」→「还有」
- 加入态度短句独立成段：「挺狠的。」「说白了就这么回事。」「大多数人想不起来。」
- 用「你」直接对话，制造代入感

**内容精炼：**
- 原文 2000-4000 字 → 压缩到 800-1200 字（保留核心论点 + 具体案例 + 金句）
- 删掉铺垫性废话、重复论证、过渡段落
- 每个 chapter 最多 3 段，每段 50-100 字
- 保留原文数据、案例、金句（这些是干货核心）

**章节标题改写：**
- 原标题如果太长/太书面 → 改为口语化短句
- Good: 「你的经验正在加速过期」「四个字：目标、专注、反馈、极限」
- Bad: 「为什么职场离不开持续进化」「刻意练习的核心理论框架」

**禁止：**
- 不改变原文的核心观点和事实
- 不编造数据或案例
- 不加入原文没有的建议或结论

### 2.1 Mapping Rules

| Source (公众号 Markdown) | Target (XHS JSON block) | Notes |
|---|---|---|
| First paragraph (before any H2) | `{"type": "intro_text", "text": "..."}` | 如果太长(>100字)截断到100字 |
| `## 章节标题` + 其下段落 | `{"type": "chapter", "chapter_title": "...", "paragraphs": [...]}` | 每个 H2 = 1 chapter |
| `### 子标题` + 其下段落 | chapter 内 `sub_sections` 数组 | 嵌套在父 chapter 中 |
| `> 金句引用` | `{"type": "quote", "style": "gold", "quote": "...", "source": ""}` | 交替使用 gold/light |
| `:::highlight 内容 :::` | `{"type": "callout", "style": "insight", "label": "▶ 核心洞察", "text": "..."}` | — |
| `:::question 内容 :::` | `{"type": "callout", "style": "conclusion", "label": "▶ 思考", "text": "..."}` | — |
| `**独立加粗行**` | `{"type": "quote", "style": "light", "quote": "...", "source": ""}` | 仅当该行独立成段时 |
| 最后一个 H2 章节 | `{"type": "summary_card", "title": "关键收获", "items": [...]}` | 如果最后章节明显是总结，转为 summary_card；否则保持 chapter |
| `![图注](path.png)` | `{"type": "infographic", "caption": "图注"}` | 关联已有图片文件 |

### 2.2 Block Rotation Enforcement

After initial mapping, enforce block type rotation:
- NEVER place two same-type blocks consecutively
- If two chapters are adjacent (no quote/callout between them), check the chapter content for a quotable sentence and extract it as a quote block between them
- Minimum structure: at least 2 quotes + 1 callout across all sections
- If the source article has no `>` quotes or `:::` blocks, extract 2-3 impactful sentences from paragraphs to create quote blocks

### 2.3 Page Count Control

- Target: 5-8 pages (cover + 4-7 content)
- Maximum: 9 pages (XHS platform limit)
- If mapped content exceeds 8 content pages → condense:
  1. Merge short adjacent paragraphs within the same chapter
  2. Remove redundant quotes (keep max 4)
  3. If still too long, trim the longest chapter's paragraphs to 2
- If content is less than 4 pages → supplement:
  1. Extract more quotes from paragraphs
  2. Add a callout with the article's core thesis

### 2.4 Paragraph Length Control

Each paragraph in the JSON must be **50-120 characters** for XHS readability:
- If a source paragraph > 120 chars → split at the nearest sentence boundary
- If a source paragraph < 30 chars → merge with the next paragraph (if same chapter)

---

## Step 3: Generate Cover JSON

### 3.1 Extract Cover Elements

From the parsed article (frontmatter + content):

| Cover Field | Source | Fallback |
|---|---|---|
| `main_title` | Article title 的核心概念词（4-8 chars） | 从 H2 标题中提取最核心的概念 |
| `category_label` | Fixed: "思考沉淀"（右上角标签） | — |
| `source_label` | Fixed: "职场方法论沉淀"（左上角标签） | — |
| `article_title` | 从 frontmatter `title` 改写为小红书标题风格（见标题公式） | 直接用原标题 + ==高亮== |
| `hook` | frontmatter `subtitle`，或从文章第一段提取核心洞察 | 从第一段截取最有冲击力的一句 |

### 3.2 Title Generation (3 Candidates)

从公众号文章标题和内容中，生成 3 个小红书风格标题候选：

**公式1：与我相关式**
- 从文章内容中找到与读者切身相关的点
- 示例："你每天写的PRD，在这个团队里==已经没人写了=="

**公式2：对比冲突式**
- 从文章的核心对比/差异中提炼
- 示例："为什么你的AI只是聊天框，他们的却能==一天上线一个功能==？"

**公式3：直接亮观点式**
- 用文章中最颠覆认知的结论
- 示例："[权威来源]讲透：[反常识结论]"

**标题规则：**
- 必须包含 ==高亮== 标记（放在冲突爆发点）
- 支持 \n 控制断行
- 不超过 35 字
- 禁止：标题党、命令式教学、纯事实陈述

### 3.3 Cover Image from Wechat Cover HTML

If `outputs/{SLUG}_cover.html` exists:
1. Do NOT use it as image (different aspect ratio)
2. Only extract text elements (title, tags) as reference for XHS cover generation
3. XHS cover uses pure text typography (no cover image for wechat-sourced content)

---

## Step 4: Render to PNG

### 4.1 Collect Infographic Images

For any `{"type": "infographic"}` blocks in the JSON, check if the corresponding source image exists:

```bash
# Check each referenced image
ls "outputs/${SLUG}_img1_keyword.png" 2>/dev/null
```

- If image exists → pass to renderer via `--infographic-N` flag
- If image doesn't exist → skip (renderer shows CSS placeholder automatically)

### 4.2 Write JSON and Render

```bash
# Write the structured JSON
cat > /tmp/xhs-from-wechat-data.json << 'JSONEOF'
{...the complete JSON...}
JSONEOF

# Render with wechat-to-xhs's own renderer (warm parchment theme)
NODE_PATH=/app/browser-api/node_modules node ~/.claude/skills/wechat-to-xhs/scripts/generate_wechat_article.js \
  --input /tmp/xhs-from-wechat-data.json \
  --output-dir ./outputs/xhs-from-wechat \
  [--infographic-0 outputs/${SLUG}_img1_keyword.png] \
  [--infographic-1 outputs/${SLUG}_img2_keyword.png]
```

### 4.3 Verify Output

```bash
ls ./outputs/xhs-from-wechat/*.png | wc -l
```

- If 0 PNG files → retry renderer once → if still fails, output JSON + preview HTML without images
- If page count > 9 → re-run with condensed JSON (remove last content blocks until <= 9)

---

## Step 5: Generate XHS Body Text & Tags

### 5.1 Body Text (~300 chars)

Structure:
```
[Hook sentence from article's core insight]
[2-3 sentences summarizing key takeaways]
[CTA: "收藏慢慢看，评论区聊聊你的想法"]
```

Rules:
- First person, discovery tone
- Extract directly from article content (no new writing)
- Under 350 characters total

### 5.2 Tags (exactly 5)

```
#AI产品经理  (fixed)
#产品经理成长  (fixed)
#[dynamic from article topic]
#[dynamic from article topic]
#[dynamic from article topic]
```

Dynamic tags: 2-6 chars each, derived from article H2 titles and key concepts.

---

## Step 6: Present Results to User

Display ALL outputs at once in this exact format:

```
## 小红书图文已生成（公众号转制版）

### 封面预览
[Show cover image: ./outputs/xhs-from-wechat/01_page.png]

### 内容页预览
[Show all content page images]

### 请选择标题（3选1）

| # | 标题 | 公式 |
|---|------|------|
| 1 | [title 1] | 与我相关 |
| 2 | [title 2] | 对比冲突 |
| 3 | [title 3] | 直接亮观点 |

### 正文文案（可直接复制）
[body text]

### 标签
[5 tags]

---
请告诉我你选哪个标题（1/2/3），我会更新封面图。
```

**attachments 格式**:
```html
<attachments>
<file>outputs/xhs-from-wechat/01_page.png</file>
<file>outputs/xhs-from-wechat/02_page.png</file>
...
<file type="static">outputs/xhs-from-wechat/preview.html</file>
</attachments>
```

After user selects title:
- Update the JSON with selected `xhs_title`
- Re-render ONLY the cover page (01_page.png)
- Present the final complete package

---

# Error Handling Reference

| Error | Silent Action |
|-------|---------------|
| No article.md found | Try HTML fallback → if neither exists, alert user |
| Markdown parse fails | Fall back to treating entire content as one chapter |
| No H2 headings found | AI auto-splits by semantic paragraphs (~150 chars per page) |
| Cover HTML not found | Generate cover from article title + first paragraph |
| Image files missing | Skip infographic blocks (CSS placeholder) |
| Content > 9 pages | Silently truncate: merge shortest chapters, drop excess quotes |
| Content < 4 pages | Add quote blocks extracted from paragraphs |
| Puppeteer crash | Retry once → if still fails, output JSON + body text only |
| JSON write fails | Use inline heredoc instead of temp file |

---

# Defaults

| Parameter | Default Value |
|-----------|---------------|
| Input priority | .md > .html |
| Target audience | 想转型 AI 的产品经理 |
| Page count | Auto (5-8, max 9) |
| Infographic | Reuse from wechat outputs if exists |
| Fixed tags | #AI产品经理, #产品经理成长 |
| Dynamic tags count | 3 |
| Category label | 思考沉淀 |
| Source label | 职场方法论沉淀 |
| Bottom badge | AI产品都在想什么 |
| Output directory | ./outputs/xhs-from-wechat |
| Paragraph max chars | 120 |
| Paragraph min chars | 30 |

---

# File Dependencies

This skill has its own renderer with a unique "warm parchment" visual theme:

| Component | Path | Purpose |
|-----------|------|---------|
| `generate_wechat_article.js` | `~/.claude/skills/wechat-to-xhs/scripts/generate_wechat_article.js` | HTML → PNG renderer (self-contained) |
| `templates_wechat.js` | `~/.claude/skills/wechat-to-xhs/scripts/templates_wechat.js` | Warm parchment visual theme & card templates |
| `setup.sh` | `~/.claude/skills/xhs-daily-deep-post/scripts/setup.sh` | Environment setup (fonts, Puppeteer) - shared |

---

# JSON Schema Reference (for renderer compatibility)

The JSON written to `/tmp/xhs-from-wechat-data.json` must conform to:

```json
{
  "cover": {
    "main_title": "概念词 4-8 chars",
    "category_label": "思考沉淀",
    "source_label": "职场方法论沉淀",
    "article_title": "小红书标题（含 ==高亮== 和 \\n 换行）",
    "hook": "副标题/钩子句"
  },
  "sections": [
    {"type": "intro_text", "text": "开篇引言（可选）"},
    {"type": "chapter", "chapter_title": "章节标题", "paragraphs": ["段落1", "段落2"], "bullets": [], "sub_sections": []},
    {"type": "quote", "style": "gold|light", "quote": "金句文本", "source": "来源（可选）"},
    {"type": "callout", "style": "insight|conclusion", "label": "▶ 标签", "text": "洞察文本"},
    {"type": "infographic", "caption": "图注"},
    {"type": "summary_card", "title": "关键收获", "items": ["收获1", "收获2", "收获3"]}
  ],
  "xhs_titles": ["标题候选1", "标题候选2", "标题候选3"],
  "xhs_title": "",
  "xhs_body": "正文文案 ~300 chars",
  "xhs_tags": ["#AI产品经理", "#产品经理成长", "#tag3", "#tag4", "#tag5"]
}
```

---

# Complete Example

## Input (公众号 Markdown excerpt)

```markdown
---
title: Replit Agent 4.0 深度实测：AI编程从玩具变武器
subtitle: 三天实测，这些发现让我重新思考AI编程的未来
accent_color: "#e76f51"
---

最近 Replit 放出了 Agent 4.0，我花了三天时间死磕实测...

## 从"Demo级"到"生产级"的跨越

放在半年前，AI编程工具做出来的东西只能当Demo看看...

> 说白了，4.0最大的变化不是写代码快了，而是终于能理解"项目"这个概念了。

:::highlight
Agent 4.0 首次支持多文件重构：它会先读懂项目架构，再动手改代码
:::

![Replit架构理解对比图](Replit-Agent深度实测_img1_architecture.png)

## 实测数据：速度和质量的平衡

我用同一个需求分别在3个工具上测试...

**AI编程的瓶颈早就不是写代码，而是理解需求。**

## 给产品经理的启示

对PM来说，这意味着原型阶段的效率可以提升5-10倍...

:::question
如果AI能直接从PRD生成可运行的产品，PM的核心竞争力在哪里？
:::
```

## Output (Generated JSON)

```json
{
  "cover": {
    "main_title": "Replit Agent",
    "category_label": "思考沉淀",
    "source_label": "职场方法论沉淀",
    "article_title": "三天实测Replit 4.0：\nAI编程终于从玩具==变成了武器==",
    "hook": "我才意识到：AI编程的瓶颈早就不是写代码，而是理解需求"
  },
  "sections": [
    {"type": "intro_text", "text": "最近 Replit 放出了 Agent 4.0，我花了三天时间死磕实测，发现这次是真的不一样。"},
    {"type": "chapter", "chapter_title": "从Demo级到生产级的跨越", "paragraphs": ["放在半年前，AI编程工具做出来的东西只能当Demo看看。功能单一，改个需求就崩，完全不能用在真实项目里。", "4.0最大的变化不是写代码快了，而是终于能理解"项目"这个概念了。"], "bullets": [], "sub_sections": []},
    {"type": "quote", "style": "gold", "quote": "说白了，4.0最大的变化不是写代码快了，而是终于能理解"项目"这个概念了。", "source": ""},
    {"type": "callout", "style": "insight", "label": "▶ 核心洞察", "text": "Agent 4.0 首次支持多文件重构：它会先读懂项目架构，再动手改代码"},
    {"type": "infographic", "caption": "Replit架构理解对比图"},
    {"type": "chapter", "chapter_title": "实测数据：速度和质量的平衡", "paragraphs": ["我用同一个需求分别在3个工具上测试，结果挺有意思的。"], "bullets": [], "sub_sections": []},
    {"type": "quote", "style": "light", "quote": "AI编程的瓶颈早就不是写代码，而是理解需求。", "source": ""},
    {"type": "chapter", "chapter_title": "给产品经理的启示", "paragraphs": ["对PM来说，这意味着原型阶段的效率可以提升5-10倍。"], "bullets": [], "sub_sections": []},
    {"type": "callout", "style": "conclusion", "label": "▶ 思考", "text": "如果AI能直接从PRD生成可运行的产品，PM的核心竞争力在哪里？"},
    {"type": "summary_card", "title": "关键收获", "items": ["Replit 4.0 从写代码升级到理解项目架构，质变而非量变", "AI编程瓶颈转移：从代码生成到需求理解", "PM的核心竞争力需要重新定义"]}
  ],
  "xhs_titles": [
    "你还在一行行写代码，\n他们用AI==三天做完了整个产品==",
    "为什么你的AI只能写函数，\nReplit的AI却能==重构整个项目==？",
    "Replit产品负责人讲透：\nAI编程的瓶颈==不是写代码=="
  ],
  "xhs_title": "",
  "xhs_body": "花了三天死磕 Replit Agent 4.0，最大的感受是：这次AI编程真的从玩具变武器了。\n\n它不再是写完一个函数就完事，而是能理解整个项目架构再动手——多文件重构、需求理解、上下文记忆全有了。\n\n对PM来说，这意味着原型阶段效率提升5-10倍。\n\n收藏慢慢看，评论区聊聊你的想法",
  "xhs_tags": ["#AI产品经理", "#产品经理成长", "#AI编程", "#Replit", "#效率工具"]
}
```

---

# Validation Matrix

| Test Case | Expected Behavior | Verification |
|-----------|-------------------|--------------|
| **正常触发**: 刚运行完 wechat-article-generator，说"转小红书" | 自动找到最新 .md，全流程执行 | 输出 5-8 张 PNG + 文案 |
| **缺失数据 - 无 H2**: 文章只有纯段落 | AI 按 ~150 字切段，自动生成 chapter 标题 | 页数 >= 5 |
| **缺失数据 - 无配图**: outputs/ 里没有 img PNG | 跳过 infographic block | 无报错，纯文字页 |
| **缺失数据 - 无封面 HTML**: 没有 cover.html | 从文章标题+首段生成封面 | 封面正常渲染 |
| **超长文章**: 4000 字，6 个 H2 章节 | 自动截断到 9 页 | 最终 PNG 数量 <= 9 |
| **极短文章**: 500 字，1 个 H2 | 补充 quote blocks 到最少 5 页 | 页数 >= 5 |
| **HTML 输入**: 只有 .html 无 .md | 解析 HTML 提取内容 | 正常输出 |
| **干扰排除 - 用户发链接**: 用户发 YouTube 链接说"做小红书" | 不触发此 skill（应触发 xhs-daily-deep-post） | — |
| **干扰排除 - 飞书表格**: 用户说"从飞书生成小红书" | 不触发此 skill（应触发 xhs-generator） | — |
| **中断测试**: 全流程中无任何"是否继续"询问 | 从触发到输出 3 选 1 标题，中间零交互 | 一口气完成 |
