/**
 * Commands.
 *
 * Each command is a pure function: (doc, selection) => { doc, selection }.
 * The editor wraps commands in transactions so they can be undone.
 */
import type { Doc, ElementNode, Mark, Node, Position, Selection, TextNode } from './types';
import { isTextNode, createTextNode } from './types';
import { cloneDoc, getNodeAt, findTable, findCell, findListItem, selectionToRange, positionEqual, arraysEqual } from './model';
import { collapsedSelection, selectionFromRange, endOfBlock, startOfBlock } from './selection';
import { sanitizeUrl, sanitizeColor } from './sanitize';

export interface CommandContext {
  doc: Doc;
  selection: Selection;
}

export interface CommandResult {
  doc: Doc;
  selection: Selection;
}

export type Command = (ctx: CommandContext) => CommandResult;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Compare two positions with full path/offset semantics.
 * A position is (path, offset) where path identifies the parent node and
 * offset is a child index (element parent) or a char offset (text parent).
 */
function positionComparePaths(a: Position, b: Position): number {
  const minLen = Math.min(a.path.length, b.path.length);
  for (let i = 0; i < minLen; i++) {
    if (a.path[i] !== b.path[i]) return a.path[i] - b.path[i];
  }
  if (a.path.length < b.path.length) {
    // b is deeper: a.offset is the child index at the shared level;
    // b.path[minLen] is the child index of b's parent in that level.
    return a.offset - b.path[minLen];
  }
  if (a.path.length > b.path.length) {
    // a is deeper: b.offset is the child index at the shared level;
    // a.path[minLen] is the child index of a's parent in that level.
    return a.path[minLen] - b.offset;
  }
  return a.offset - b.offset;
}

function textNodesInRange(doc: Doc, selection: Selection): { path: number[]; node: TextNode }[] {
  const { start, end } = selectionToRange(selection);
  const result: { path: number[]; node: TextNode }[] = [];
  const visit = (node: any, path: number[]) => {
    if (isTextNode(node)) {
      // The text node spans from "before the node" to "after the node".
      const parentPath = path.slice(0, -1);
      const index = path[path.length - 1];
      const nodeStart: Position = { path: parentPath, offset: index };
      const nodeEnd: Position = { path: parentPath, offset: index + 1 };
      if (positionComparePaths(nodeStart, end) <= 0 && positionComparePaths(nodeEnd, start) >= 0) {
        result.push({ path, node });
      }
      return;
    }
    for (let i = 0; i < (node.children ?? []).length; i++) {
      visit(node.children[i], [...path, i]);
    }
  };
  for (let i = 0; i < doc.children.length; i++) visit(doc.children[i], [i]);
  return result;
}

/** Find the innermost block-level node containing the position. */
function findBlockPath(doc: Doc, position: Position): number[] | undefined {
  let found: number[] | undefined;
  const BLOCK_TYPES = ['paragraph', 'heading', 'blockquote', 'code_block', 'list', 'table', 'image', 'media', 'horizontal_rule', 'list_item'];
  const visit = (node: any, path: number[]) => {
    if (isTextNode(node)) return;
    if (BLOCK_TYPES.includes(node.type)) {
      if (position.path.length >= path.length && arraysEqual(position.path.slice(0, path.length), path)) {
        found = [...path];
      }
    }
    for (let i = 0; i < (node.children ?? []).length; i++) {
      visit(node.children[i], [...path, i]);
    }
  };
  for (let i = 0; i < doc.children.length; i++) visit(doc.children[i], [i]);
  return found;
}

function getSelectionBlockPath(doc: Doc, selection: Selection): number[] | undefined {
  const { start } = selectionToRange(selection);
  return findBlockPath(doc, start);
}

function inlineContentToText(block: ElementNode): string {
  const parts: string[] = [];
  for (const child of block.children) {
    if (isTextNode(child)) parts.push(child.text);
    else if (child.type === 'hard_break') parts.push('\n');
    else if (child.type === 'mention') parts.push(`@${child.attrs?.name ?? ''}`);
  }
  return parts.join('');
}

function toggleMarkOnMarks(marks: Mark[], markType: string, attrs: Record<string, any>): Mark[] {
  const existing = marks.find((m) => m.type === markType);
  if (existing) {
    return marks.filter((m) => m.type !== markType);
  }
  return [...marks, { type: markType, attrs: Object.keys(attrs).length ? { ...attrs } : undefined }];
}

function setMarkOnMarks(marks: Mark[], markType: string, attrs: Record<string, any>): Mark[] {
  const filtered = marks.filter((m) => m.type !== markType);
  if (Object.keys(attrs).length === 0) return filtered;
  return [...filtered, { type: markType, attrs: { ...attrs } }];
}

// ---------------------------------------------------------------------------
// Inline formatting
// ---------------------------------------------------------------------------

/** Toggle a mark on the selection. If collapsed, applies to the caret text node. */
export function toggleMark(markType: string, attrs: Record<string, any> = {}): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    const { start, end } = selectionToRange(selection);
    const collapsed = positionEqual(start, end);

    if (collapsed) {
      const node = getNodeAt(newDoc, start.path);
      if (isTextNode(node)) {
        node.marks = toggleMarkOnMarks(node.marks, markType, attrs);
      } else {
        const parent = getNodeAt(newDoc, start.path) as ElementNode;
        if (parent && !isTextNode(parent)) {
          for (const child of parent.children) {
            if (isTextNode(child)) {
              child.marks = toggleMarkOnMarks(child.marks, markType, attrs);
              break;
            }
          }
        }
      }
      return { doc: newDoc, selection };
    }

    const textNodes = textNodesInRange(newDoc, selection);
    for (const { path } of textNodes) {
      const target = getNodeAt(newDoc, path) as TextNode;
      if (isTextNode(target)) {
        target.marks = toggleMarkOnMarks(target.marks, markType, attrs);
      }
    }
    return { doc: newDoc, selection };
  };
}

/** Set a mark with specific attrs (e.g. color). */
export function setMark(markType: string, attrs: Record<string, any>): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    const { start, end } = selectionToRange(selection);
    const collapsed = positionEqual(start, end);

    if (collapsed) {
      const node = getNodeAt(newDoc, start.path);
      if (isTextNode(node)) {
        node.marks = setMarkOnMarks(node.marks, markType, attrs);
      } else {
        const parent = getNodeAt(newDoc, start.path) as ElementNode;
        if (parent && !isTextNode(parent)) {
          for (const child of parent.children) {
            if (isTextNode(child)) {
              child.marks = setMarkOnMarks(child.marks, markType, attrs);
              break;
            }
          }
        }
      }
      return { doc: newDoc, selection };
    }

    const textNodes = textNodesInRange(newDoc, selection);
    for (const { path } of textNodes) {
      const target = getNodeAt(newDoc, path) as TextNode;
      if (isTextNode(target)) {
        target.marks = setMarkOnMarks(target.marks, markType, attrs);
      }
    }
    return { doc: newDoc, selection };
  };
}

/** Remove all marks from the selection. */
export function clearFormatting(): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    const { start, end } = selectionToRange(selection);
    const collapsed = positionEqual(start, end);

    if (collapsed) {
      const node = getNodeAt(newDoc, start.path);
      if (isTextNode(node)) {
        node.marks = [];
      } else {
        const parent = getNodeAt(newDoc, start.path) as ElementNode;
        if (parent && !isTextNode(parent)) {
          for (const child of parent.children) {
            if (isTextNode(child)) { child.marks = []; break; }
          }
        }
      }
      return { doc: newDoc, selection };
    }

    const textNodes = textNodesInRange(newDoc, selection);
    for (const { path } of textNodes) {
      const target = getNodeAt(newDoc, path) as TextNode;
      if (isTextNode(target)) target.marks = [];
    }
    return { doc: newDoc, selection };
  };
}

/** Set text alignment on the block at the selection. */
export function setAlignment(align: string): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };
    if (block.type === 'paragraph' || block.type === 'heading') {
      block.attrs = { ...block.attrs, align };
    }
    return { doc: newDoc, selection };
  };
}

/** Set indent on the block at the selection. */
export function setIndent(indent: number): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };
    if (block.type === 'paragraph') {
      block.attrs = { ...block.attrs, indent: Math.max(0, Math.min(8, indent)) };
    }
    return { doc: newDoc, selection };
  };
}

export function indent(): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    // If inside a list item, indent by wrapping in a nested list
    const found = findListItem(doc, selection.anchor);
    if (found) {
      const item = getNodeAt(newDoc, found.itemPath) as ElementNode;
      if (item && !isTextNode(item)) {
        // Wrap the item's content in a nested list
        const nestedList: ElementNode = {
          type: 'list',
          attrs: { listType: 'bullet', start: 1 },
          children: [{
            type: 'list_item',
            attrs: { checked: false },
            children: item.children.length > 0 ? item.children : [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
          }],
        };
        item.children = [nestedList];
        return { doc: newDoc, selection };
      }
    }
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };
    if (block.type === 'paragraph') {
      const current = Number(block.attrs?.indent) || 0;
      block.attrs = { ...block.attrs, indent: Math.min(8, current + 1) };
    }
    return { doc: newDoc, selection };
  };
}

export function outdent(): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    // If inside a nested list item, unwrap to the parent list level
    const found = findListItem(doc, selection.anchor);
    if (found) {
      const item = getNodeAt(newDoc, found.itemPath) as ElementNode;
      if (item && !isTextNode(item)) {
        // Check if the item contains a nested list
        const nestedIndex = item.children.findIndex((c) => c.type === 'list');
        if (nestedIndex >= 0) {
          const nestedList = item.children[nestedIndex] as ElementNode;
          // Unwrap: replace the nested list with its items' content
          const unwrapped: ElementNode[] = [];
          for (const nestedItem of nestedList.children) {
            if (nestedItem.type === 'list_item') {
              const ni = nestedItem as ElementNode;
              for (const child of ni.children) {
                if (!isTextNode(child)) unwrapped.push(child as ElementNode);
              }
            }
          }
          item.children = unwrapped.length > 0 ? unwrapped : [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }];
          return { doc: newDoc, selection };
        }
      }
    }
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };
    if (block.type === 'paragraph') {
      const current = Number(block.attrs?.indent) || 0;
      block.attrs = { ...block.attrs, indent: Math.max(0, current - 1) };
    }
    return { doc: newDoc, selection };
  };
}

// ---------------------------------------------------------------------------
// Block formatting
// ---------------------------------------------------------------------------

/** Set the block type of the block at the selection. */
export function setBlockType(type: string, attrs: Record<string, any> = {}): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };

    if (type === 'paragraph') {
      block.type = 'paragraph';
      block.attrs = { align: block.attrs?.align ?? 'left', indent: block.attrs?.indent ?? 0 };
    } else if (type === 'heading') {
      block.type = 'heading';
      block.attrs = { level: attrs.level ?? 1, align: block.attrs?.align ?? 'left' };
    } else if (type === 'blockquote') {
      const newBlockquote: ElementNode = {
        type: 'blockquote',
        attrs: {},
        children: [block],
      };
      const parent = getNodeAt(newDoc, blockPath.slice(0, -1)) as ElementNode;
      const index = blockPath[blockPath.length - 1];
      if (parent && !isTextNode(parent)) {
        parent.children[index] = newBlockquote;
      }
    } else if (type === 'code_block') {
      const text = inlineContentToText(block);
      block.type = 'code_block';
      block.attrs = { language: attrs.language ?? 'plaintext' };
      block.children = text ? [createTextNode(text)] : [];
    }
    return { doc: newDoc, selection: collapsedSelection({ path: blockPath, offset: 0 }) };
  };
}

/** Insert a horizontal rule after the current block. */
export function insertHorizontalRule(): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    const newDoc = cloneDoc(doc);
    if (!blockPath) {
      newDoc.children.push({ type: 'horizontal_rule', attrs: {}, children: [] });
      return { doc: newDoc, selection: collapsedSelection({ path: [newDoc.children.length - 1], offset: 0 }) };
    }
    const topIndex = blockPath[0];
    newDoc.children.splice(topIndex + 1, 0, { type: 'horizontal_rule', attrs: {}, children: [] });
    return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1], offset: 0 }) };
  };
}

/** Wrap the current block in a list. */
export function insertList(listType: 'bullet' | 'numbered' | 'task' = 'bullet'): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };

    if (block.type === 'list_item') {
      const listPath = blockPath.slice(0, -1);
      const list = getNodeAt(newDoc, listPath) as ElementNode;
      if (list && list.type === 'list') {
        list.attrs = { ...list.attrs, listType };
      }
      return { doc: newDoc, selection };
    }

    const listItem: ElementNode = {
      type: 'list_item',
      attrs: { checked: false },
      children: [block],
    };
    const list: ElementNode = {
      type: 'list',
      attrs: { listType, start: 1 },
      children: [listItem],
    };
    const parent = getNodeAt(newDoc, blockPath.slice(0, -1)) as ElementNode;
    const index = blockPath[blockPath.length - 1];
    if (parent && !isTextNode(parent)) {
      parent.children[index] = list;
    }
    return { doc: newDoc, selection: collapsedSelection({ path: [...blockPath.slice(0, -1), index, 0, 0], offset: 0 }) };
  };
}

/** Remove the list wrapper around the current block. */
export function removeList(): Command {
  return ({ doc, selection }) => {
    const found = findListItem(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const listItem = getNodeAt(newDoc, found.itemPath) as ElementNode;
    const parent = getNodeAt(newDoc, found.listPath.slice(0, -1)) as ElementNode;
    const listIndex = found.listPath[found.listPath.length - 1];
    const replacement = listItem.children;
    if (parent && !isTextNode(parent)) {
      parent.children.splice(listIndex, 1, ...replacement);
    }
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.listPath.slice(0, -1), listIndex], offset: 0 }) };
  };
}

/** Toggle a task checkbox on the current list item. */
export function toggleTask(): Command {
  return ({ doc, selection }) => {
    const found = findListItem(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const item = getNodeAt(newDoc, found.itemPath) as ElementNode;
    if (!item || isTextNode(item)) return { doc, selection };
    item.attrs = { ...item.attrs, checked: !item.attrs?.checked };
    return { doc: newDoc, selection };
  };
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

/** Insert or update a link on the selection. */
export function insertLink(href: string): Command {
  return ({ doc, selection }) => {
    const safe = sanitizeUrl(href);
    if (!safe) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const { start, end } = selectionToRange(selection);
    const collapsed = positionEqual(start, end);

    if (collapsed) {
      const node = getNodeAt(newDoc, start.path);
      if (isTextNode(node)) {
        node.marks = [...node.marks.filter((m) => m.type !== 'link'), { type: 'link', attrs: { href: safe } }];
      } else {
        const parent = getNodeAt(newDoc, start.path) as ElementNode;
        if (parent && !isTextNode(parent)) {
          const newText = createTextNode('link', [{ type: 'link', attrs: { href: safe } }]);
          parent.children.splice(start.offset, 0, newText);
        }
      }
      return { doc: newDoc, selection };
    }

    const textNodes = textNodesInRange(newDoc, selection);
    for (const { path } of textNodes) {
      const target = getNodeAt(newDoc, path) as TextNode;
      if (isTextNode(target)) {
        target.marks = [...target.marks.filter((m) => m.type !== 'link'), { type: 'link', attrs: { href: safe } }];
      }
    }
    return { doc: newDoc, selection };
  };
}

/** Remove the link on the selection. */
export function removeLink(): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    const { start, end } = selectionToRange(selection);
    const collapsed = positionEqual(start, end);

    if (collapsed) {
      const node = getNodeAt(newDoc, start.path);
      if (isTextNode(node)) {
        node.marks = node.marks.filter((m) => m.type !== 'link');
      } else {
        const parent = getNodeAt(newDoc, start.path) as ElementNode;
        if (parent && !isTextNode(parent)) {
          for (const child of parent.children) {
            if (isTextNode(child)) { child.marks = child.marks.filter((m) => m.type !== 'link'); break; }
          }
        }
      }
      return { doc: newDoc, selection };
    }

    const textNodes = textNodesInRange(newDoc, selection);
    for (const { path } of textNodes) {
      const target = getNodeAt(newDoc, path) as TextNode;
      if (isTextNode(target)) {
        target.marks = target.marks.filter((m) => m.type !== 'link');
      }
    }
    return { doc: newDoc, selection };
  };
}

// ---------------------------------------------------------------------------
// Images and media
// ---------------------------------------------------------------------------

/** Insert an image at the selection. */
export function insertImage(src: string, attrs: Record<string, any> = {}): Command {
  return ({ doc, selection }) => {
    const safe = sanitizeUrl(src, { allowDataImages: true });
    if (!safe) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const blockPath = getSelectionBlockPath(doc, selection);
    const image: ElementNode = {
      type: 'image',
      attrs: {
        src: safe,
        alt: attrs.alt ?? '',
        width: attrs.width ?? 0,
        height: attrs.height ?? 0,
        align: attrs.align ?? 'center',
        caption: attrs.caption ?? '',
      },
      children: [],
    };
    if (blockPath) {
      const topIndex = blockPath[0];
      newDoc.children.splice(topIndex + 1, 0, image);
      return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1], offset: 0 }) };
    }
    newDoc.children.push(image);
    return { doc: newDoc, selection: collapsedSelection({ path: [newDoc.children.length - 1], offset: 0 }) };
  };
}

/** Insert a media element at the selection. */
export function insertMedia(src: string, mediaType: 'video' | 'audio' | 'embed' = 'video', attrs: Record<string, any> = {}): Command {
  return ({ doc, selection }) => {
    const safe = sanitizeUrl(src);
    if (!safe) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const blockPath = getSelectionBlockPath(doc, selection);
    const media: ElementNode = {
      type: 'media',
      attrs: {
        src: safe,
        mediaType,
        alt: attrs.alt ?? '',
        caption: attrs.caption ?? '',
        width: attrs.width ?? 0,
      },
      children: [],
    };
    if (blockPath) {
      const topIndex = blockPath[0];
      newDoc.children.splice(topIndex + 1, 0, media);
      return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1], offset: 0 }) };
    }
    newDoc.children.push(media);
    return { doc: newDoc, selection: collapsedSelection({ path: [newDoc.children.length - 1], offset: 0 }) };
  };
}

/** Update an image's attributes (e.g. width, align, caption). */
export function updateImage(attrs: Record<string, any>): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };
    if (block.type === 'image') {
      block.attrs = { ...block.attrs, ...attrs };
    }
    return { doc: newDoc, selection };
  };
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

/** Insert a table at the selection. */
export function insertTable(rows: number, cols: number): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    const blockPath = getSelectionBlockPath(doc, selection);
    const table = buildTable(rows, cols);
    if (blockPath) {
      const topIndex = blockPath[0];
      newDoc.children.splice(topIndex + 1, 0, table);
      return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1, 0, 0, 0], offset: 0 }) };
    }
    newDoc.children.push(table);
    return { doc: newDoc, selection: collapsedSelection({ path: [newDoc.children.length - 1, 0, 0, 0], offset: 0 }) };
  };
}

function buildTable(rows: number, cols: number): ElementNode {
  const colWidths = Array.from({ length: cols }, () => Math.round((100 / cols) * 100) / 100);
  const tableChildren: ElementNode[] = [];
  for (let r = 0; r < rows; r++) {
    const cellChildren: ElementNode[] = [];
    for (let c = 0; c < cols; c++) {
      cellChildren.push({
        type: 'table_cell',
        attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: r === 0 },
        children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
      });
    }
    tableChildren.push({ type: 'table_row', attrs: {}, children: cellChildren });
  }
  return {
    type: 'table',
    attrs: { headerRow: true, headerColumn: false, colWidths },
    children: tableChildren,
  };
}

/** Add a row after the current row. */
export function addTableRowAfter(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const rowIndex = found.cellPath[found.cellPath.length - 2];
    const row = table.children[rowIndex] as ElementNode;
    const colCount = row.children.length;
    const newRow: ElementNode = {
      type: 'table_row',
      attrs: {},
      children: Array.from({ length: colCount }, () => ({
        type: 'table_cell',
        attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: false },
        children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
      })),
    };
    table.children.splice(rowIndex + 1, 0, newRow);
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, rowIndex + 1, 0, 0], offset: 0 }) };
  };
}

/** Add a row before the current row. */
export function addTableRowBefore(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const rowIndex = found.cellPath[found.cellPath.length - 2];
    const row = table.children[rowIndex] as ElementNode;
    const colCount = row.children.length;
    const newRow: ElementNode = {
      type: 'table_row',
      attrs: {},
      children: Array.from({ length: colCount }, () => ({
        type: 'table_cell',
        attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: false },
        children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
      })),
    };
    table.children.splice(rowIndex, 0, newRow);
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, rowIndex, 0, 0], offset: 0 }) };
  };
}

/** Remove the current row. */
export function removeTableRow(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const rowIndex = found.cellPath[found.cellPath.length - 2];
    if (table.children.length <= 1) return { doc, selection };
    table.children.splice(rowIndex, 1);
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, Math.max(0, rowIndex - 1), 0, 0], offset: 0 }) };
  };
}

/** Add a column after the current column. */
export function addTableColumnAfter(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const colIndex = found.cellPath[found.cellPath.length - 1];
    for (const row of table.children as ElementNode[]) {
      const cells = row.children as ElementNode[];
      cells.splice(colIndex + 1, 0, {
        type: 'table_cell',
        attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: false },
        children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
      });
    }
    const colWidths = Array.isArray(table.attrs?.colWidths) ? [...table.attrs.colWidths] : [];
    colWidths.splice(colIndex + 1, 0, 100 / (colWidths.length + 1));
    table.attrs = { ...table.attrs, colWidths };
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, 0, colIndex + 1, 0], offset: 0 }) };
  };
}

/** Add a column before the current column. */
export function addTableColumnBefore(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const colIndex = found.cellPath[found.cellPath.length - 1];
    for (const row of table.children as ElementNode[]) {
      const cells = row.children as ElementNode[];
      cells.splice(colIndex, 0, {
        type: 'table_cell',
        attrs: { align: 'left', background: '', colspan: 1, rowspan: 1, header: false },
        children: [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
      });
    }
    const colWidths = Array.isArray(table.attrs?.colWidths) ? [...table.attrs.colWidths] : [];
    colWidths.splice(colIndex, 0, 100 / (colWidths.length + 1));
    table.attrs = { ...table.attrs, colWidths };
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, 0, colIndex, 0], offset: 0 }) };
  };
}

/** Remove the current column. */
export function removeTableColumn(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const colIndex = found.cellPath[found.cellPath.length - 1];
    const firstRow = table.children[0] as ElementNode;
    if (!firstRow || firstRow.children.length <= 1) return { doc, selection };
    for (const row of table.children as ElementNode[]) {
      const cells = row.children as ElementNode[];
      cells.splice(colIndex, 1);
    }
    const colWidths = Array.isArray(table.attrs?.colWidths) ? [...table.attrs.colWidths] : [];
    colWidths.splice(colIndex, 1);
    table.attrs = { ...table.attrs, colWidths };
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, 0, Math.max(0, colIndex - 1), 0], offset: 0 }) };
  };
}

/** Merge the current cell with the next one. */
export function mergeTableCells(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const rowIndex = found.cellPath[found.cellPath.length - 2];
    const colIndex = found.cellPath[found.cellPath.length - 1];
    const row = table.children[rowIndex] as ElementNode;
    const cells = row.children as ElementNode[];
    if (colIndex + 1 >= cells.length) return { doc, selection };
    const current = cells[colIndex];
    const next = cells[colIndex + 1];
    const mergedChildren = [...current.children, ...next.children];
    current.children = mergedChildren;
    current.attrs = { ...current.attrs, colspan: (Number(current.attrs?.colspan) || 1) + (Number(next.attrs?.colspan) || 1) };
    cells.splice(colIndex + 1, 1);
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, rowIndex, colIndex, 0], offset: 0 }) };
  };
}

/** Split the current cell into two. */
export function splitTableCells(): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const rowIndex = found.cellPath[found.cellPath.length - 2];
    const colIndex = found.cellPath[found.cellPath.length - 1];
    const row = table.children[rowIndex] as ElementNode;
    const cells = row.children as ElementNode[];
    const current = cells[colIndex];
    if (!current) return { doc, selection };
    const colspan = Number(current.attrs?.colspan) || 1;
    if (colspan <= 1) return { doc, selection };
    current.attrs = { ...current.attrs, colspan: 1 };
    const children = current.children;
    const half = Math.ceil(children.length / 2);
    const firstHalf = children.slice(0, half);
    const secondHalf = children.slice(half);
    current.children = firstHalf.length ? firstHalf : [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }];
    const newCell: ElementNode = {
      type: 'table_cell',
      attrs: { align: current.attrs?.align ?? 'left', background: current.attrs?.background ?? '', colspan: 1, rowspan: 1, header: current.attrs?.header ?? false },
      children: secondHalf.length ? secondHalf : [{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }],
    };
    cells.splice(colIndex + 1, 0, newCell);
    return { doc: newDoc, selection: collapsedSelection({ path: [...found.tablePath, rowIndex, colIndex, 0], offset: 0 }) };
  };
}

/** Toggle header row on the table. */
export function toggleHeaderRow(): Command {
  return ({ doc, selection }) => {
    const found = findTable(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const newHeaderRow = !table.attrs?.headerRow;
    table.attrs = { ...table.attrs, headerRow: newHeaderRow };
    const firstRow = table.children[0] as ElementNode;
    if (firstRow) {
      for (const cell of firstRow.children as ElementNode[]) {
        cell.attrs = { ...cell.attrs, header: newHeaderRow };
      }
    }
    return { doc: newDoc, selection };
  };
}

/** Toggle header column on the table. */
export function toggleHeaderColumn(): Command {
  return ({ doc, selection }) => {
    const found = findTable(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const newHeaderColumn = !table.attrs?.headerColumn;
    table.attrs = { ...table.attrs, headerColumn: newHeaderColumn };
    for (const row of table.children as ElementNode[]) {
      const firstCell = row.children[0] as ElementNode;
      if (firstCell) {
        firstCell.attrs = { ...firstCell.attrs, header: newHeaderColumn };
      }
    }
    return { doc: newDoc, selection };
  };
}

/** Set cell alignment on the current cell. */
export function setCellAlign(align: string): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const cell = getNodeAt(newDoc, found.cellPath) as ElementNode;
    if (!cell || isTextNode(cell)) return { doc, selection };
    cell.attrs = { ...cell.attrs, align };
    return { doc: newDoc, selection };
  };
}

/** Set cell background on the current cell. */
export function setCellBackground(color: string): Command {
  return ({ doc, selection }) => {
    const found = findCell(doc, selection.anchor);
    if (!found) return { doc, selection };
    const safe = sanitizeColor(color);
    const newDoc = cloneDoc(doc);
    const cell = getNodeAt(newDoc, found.cellPath) as ElementNode;
    if (!cell || isTextNode(cell)) return { doc, selection };
    cell.attrs = { ...cell.attrs, background: safe };
    return { doc: newDoc, selection };
  };
}

/** Resize a column (set width in percent). */
export function resizeColumn(colIndex: number, width: number): Command {
  return ({ doc, selection }) => {
    const found = findTable(doc, selection.anchor);
    if (!found) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, found.tablePath) as ElementNode;
    const colWidths = Array.isArray(table.attrs?.colWidths) ? [...table.attrs.colWidths] : [];
    if (colIndex < 0 || colIndex >= colWidths.length) return { doc, selection };
    colWidths[colIndex] = Math.max(5, Math.min(95, width));
    const total = colWidths.reduce((a, b) => a + b, 0);
    const normalized = colWidths.map((w) => Math.round((w / total) * 10000) / 100);
    table.attrs = { ...table.attrs, colWidths: normalized };
    return { doc: newDoc, selection };
  };
}

// ---------------------------------------------------------------------------
// Mentions
// ---------------------------------------------------------------------------

/** Insert a mention at the selection. */
export function insertMention(name: string, id: string, email = ''): Command {
  return ({ doc, selection }) => {
    const newDoc = cloneDoc(doc);
    const { start } = selectionToRange(selection);
    const node = getNodeAt(newDoc, start.path);
    const mention: ElementNode = {
      type: 'mention',
      attrs: { name, id, email },
      children: [],
    };
    if (isTextNode(node)) {
      const parent = getNodeAt(newDoc, start.path.slice(0, -1)) as ElementNode;
      if (parent && !isTextNode(parent)) {
        const textIndex = parent.children.indexOf(node);
        parent.children.splice(textIndex, 0, mention);
      }
    } else {
      const parent = getNodeAt(newDoc, start.path) as ElementNode;
      if (parent && !isTextNode(parent)) {
        parent.children.splice(start.offset, 0, mention);
      }
    }
    return { doc: newDoc, selection };
  };
}

// ---------------------------------------------------------------------------
// Document-level
// ---------------------------------------------------------------------------

/** Select all text in the document. */
export function selectAll(): Command {
  return ({ doc }) => {
    if (doc.children.length === 0) return { doc, selection: collapsedSelection({ path: [], offset: 0 }) };
    const start = startOfBlock(doc, [0]);
    const end = endOfBlock(doc, [doc.children.length - 1]);
    return { doc, selection: selectionFromRange(start, end) };
  };
}

/** Insert a paragraph after the current block. */
export function insertParagraphAfter(): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    const newDoc = cloneDoc(doc);
    if (!blockPath) {
      newDoc.children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
      return { doc: newDoc, selection: collapsedSelection({ path: [newDoc.children.length - 1], offset: 0 }) };
    }
    const topIndex = blockPath[0];
    newDoc.children.splice(topIndex + 1, 0, { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
    return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1], offset: 0 }) };
  };
}

/** Remove the current block. */
export function removeBlock(): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const topIndex = blockPath[0];
    if (newDoc.children.length <= 1) {
      newDoc.children[0] = { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] };
      return { doc: newDoc, selection: collapsedSelection({ path: [0], offset: 0 }) };
    }
    newDoc.children.splice(topIndex, 1);
    return { doc: newDoc, selection: collapsedSelection({ path: [Math.max(0, topIndex - 1)], offset: 0 }) };
  };
}

/** Split the current block at the selection. */
export function splitBlock(): Command {
  return ({ doc, selection }) => {
    const blockPath = getSelectionBlockPath(doc, selection);
    if (!blockPath) return { doc, selection };
    const newDoc = cloneDoc(doc);
    const block = getNodeAt(newDoc, blockPath) as ElementNode;
    if (!block || isTextNode(block)) return { doc, selection };
    if (block.type === 'horizontal_rule') return { doc, selection };

    const { start } = selectionToRange(selection);
    const topIndex = blockPath[0];

    // Find the text node containing the caret
    let targetIndex = -1;
    let targetNode: TextNode | undefined;
    for (let i = 0; i < block.children.length; i++) {
      const child = block.children[i];
      if (isTextNode(child)) {
        const childPath = [...blockPath, i];
        if (arraysEqual(childPath, start.path)) {
          targetIndex = i;
          targetNode = child;
          break;
        }
      }
    }

    if (!targetNode) {
      newDoc.children.splice(topIndex + 1, 0, { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
      return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1], offset: 0 }) };
    }

    const caretOffset = start.offset;
    const text = targetNode.text;
    const before = text.slice(0, caretOffset);
    const after = text.slice(caretOffset);

    const beforeChildren: Node[] = [];
    const afterChildren: Node[] = [];
    for (let i = 0; i < block.children.length; i++) {
      const child = block.children[i];
      if (isTextNode(child) && i === targetIndex) {
        if (before) beforeChildren.push({ ...child, text: before });
        if (after) afterChildren.push({ ...child, text: after });
        continue;
      }
      if (i < targetIndex) beforeChildren.push({ ...child });
      else afterChildren.push({ ...child });
    }

    if (beforeChildren.length === 0) {
      newDoc.children.splice(topIndex, 0, { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
      return { doc: newDoc, selection: collapsedSelection({ path: [topIndex], offset: 0 }) };
    }

    block.children = beforeChildren;
    const newBlock: ElementNode = {
      type: 'paragraph',
      attrs: { align: 'left', indent: 0 },
      children: afterChildren,
    };
    newDoc.children.splice(topIndex + 1, 0, newBlock);
    return { doc: newDoc, selection: collapsedSelection({ path: [topIndex + 1], offset: 0 }) };
  };
}
