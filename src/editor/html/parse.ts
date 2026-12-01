/**
 * HTML parsing: convert an HTML string into the document model.
 * Uses the DOM (browser or jsdom). All parsing is sanitized.
 */
import type { Doc, ElementNode, Mark, Node, TextNode } from '../types';
import { createTextNode } from '../types';
import { sanitizeUrl, sanitizeColor, sanitizeFontValue } from '../sanitize';

export interface ParseOptions {
  /** Whether to sanitize (default true). */
  sanitize?: boolean;
}

function getDOMParser(): typeof DOMParser {
  return DOMParser;
}

/** Parse an HTML string into a Doc. */
export function parseHTML(html: string, options: ParseOptions = {}): Doc {
  const { sanitize = true } = options;
  const parser = getDOMParser();
  const doc = new parser().parseFromString(`<div id="__editor_root__">${html}</div>`, 'text/html');
  const root = doc.getElementById('__editor_root__');
  if (!root) return { type: 'doc', children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }] };
  const children = parseChildren(root, doc);
  // Ensure at least one block
  if (children.length === 0) {
    children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
  }
  const result: Doc = { type: 'doc', children };
  return sanitize ? result : result; // sanitize happens in sanitizeDoc; caller decides
}

function parseChildren(parent: Element, doc: Document): ElementNode[] {
  const nodes: ElementNode[] = [];
  const children = Array.from(parent.childNodes);
  for (const child of children) {
    if (child.nodeType === 3 /* TEXT_NODE */) {
      const text = child.textContent ?? '';
      if (text.trim() === '' && isWhitespaceOnly(text)) continue;
      // Text directly under root: wrap in a paragraph
      nodes.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode(text)] });
      continue;
    }
    if (child.nodeType !== 1 /* ELEMENT_NODE */) continue;
    const el = child as Element;
    const parsed = parseElement(el, doc);
    if (parsed) {
      if (Array.isArray(parsed)) {
        for (const p of parsed) nodes.push(p);
      } else {
        nodes.push(parsed);
      }
    }
  }
  return nodes;
}

function isWhitespaceOnly(text: string): boolean {
  return /^\s*$/.test(text);
}

function parseElement(el: Element, doc: Document): ElementNode | ElementNode[] | null {
  const tag = el.tagName.toLowerCase();
  const style = el.getAttribute('style') ?? '';

  switch (tag) {
    case 'p':
      return parseParagraph(el, style);
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6': {
      const level = parseInt(tag.slice(1), 10);
      return parseHeading(el, level, style);
    }
    case 'blockquote':
      return parseBlockquote(el);
    case 'pre':
      return parseCodeBlock(el);
    case 'hr':
      return { type: 'horizontal_rule', attrs: {}, children: [] };
    case 'ul':
      return parseList(el, 'bullet');
    case 'ol':
      return parseList(el, 'numbered');
    case 'li':
      // Stray list item — wrap in a list
      return parseList(el.parentElement ?? el, 'bullet', [el]);
    case 'table':
      return parseTable(el);
    case 'img':
      return parseImage(el);
    case 'video':
      return parseMedia(el, 'video');
    case 'audio':
      return parseMedia(el, 'audio');
    case 'iframe':
      return parseMedia(el, 'embed');
    case 'div':
    case 'section':
    case 'article':
    case 'main':
    case 'header':
    case 'footer':
    case 'figure':
      // Unwrap: parse children as blocks
      return parseChildren(el, doc);
    case 'br':
      // Stray <br> — ignore
      return null;
    default:
      // Unknown block-level: unwrap children
      return parseChildren(el, doc);
  }
}

function parseParagraph(el: Element, style: string): ElementNode {
  const align = extractAlign(style) ?? extractAlignFromClass(el) ?? 'left';
  const indent = extractIndent(style) ?? 0;
  let children = parseInlineContent(el);
  // A paragraph containing only a <br> is an empty paragraph
  if (children.length === 1 && children[0].type === 'hard_break') {
    children = [];
  }
  return {
    type: 'paragraph',
    attrs: { align, indent },
    children,
  };
}

function parseHeading(el: Element, level: number, style: string): ElementNode {
  const align = extractAlign(style) ?? 'left';
  const children = parseInlineContent(el);
  return {
    type: 'heading',
    attrs: { level, align },
    children,
  };
}

function parseBlockquote(el: Element): ElementNode {
  const children: ElementNode[] = [];
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 3) {
      const text = child.textContent ?? '';
      if (text.trim()) children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode(text)] });
      continue;
    }
    if (child.nodeType !== 1) continue;
    const el2 = child as Element;
    const parsed = parseElement(el2, el.ownerDocument);
    if (parsed) {
      if (Array.isArray(parsed)) children.push(...parsed);
      else children.push(parsed);
    }
  }
  if (children.length === 0) children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
  return { type: 'blockquote', attrs: {}, children };
}

function parseCodeBlock(el: Element): ElementNode {
  // <pre><code class="language-x">...</code></pre>
  const codeEl = el.querySelector('code');
  const language = extractLanguage(codeEl ?? el);
  const text = (codeEl ?? el).textContent ?? '';
  return {
    type: 'code_block',
    attrs: { language },
    children: [createTextNode(text.replace(/^\n/, '').replace(/\n$/, ''))],
  };
}

function extractLanguage(el: Element): string {
  const className = el.getAttribute('class') ?? '';
  const match = /language-([a-zA-Z0-9_+-]+)/.exec(className);
  if (match) return match[1];
  const dataLang = el.getAttribute('data-language');
  if (dataLang) return dataLang;
  return 'plaintext';
}

function parseList(el: Element, listType: 'bullet' | 'numbered', items?: Element[]): ElementNode {
  const listEl = el;
  const itemEls = items ?? Array.from(listEl.children).filter((c) => c.tagName.toLowerCase() === 'li');
  // Detect task list: any <li> contains a checkbox input
  let isTask = false;
  for (const li of itemEls) {
    if (li.querySelector('input[type="checkbox"]')) { isTask = true; break; }
  }
  const effectiveType = isTask ? 'task' : listType;
  // Detect start number from <ol start="N">
  const start = listType === 'numbered' ? (parseInt(listEl.getAttribute('start') ?? '1', 10) || 1) : 1;
  const children: ElementNode[] = [];
  for (const li of itemEls) {
    children.push(parseListItem(li, effectiveType === 'task'));
  }
  return {
    type: 'list',
    attrs: { listType: effectiveType, start },
    children,
  };
}

function parseListItem(li: Element, isTask: boolean): ElementNode {
  // Extract checkbox state for task lists
  let checked = false;
  if (isTask) {
    const checkbox = li.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
    if (checkbox) checked = checkbox.checked || checkbox.hasAttribute('checked');
    // Remove checkbox from content
    const clone = li.cloneNode(true) as Element;
    const cb = clone.querySelector('input[type="checkbox"]');
    if (cb) cb.remove();
    // Parse remaining content
    const children = parseBlockContent(clone);
    if (children.length === 0) children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
    return { type: 'list_item', attrs: { checked }, children };
  }
  const children = parseBlockContent(li);
  if (children.length === 0) children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
  return { type: 'list_item', attrs: { checked: false }, children };
}

function parseBlockContent(el: Element): ElementNode[] {
  const nodes: ElementNode[] = [];
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 3) {
      const text = child.textContent ?? '';
      if (text.trim()) {
        nodes.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode(text)] });
      }
      continue;
    }
    if (child.nodeType !== 1) continue;
    const el2 = child as Element;
    const parsed = parseElement(el2, el.ownerDocument);
    if (parsed) {
      if (Array.isArray(parsed)) nodes.push(...parsed);
      else nodes.push(parsed);
    }
  }
  return nodes;
}

function parseTable(el: Element): ElementNode {
  const headerRow = el.querySelector('thead') !== null || el.querySelector('th') !== null;
  const headerColumn = false; // detected via cells
  const rows = Array.from(el.querySelectorAll('tr'));
  const colWidths = extractColWidths(el);
  const tableChildren: ElementNode[] = [];
  let colCount = 0;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const cells = Array.from(row.querySelectorAll('td, th'));
    colCount = Math.max(colCount, cells.length);
    const cellNodes: ElementNode[] = [];
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c];
      const isHeader = cell.tagName.toLowerCase() === 'th' || (headerRow && r === 0);
      const align = extractAlign(cell.getAttribute('style') ?? '') ?? 'left';
      const background = extractBackground(cell.getAttribute('style') ?? '');
      const colspan = parseInt(cell.getAttribute('colspan') ?? '1', 10) || 1;
      const rowspan = parseInt(cell.getAttribute('rowspan') ?? '1', 10) || 1;
      const children = parseBlockContent(cell);
      if (children.length === 0) children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
      cellNodes.push({
        type: 'table_cell',
        attrs: { align, background, colspan, rowspan, header: isHeader },
        children,
      });
    }
    tableChildren.push({ type: 'table_row', attrs: {}, children: cellNodes });
  }
  return {
    type: 'table',
    attrs: { headerRow, headerColumn, colWidths: colWidths.length ? colWidths : defaultColWidths(colCount) },
    children: tableChildren,
  };
}

function extractColWidths(el: Element): number[] {
  const widths: number[] = [];
  const colgroup = el.querySelector('colgroup');
  if (colgroup) {
    for (const col of Array.from(colgroup.children)) {
      const w = col.getAttribute('style') ?? '';
      const match = /width\s*:\s*([\d.]+)%/.exec(w);
      if (match) widths.push(parseFloat(match[1]));
    }
  }
  return widths;
}

function defaultColWidths(count: number): number[] {
  if (count <= 0) return [];
  const w = 100 / count;
  return Array.from({ length: count }, () => Math.round(w * 100) / 100);
}

function parseImage(el: Element): ElementNode | null {
  const src = sanitizeUrl(el.getAttribute('src') ?? '', { allowDataImages: true });
  if (!src) return null;
  const alt = el.getAttribute('alt') ?? '';
  const width = parseInt(el.getAttribute('width') ?? '0', 10) || 0;
  const height = parseInt(el.getAttribute('height') ?? '0', 10) || 0;
  const style = el.getAttribute('style') ?? '';
  const align = extractAlign(style) ?? 'center';
  // Caption: look for a following <figcaption>
  let caption = '';
  const figure = el.closest('figure');
  if (figure) {
    const figcaption = figure.querySelector('figcaption');
    if (figcaption) caption = figcaption.textContent?.trim() ?? '';
  }
  return {
    type: 'image',
    attrs: { src, alt, width, height, align, caption },
    children: [],
  };
}

function parseMedia(el: Element, mediaType: 'video' | 'audio' | 'embed'): ElementNode | null {
  const src = sanitizeUrl(el.getAttribute('src') ?? el.getAttribute('data-src') ?? '');
  if (!src) return null;
  const alt = el.getAttribute('alt') ?? el.getAttribute('title') ?? '';
  const width = parseInt(el.getAttribute('width') ?? '0', 10) || 0;
  const figure = el.closest('figure');
  let caption = '';
  if (figure) {
    const figcaption = figure.querySelector('figcaption');
    if (figcaption) caption = figcaption.textContent?.trim() ?? '';
  }
  return {
    type: 'media',
    attrs: { src, mediaType, alt, caption, width },
    children: [],
  };
}

/** Parse inline content (text + inline elements) from an element. */
export function parseInlineContent(el: Element): Node[] {
  const nodes: Node[] = [];
  const children = Array.from(el.childNodes);
  for (const child of children) {
    if (child.nodeType === 3) {
      const text = child.textContent ?? '';
      if (text) nodes.push(createTextNode(text));
      continue;
    }
    if (child.nodeType !== 1) continue;
    const el2 = child as Element;
    const parsed = parseInlineElement(el2);
    if (parsed) {
      if (Array.isArray(parsed)) nodes.push(...parsed);
      else nodes.push(parsed);
    }
  }
  // Merge adjacent text nodes with identical marks
  return mergeAdjacentTextNodes(nodes);
}

function parseInlineElement(el: Element): Node | Node[] | null {
  const tag = el.tagName.toLowerCase();
  const style = el.getAttribute('style') ?? '';

  switch (tag) {
    case 'br':
      return { type: 'hard_break', attrs: {}, children: [] } as ElementNode;
    case 'strong':
    case 'b':
      return applyMark(el, 'bold');
    case 'em':
    case 'i':
      return applyMark(el, 'italic');
    case 'u':
      return applyMark(el, 'underline');
    case 's':
    case 'strike':
    case 'del':
      return applyMark(el, 'strikethrough');
    case 'sup':
      return applyMark(el, 'superscript');
    case 'sub':
      return applyMark(el, 'subscript');
    case 'code':
      return applyMark(el, 'code');
    case 'mark':
      return applyMark(el, 'background', { value: extractBackground(style) || '#ffff00' });
    case 'a': {
      const href = sanitizeUrl(el.getAttribute('href') ?? '');
      if (!href) return parseInlineContent(el); // unwrap
      return applyMark(el, 'link', { href });
    }
    case 'font': {
      // <font color="...">
      const color = el.getAttribute('color');
      if (color) {
        const safe = sanitizeColor(color);
        if (safe) return applyMark(el, 'color', { value: safe });
      }
      const face = el.getAttribute('face');
      if (face) {
        const safe = sanitizeFontValue(face);
        if (safe) return applyMark(el, 'fontFamily', { value: safe });
      }
      return parseInlineContent(el);
    }
    case 'span': {
      const color = extractColor(style);
      const bg = extractBackground(style);
      const fontFamily = extractFontFamily(style);
      const fontSize = extractFontSize(style);
      const mark = buildMarkFromStyle(style);
      if (mark) return applyMark(el, mark.type, mark.attrs);
      if (color) return applyMark(el, 'color', { value: color });
      if (bg) return applyMark(el, 'background', { value: bg });
      if (fontFamily) return applyMark(el, 'fontFamily', { value: fontFamily });
      if (fontSize) return applyMark(el, 'fontSize', { value: fontSize });
      // Mention span
      if (el.classList.contains('mention') || el.getAttribute('data-mention')) {
        const name = el.getAttribute('data-name') ?? el.textContent?.trim() ?? '';
        const id = el.getAttribute('data-id') ?? '';
        const email = el.getAttribute('data-email') ?? '';
        return { type: 'mention', attrs: { name, id, email }, children: [] } as ElementNode;
      }
      return parseInlineContent(el);
    }
    case 'img':
      // Inline image: wrap as block image (block-level) — treat as block
      return parseImage(el);
    default:
      // Unknown inline: unwrap children
      return parseInlineContent(el);
  }
}

function buildMarkFromStyle(style: string): Mark | null {
  const color = extractColor(style);
  const bg = extractBackground(style);
  const fontFamily = extractFontFamily(style);
  const fontSize = extractFontSize(style);
  if (fontFamily) return { type: 'fontFamily', attrs: { value: fontFamily } };
  if (fontSize) return { type: 'fontSize', attrs: { value: fontSize } };
  if (bg) return { type: 'background', attrs: { value: bg } };
  if (color) return { type: 'color', attrs: { value: color } };
  return null;
}

function applyMark(el: Element, markType: string, attrs: Record<string, any> = {}): Node[] {
  const children = parseInlineContent(el);
  return children.map((child) => {
    if (child.type === 'text') {
      const textChild = child as TextNode;
      const marks = [...textChild.marks];
      // Replace existing same-type mark
      const filtered = marks.filter((m) => m.type !== markType);
      filtered.push({ type: markType, attrs: Object.keys(attrs).length ? attrs : undefined });
      return { ...textChild, marks: filtered } as TextNode;
    }
    // Non-text children (e.g. mention inside a mark): leave as-is
    return child;
  });
}

function mergeAdjacentTextNodes(nodes: Node[]): Node[] {
  const result: Node[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      const textNode = node as TextNode;
      const prev = result[result.length - 1];
      if (prev && prev.type === 'text') {
        const prevText = prev as TextNode;
        if (marksEqual(prevText.marks, textNode.marks)) {
          prevText.text += textNode.text;
          continue;
        }
      }
    }
    result.push(node);
  }
  return result;
}

function marksEqual(a: Mark[], b: Mark[]): boolean {
  if (a.length !== b.length) return false;
  const key = (m: Mark) => `${m.type}:${JSON.stringify(m.attrs ?? {})}`;
  const sortedA = a.map(key).sort();
  const sortedB = b.map(key).sort();
  return sortedA.every((v, i) => v === sortedB[i]);
}

function extractAlign(style: string): string | null {
  const match = /text-align\s*:\s*(left|center|right|justify)/i.exec(style);
  return match ? match[1].toLowerCase() : null;
}

function extractAlignFromClass(el: Element): string | null {
  const className = el.getAttribute('class') ?? '';
  const match = /align-(left|center|right|justify)/.exec(className);
  return match ? match[1] : null;
}

function extractIndent(style: string): number | null {
  const match = /text-indent\s*:\s*([\d.]+)(px|em|rem)/i.exec(style);
  if (match) {
    const n = parseFloat(match[1]);
    const unit = match[2].toLowerCase();
    if (unit === 'px') return Math.round(n / 24); // 24px ≈ 1 indent level
    if (unit === 'em') return Math.round(n);
    if (unit === 'rem') return Math.round(n);
  }
  return null;
}

function extractColor(style: string): string | null {
  const match = /(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(style);
  if (!match) return null;
  const safe = sanitizeColor(match[1].trim());
  return safe || null;
}

function extractBackground(style: string): string | null {
  const match = /background(?:-color)?\s*:\s*([^;]+)/i.exec(style);
  if (!match) return null;
  const value = match[1].trim();
  if (value.startsWith('url')) return null;
  const safe = sanitizeColor(value);
  return safe || null;
}

function extractFontFamily(style: string): string | null {
  const match = /font-family\s*:\s*([^;]+)/i.exec(style);
  if (!match) return null;
  const safe = sanitizeFontValue(match[1].trim().replace(/['"]/g, ''));
  return safe || null;
}

function extractFontSize(style: string): string | null {
  const match = /font-size\s*:\s*([^;]+)/i.exec(style);
  if (!match) return null;
  const value = match[1].trim();
  if (/^[\d.]+(px|em|rem|pt|%)$/i.test(value)) return value;
  return null;
}
