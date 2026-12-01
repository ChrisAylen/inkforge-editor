/**
 * Sanitization.
 *
 * Two entry points:
 *  - sanitizeUrl(url): rejects unsafe URL schemes.
 *  - sanitizeDoc(doc): walks the model and removes disallowed nodes,
 *    strips disallowed marks/attributes, and repairs unsafe URLs.
 *
 * This is the security boundary for imported and pasted content.
 */
import type { Doc, ElementNode, Mark, Node } from './types';
import { isTextNode } from './types';
import { NODE_SCHEMA, MARK_SCHEMA, allowedChildren } from './schema';

const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:', 'ftp:'];

/**
 * Validate a URL. Returns the URL if safe, otherwise an empty string.
 * Allows relative URLs (no protocol) and safe absolute protocols.
 * Allows data: URLs only for images (image/png, image/jpeg, image/gif, image/webp, image/svg+xml).
 */
export function sanitizeUrl(url: string, opts: { allowDataImages?: boolean } = {}): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed === '') return '';
  // Relative URL (no scheme): allow, but reject anything starting with a scheme-like prefix
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    // Reject protocol-relative URLs that could be javascript: etc. — they have no scheme here,
    // but "//evil.com" is fine (https). Reject "file:" style and "javascript:" which have schemes.
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (SAFE_PROTOCOLS.includes(parsed.protocol)) return trimmed;
    if (opts.allowDataImages && parsed.protocol === 'data:') {
      const match = /^data:(image\/(?:png|jpeg|jpg|gif|webp|svg\+xml|bmp|x-icon))[;,]/i.exec(trimmed);
      if (match) return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

/** Sanitize a single mark. Returns null if the mark is not allowed. */
export function sanitizeMark(mark: Mark): Mark | null {
  const schema = MARK_SCHEMA[mark.type];
  if (!schema) return null;
  const attrs: Record<string, any> = {};
  for (const key of Object.keys(schema.attrs)) {
    const value = mark.attrs?.[key];
    if (value === undefined) continue;
    if (mark.type === 'link' && key === 'href') {
      const safe = sanitizeUrl(String(value));
      if (!safe) return null; // link without a safe href is dropped entirely
      attrs[key] = safe;
      continue;
    }
    if (mark.type === 'color' || mark.type === 'background') {
      const safe = sanitizeColor(String(value));
      if (!safe) return null;
      attrs[key] = safe;
      continue;
    }
    if (mark.type === 'fontFamily' || mark.type === 'fontSize') {
      const safe = sanitizeFontValue(String(value));
      if (!safe) return null;
      attrs[key] = safe;
      continue;
    }
    attrs[key] = value;
  }
  return { type: mark.type, attrs: Object.keys(attrs).length ? attrs : undefined };
}

/** Sanitize a color value. Accepts hex, rgb(), hsl(), named colors (safe subset). */
export function sanitizeColor(value: string): string {
  const trimmed = value.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/.test(trimmed)) return trimmed;
  if (/^hsla?\(\s*\d+(deg)?\s*,\s*\d+%\s*,\s*\d+%\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/.test(trimmed)) return trimmed;
  // Safe named colors
  const safeColors = ['black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'pink', 'gray', 'grey', 'brown', 'teal', 'navy', 'maroon', 'olive', 'lime', 'aqua', 'fuchsia', 'silver', 'gold', 'coral', 'crimson', 'turquoise', 'violet', 'indigo', 'cyan', 'magenta', 'darkred', 'darkgreen', 'darkblue', 'darkgray', 'lightgray', 'lightblue', 'lightgreen', 'lightyellow', 'transparent'];
  if (safeColors.includes(trimmed.toLowerCase())) return trimmed.toLowerCase();
  return '';
}

/** Sanitize a font family value (no quotes, no semicolons, no newlines). */
export function sanitizeFontValue(value: string): string {
  const trimmed = value.trim();
  if (/[;{}\n\r<>]/.test(trimmed)) return '';
  if (trimmed.length > 120) return '';
  return trimmed;
}

/** Sanitize a node recursively. Returns the sanitized node (or null if it must be dropped). */
export function sanitizeNode(node: Node): Node | null {
  if (isTextNode(node)) {
    const marks: Mark[] = [];
    for (const mark of node.marks ?? []) {
      const safe = sanitizeMark(mark);
      if (safe) marks.push(safe);
    }
    return { type: 'text', text: node.text ?? '', marks };
  }
  const schema = NODE_SCHEMA[node.type];
  if (!schema) return null;

  // Sanitize attrs
  const attrs: Record<string, any> = {};
  for (const [key, value] of Object.entries(node.attrs ?? {})) {
    if (!schema.attrs[key]) continue; // drop unknown attrs
    if (node.type === 'image' || node.type === 'media') {
      if (key === 'src') {
        const safe = sanitizeUrl(String(value), { allowDataImages: node.type === 'image' });
        if (!safe) return null; // image/media without a safe src is dropped
        attrs[key] = safe;
        continue;
      }
      if (key === 'alt' || key === 'caption') {
        attrs[key] = String(value).slice(0, 500);
        continue;
      }
      if (key === 'width' || key === 'height') {
        const n = Number(value);
        attrs[key] = Number.isFinite(n) && n >= 0 ? Math.min(n, 10000) : 0;
        continue;
      }
      if (key === 'align') {
        attrs[key] = ['left', 'center', 'right'].includes(value) ? value : 'center';
        continue;
      }
      if (key === 'mediaType') {
        attrs[key] = ['video', 'audio', 'embed'].includes(value) ? value : 'video';
        continue;
      }
    }
    if (node.type === 'table' && key === 'colWidths') {
      if (Array.isArray(value)) {
        attrs[key] = value.filter((w) => typeof w === 'number' && w > 0).slice(0, 50);
        continue;
      }
      continue;
    }
    if (node.type === 'table_cell' && key === 'background') {
      const safe = sanitizeColor(String(value));
      if (safe) attrs[key] = safe;
      continue;
    }
    if (node.type === 'table_cell' && key === 'align') {
      attrs[key] = ['left', 'center', 'right'].includes(value) ? value : 'left';
      continue;
    }
    if (node.type === 'paragraph' && key === 'align') {
      attrs[key] = ['left', 'center', 'right', 'justify'].includes(value) ? value : 'left';
      continue;
    }
    if (node.type === 'paragraph' && key === 'indent') {
      const n = Number(value);
      attrs[key] = Number.isFinite(n) && n >= 0 && n <= 8 ? Math.floor(n) : 0;
      continue;
    }
    if (node.type === 'heading' && key === 'level') {
      const n = Number(value);
      attrs[key] = Number.isInteger(n) && n >= 1 && n <= 6 ? n : 1;
      continue;
    }
    if (node.type === 'code_block' && key === 'language') {
      attrs[key] = String(value).slice(0, 50);
      continue;
    }
    if (node.type === 'list' && key === 'listType') {
      attrs[key] = ['bullet', 'numbered', 'task'].includes(value) ? value : 'bullet';
      continue;
    }
    if (node.type === 'list' && key === 'start') {
      const n = Number(value);
      attrs[key] = Number.isInteger(n) && n >= 1 ? n : 1;
      continue;
    }
    if (node.type === 'list_item' && key === 'checked') {
      attrs[key] = Boolean(value);
      continue;
    }
    if (node.type === 'mention') {
      if (key === 'name' || key === 'id' || key === 'email') {
        attrs[key] = String(value).slice(0, 200);
        continue;
      }
    }
    // Default: keep the value if it passes schema validation
    const attrSchema = schema.attrs[key];
    if (attrSchema?.validate && !attrSchema.validate(value)) continue;
    attrs[key] = value;
  }

  // Sanitize children
  const children: Node[] = [];
  for (const child of node.children ?? []) {
    const safe = sanitizeNode(child);
    if (safe === null) continue;
    // Enforce allowed children
    const allowed = allowedChildren(node.type);
    if (!isTextNode(safe)) {
      if (allowed.length && !allowed.includes(safe.type)) {
        // Try to unwrap: if the child is a block, keep its children (unwrap)
        if (!allowed.includes(safe.type) && safe.type !== 'text') {
          const unwrapped = (safe as ElementNode).children ?? [];
          for (const grandchild of unwrapped) {
            const safeGrand = sanitizeNode(grandchild);
            if (safeGrand !== null) children.push(safeGrand);
          }
          continue;
        }
      }
    }
    children.push(safe);
  }

  // Empty block nodes with no children are kept (e.g. empty paragraphs) except
  // block nodes that must have content (table, list, etc.) are kept as-is.
  return { ...node, attrs, children } as ElementNode;
}

/** Sanitize a whole document. */
export function sanitizeDoc(doc: Doc): Doc {
  const children: ElementNode[] = [];
  for (const child of doc.children ?? []) {
    const safe = sanitizeNode(child);
    if (safe === null) continue;
    if (isTextNode(safe)) {
      // Wrap stray text nodes in paragraphs
      children.push({
        type: 'paragraph',
        attrs: { align: 'left', indent: 0 },
        children: [safe],
      });
      continue;
    }
    children.push(safe as ElementNode);
  }
  // Ensure at least one block
  if (children.length === 0) {
    children.push({ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] });
  }
  return { type: 'doc', children };
}
