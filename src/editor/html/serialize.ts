/**
 * HTML serialization: convert the document model into a sanitized HTML string.
 */
import type { Doc, ElementNode, Mark, Node, TextNode } from '../types';
import { isTextNode } from '../types';
import { highlightCode } from '../syntax';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}

function serializeMarks(marks: Mark[]): string {
  // Simpler: wrap text in nested tags for the most common marks
  // We build a string of tags wrapping the text
  let html = '';
  for (const mark of marks) {
    if (mark.type === 'bold') html += '<strong>';
    else if (mark.type === 'italic') html += '<em>';
    else if (mark.type === 'underline') html += '<u>';
    else if (mark.type === 'strikethrough') html += '<s>';
    else if (mark.type === 'superscript') html += '<sup>';
    else if (mark.type === 'subscript') html += '<sub>';
    else if (mark.type === 'code') html += '<code>';
    else if (mark.type === 'link') {
      const href = mark.attrs?.href ?? '';
      if (href) html += `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">`;
    } else if (mark.type === 'color') {
      const value = mark.attrs?.value ?? '';
      if (value) html += `<span style="color:${escapeAttr(value)}">`;
    } else if (mark.type === 'background') {
      const value = mark.attrs?.value ?? '';
      if (value) html += `<mark style="background-color:${escapeAttr(value)}">`;
    } else if (mark.type === 'fontFamily') {
      const value = mark.attrs?.value ?? '';
      if (value) html += `<span style="font-family:${escapeAttr(value)}">`;
    } else if (mark.type === 'fontSize') {
      const value = mark.attrs?.value ?? '';
      if (value) html += `<span style="font-size:${escapeAttr(value)}">`;
    }
  }
  return html;
}

function closeMarks(marks: Mark[]): string {
  let html = '';
  for (let i = marks.length - 1; i >= 0; i--) {
    const mark = marks[i];
    if (mark.type === 'bold') html += '</strong>';
    else if (mark.type === 'italic') html += '</em>';
    else if (mark.type === 'underline') html += '</u>';
    else if (mark.type === 'strikethrough') html += '</s>';
    else if (mark.type === 'superscript') html += '</sup>';
    else if (mark.type === 'subscript') html += '</sub>';
    else if (mark.type === 'code') html += '</code>';
    else if (mark.type === 'link') html += '</a>';
    else if (mark.type === 'color') html += '</span>';
    else if (mark.type === 'background') html += '</mark>';
    else if (mark.type === 'fontFamily') html += '</span>';
    else if (mark.type === 'fontSize') html += '</span>';
  }
  return html;
}

function serializeTextNode(node: TextNode): string {
  const text = escapeHtml(node.text);
  return serializeMarks(node.marks) + text + closeMarks(node.marks);
}

function serializeInlineContent(children: Node[]): string {
  return children
    .map((child) => {
      if (isTextNode(child)) return serializeTextNode(child);
      if (child.type === 'hard_break') return '<br>';
      if (child.type === 'mention') {
        const name = escapeAttr(child.attrs?.name ?? '');
        const id = escapeAttr(child.attrs?.id ?? '');
        const email = escapeAttr(child.attrs?.email ?? '');
        return `<span class="mention" data-name="${name}" data-id="${id}" data-email="${email}">@${escapeHtml(child.attrs?.name ?? '')}</span>`;
      }
      return '';
    })
    .join('');
}

function serializeParagraph(node: ElementNode): string {
  const align = node.attrs?.align ?? 'left';
  const indent = node.attrs?.indent ?? 0;
  const style = buildParagraphStyle(align, indent);
  const content = serializeInlineContent(node.children);
  // An empty paragraph needs a <br> to be focusable in the browser
  const inner = content || '<br>';
  return `<p${style ? ` style="${style}"` : ''}>${inner}</p>`;
}

function buildParagraphStyle(align: string, indent: number): string {
  const parts: string[] = [];
  if (align && align !== 'left') parts.push(`text-align:${align}`);
  if (indent > 0) parts.push(`padding-left:${indent * 24}px`);
  return parts.join(';');
}

function serializeHeading(node: ElementNode): string {
  const level = Math.min(6, Math.max(1, Number(node.attrs?.level) || 1));
  const align = node.attrs?.align ?? 'left';
  const style = align !== 'left' ? ` style="text-align:${align}"` : '';
  return `<h${level}${style}>${serializeInlineContent(node.children)}</h${level}>`;
}

function serializeBlockquote(node: ElementNode): string {
  return `<blockquote>${serializeBlocks(node.children)}</blockquote>`;
}

function serializeCodeBlock(node: ElementNode): string {
  const language = node.attrs?.language ?? 'plaintext';
  const text = node.children.map((c) => (isTextNode(c) ? c.text : '')).join('');
  const content = highlightCode(text, language);
  return `<pre><code class="language-${escapeAttr(language)}">${content}</code></pre>`;
}

function serializeHorizontalRule(): string {
  return '<hr>';
}

function serializeList(node: ElementNode): string {
  const listType = node.attrs?.listType ?? 'bullet';
  const start = Number(node.attrs?.start) || 1;
  const tag = listType === 'numbered' ? 'ol' : 'ul';
  const startAttr = listType === 'numbered' && start !== 1 ? ` start="${start}"` : '';
  const items = node.children
    .filter((child) => child.type === 'list_item')
    .map((item) => serializeListItem(item as ElementNode, listType === 'task'))
    .join('');
  return `<${tag}${startAttr}>${items}</${tag}>`;
}

function serializeListItem(node: ElementNode, isTask: boolean): string {
  const inner = serializeBlocks(node.children);
  if (isTask) {
    const checked = node.attrs?.checked ? ' checked' : '';
    const checkbox = `<input type="checkbox"${checked} class="rte-task-checkbox">`;
    return `<li>${checkbox}${inner}</li>`;
  }
  return `<li>${inner}</li>`;
}

function serializeTable(node: ElementNode): string {
  const headerRow = node.attrs?.headerRow !== false;
  const headerColumn = Boolean(node.attrs?.headerColumn);
  const colWidths: number[] = Array.isArray(node.attrs?.colWidths) ? node.attrs.colWidths : [];
  const rows = node.children.filter((child) => child.type === 'table_row') as ElementNode[];
  let colgroup = '';
  if (colWidths.length > 0) {
    const cols = colWidths.map((w) => `<col style="width:${Number(w) || 0}%">`).join('');
    colgroup = `<colgroup>${cols}</colgroup>`;
  }
  const rowsHtml = rows
    .map((row, r) => {
      const cells = row.children.filter((child) => child.type === 'table_cell') as ElementNode[];
      const cellsHtml = cells
        .map((cell, c) => {
          const isHeader = (headerRow && r === 0) || (headerColumn && c === 0) || cell.attrs?.header;
          const tag = isHeader ? 'th' : 'td';
          const align = cell.attrs?.align ?? 'left';
          const background = cell.attrs?.background ?? '';
          const colspan = Number(cell.attrs?.colspan) || 1;
          const rowspan = Number(cell.attrs?.rowspan) || 1;
          const style = buildCellStyle(align, background);
          const colspanAttr = colspan > 1 ? ` colspan="${colspan}"` : '';
          const rowspanAttr = rowspan > 1 ? ` rowspan="${rowspan}"` : '';
          const content = serializeBlocks(cell.children);
          return `<${tag}${colspanAttr}${rowspanAttr}${style ? ` style="${style}"` : ''}>${content}</${tag}>`;
        })
        .join('');
      return `<tr>${cellsHtml}</tr>`;
    })
    .join('');
  return `<table>${colgroup}${rowsHtml}</table>`;
}

function buildCellStyle(align: string, background: string): string {
  const parts: string[] = [];
  if (align && align !== 'left') parts.push(`text-align:${align}`);
  if (background) parts.push(`background-color:${background}`);
  return parts.join(';');
}

function serializeImage(node: ElementNode): string {
  const src = node.attrs?.src ?? '';
  if (!src) return '';
  const alt = escapeAttr(node.attrs?.alt ?? '');
  const width = Number(node.attrs?.width) || 0;
  const height = Number(node.attrs?.height) || 0;
  const align = node.attrs?.align ?? 'center';
  const caption = node.attrs?.caption ?? '';
  const widthAttr = width > 0 ? ` width="${width}"` : '';
  const heightAttr = height > 0 ? ` height="${height}"` : '';
  const style = align !== 'center' ? ` style="text-align:${align}"` : '';
  const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
  return `<figure${style}><img src="${escapeAttr(src)}" alt="${alt}"${widthAttr}${heightAttr}>${captionHtml}</figure>`;
}

function serializeMedia(node: ElementNode): string {
  const src = node.attrs?.src ?? '';
  if (!src) return '';
  const mediaType = node.attrs?.mediaType ?? 'video';
  const alt = escapeAttr(node.attrs?.alt ?? '');
  const caption = node.attrs?.caption ?? '';
  const width = Number(node.attrs?.width) || 0;
  const widthAttr = width > 0 ? ` width="${width}"` : '';
  const captionHtml = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : '';
  let media = '';
  if (mediaType === 'video') {
    media = `<video controls${widthAttr}><source src="${escapeAttr(src)}"></video>`;
  } else if (mediaType === 'audio') {
    media = `<audio controls${widthAttr}><source src="${escapeAttr(src)}"></audio>`;
  } else {
    media = `<iframe src="${escapeAttr(src)}" title="${alt}"${widthAttr} frameborder="0" allowfullscreen></iframe>`;
  }
  return `<figure>${media}${captionHtml}</figure>`;
}

function serializeBlocks(children: Node[]): string {
  return children
    .map((child) => {
      if (isTextNode(child)) return `<p>${serializeTextNode(child)}</p>`;
      if (child.type === 'paragraph') return serializeParagraph(child as ElementNode);
      if (child.type === 'heading') return serializeHeading(child as ElementNode);
      if (child.type === 'blockquote') return serializeBlockquote(child as ElementNode);
      if (child.type === 'code_block') return serializeCodeBlock(child as ElementNode);
      if (child.type === 'horizontal_rule') return serializeHorizontalRule();
      if (child.type === 'list') return serializeList(child as ElementNode);
      if (child.type === 'table') return serializeTable(child as ElementNode);
      if (child.type === 'image') return serializeImage(child as ElementNode);
      if (child.type === 'media') return serializeMedia(child as ElementNode);
      return '';
    })
    .join('');
}

/** Serialize a document to HTML. */
export function serializeHTML(doc: Doc): string {
  return serializeBlocks(doc.children);
}
