/**
 * Document schema: the single source of truth for what the document model allows.
 *
 * The schema declares every supported node type, its attributes, its content
 * group, and every supported mark. Validation functions are generated from it.
 */
import type { Doc, ElementNode, Mark, Node } from './types';
import { isTextNode } from './types';

export type ContentGroup = 'inline' | 'block' | 'none' | 'block-or-inline';

export interface AttributeSchema {
  /** Default value when absent. */
  default?: any;
  /** Human-readable description. */
  description?: string;
  /** Validate a value; return true if valid. */
  validate?: (value: any) => boolean;
}

export interface NodeSchema {
  type: string;
  group: ContentGroup;
  /** Whether this node may contain inline content. */
  inline?: boolean;
  /** Whether this node may contain block content. */
  block?: boolean;
  attrs: Record<string, AttributeSchema>;
  /** Marks allowed on text inside this node. */
  allowedMarks?: string[];
}

export interface MarkSchema {
  type: string;
  attrs: Record<string, AttributeSchema>;
  /** Whether this mark can be nested inside other marks. */
  nestable?: boolean;
}

const stringAttr = (description?: string): AttributeSchema => ({
  default: '',
  description,
  validate: (v) => typeof v === 'string',
});

const urlAttr = (description?: string): AttributeSchema => ({
  default: '',
  description,
  validate: (v) => typeof v === 'string',
});

export const NODE_SCHEMA: Record<string, NodeSchema> = {
  doc: {
    type: 'doc',
    group: 'block',
    block: true,
    attrs: {},
  },
  paragraph: {
    type: 'paragraph',
    group: 'block',
    inline: true,
    attrs: {
      align: { default: 'left', description: 'Text alignment', validate: (v) => ['left', 'center', 'right', 'justify'].includes(v) },
      indent: { default: 0, description: 'Indent level', validate: (v) => typeof v === 'number' && v >= 0 && v <= 8 },
    },
  },
  heading: {
    type: 'heading',
    group: 'block',
    inline: true,
    attrs: {
      level: { default: 1, description: 'Heading level 1-6', validate: (v) => Number.isInteger(v) && v >= 1 && v <= 6 },
      align: { default: 'left', description: 'Text alignment', validate: (v) => ['left', 'center', 'right', 'justify'].includes(v) },
    },
  },
  blockquote: {
    type: 'blockquote',
    group: 'block',
    block: true,
    attrs: {},
  },
  code_block: {
    type: 'code_block',
    group: 'block',
    inline: true,
    attrs: {
      language: { default: 'plaintext', description: 'Syntax language', validate: (v) => typeof v === 'string' },
    },
  },
  horizontal_rule: {
    type: 'horizontal_rule',
    group: 'none',
    attrs: {},
  },
  list: {
    type: 'list',
    group: 'block',
    block: true,
    attrs: {
      listType: { default: 'bullet', description: 'bullet | numbered | task', validate: (v) => ['bullet', 'numbered', 'task'].includes(v) },
      start: { default: 1, description: 'Start number for numbered lists', validate: (v) => Number.isInteger(v) && v >= 1 },
    },
  },
  list_item: {
    type: 'list_item',
    group: 'block',
    block: true,
    attrs: {
      checked: { default: false, description: 'Task checkbox state', validate: (v) => typeof v === 'boolean' },
    },
  },
  table: {
    type: 'table',
    group: 'block',
    block: true,
    attrs: {
      headerRow: { default: true, description: 'First row is header', validate: (v) => typeof v === 'boolean' },
      headerColumn: { default: false, description: 'First column is header', validate: (v) => typeof v === 'boolean' },
      colWidths: { default: [], description: 'Column widths (percent)', validate: (v) => Array.isArray(v) && v.every((w) => typeof w === 'number' && w > 0) },
    },
  },
  table_row: {
    type: 'table_row',
    group: 'block',
    block: true,
    attrs: {},
  },
  table_cell: {
    type: 'table_cell',
    group: 'block',
    block: true,
    attrs: {
      align: { default: 'left', description: 'Cell alignment', validate: (v) => ['left', 'center', 'right'].includes(v) },
      background: { default: '', description: 'Cell background colour', validate: (v) => typeof v === 'string' },
      colspan: { default: 1, description: 'Column span', validate: (v) => Number.isInteger(v) && v >= 1 },
      rowspan: { default: 1, description: 'Row span', validate: (v) => Number.isInteger(v) && v >= 1 },
      header: { default: false, description: 'Cell is a header cell', validate: (v) => typeof v === 'boolean' },
    },
  },
  image: {
    type: 'image',
    group: 'block',
    attrs: {
      src: urlAttr('Image source URL'),
      alt: stringAttr('Alt text'),
      width: { default: 0, description: 'Width in px (0 = auto)', validate: (v) => typeof v === 'number' && v >= 0 },
      height: { default: 0, description: 'Height in px (0 = auto)', validate: (v) => typeof v === 'number' && v >= 0 },
      align: { default: 'center', description: 'Alignment', validate: (v) => ['left', 'center', 'right'].includes(v) },
      caption: stringAttr('Caption'),
    },
  },
  media: {
    type: 'media',
    group: 'block',
    attrs: {
      src: urlAttr('Media source URL'),
      mediaType: { default: 'video', description: 'video | audio | embed', validate: (v) => ['video', 'audio', 'embed'].includes(v) },
      alt: stringAttr('Alt text'),
      caption: stringAttr('Caption'),
      width: { default: 0, description: 'Width in px (0 = auto)', validate: (v) => typeof v === 'number' && v >= 0 },
    },
  },
  mention: {
    type: 'mention',
    group: 'inline',
    inline: true,
    attrs: {
      name: stringAttr('Mention display name'),
      id: stringAttr('Mention id'),
      email: stringAttr('Mention email'),
    },
  },
  hard_break: {
    type: 'hard_break',
    group: 'inline',
    inline: true,
    attrs: {},
  },
  text: {
    type: 'text',
    group: 'inline',
    inline: true,
    attrs: {},
  },
};

export const MARK_SCHEMA: Record<string, MarkSchema> = {
  bold: { type: 'bold', attrs: {} },
  italic: { type: 'italic', attrs: {} },
  underline: { type: 'underline', attrs: {} },
  strikethrough: { type: 'strikethrough', attrs: {} },
  superscript: { type: 'superscript', attrs: {} },
  subscript: { type: 'subscript', attrs: {} },
  code: { type: 'code', attrs: {} },
  link: { type: 'link', attrs: { href: urlAttr('Link target URL') } },
  color: { type: 'color', attrs: { value: stringAttr('Text colour') } },
  background: { type: 'background', attrs: { value: stringAttr('Background colour') } },
  fontFamily: { type: 'fontFamily', attrs: { value: stringAttr('Font family') } },
  fontSize: { type: 'fontSize', attrs: { value: stringAttr('Font size') } },
};

/** Marks that are allowed to be nested (can coexist with others). */
export const NESTABLE_MARKS = ['bold', 'italic', 'underline', 'strikethrough', 'superscript', 'subscript', 'code', 'color', 'background', 'fontFamily', 'fontSize'];

export const INLINE_NODE_TYPES = ['text', 'mention', 'hard_break'];
export const BLOCK_NODE_TYPES = ['paragraph', 'heading', 'blockquote', 'code_block', 'horizontal_rule', 'list', 'table', 'image', 'media'];

export function isInlineNode(type: string): boolean {
  return INLINE_NODE_TYPES.includes(type);
}

export function isBlockNode(type: string): boolean {
  return BLOCK_NODE_TYPES.includes(type);
}

export function getNodeSchema(type: string): NodeSchema | undefined {
  return NODE_SCHEMA[type];
}

export function getMarkSchema(type: string): MarkSchema | undefined {
  return MARK_SCHEMA[type];
}

/** Validate a single node against the schema. Returns a list of problems (empty = valid). */
export function validateNode(node: Node, path: string = 'root'): string[] {
  const problems: string[] = [];
  if (isTextNode(node)) {
    if (typeof node.text !== 'string') problems.push(`${path}: text node must have string text`);
    if (!Array.isArray(node.marks)) problems.push(`${path}: text node must have marks array`);
    else {
      for (const mark of node.marks) {
        const problemsMark = validateMark(mark, `${path}.marks`);
        problems.push(...problemsMark);
      }
    }
    return problems;
  }
  const schema = NODE_SCHEMA[node.type];
  if (!schema) {
    problems.push(`${path}: unknown node type "${node.type}"`);
    return problems;
  }
  // Validate attrs
  for (const [key, value] of Object.entries(node.attrs ?? {})) {
    const attrSchema = schema.attrs[key];
    if (!attrSchema) {
      problems.push(`${path}: unknown attribute "${key}" on ${node.type}`);
      continue;
    }
    if (attrSchema.validate && !attrSchema.validate(value)) {
      problems.push(`${path}: invalid value for attribute "${key}" on ${node.type}`);
    }
  }
  // Validate children
  if (schema.block) {
    for (let i = 0; i < (node.children ?? []).length; i++) {
      const child = node.children[i];
      if (isTextNode(child)) {
        // text inside block-only node is not allowed
        problems.push(`${path}[${i}]: text node not allowed inside block node "${node.type}"`);
        continue;
      }
      const childSchema = NODE_SCHEMA[child.type];
      if (childSchema && !childSchema.group.includes('block') && childSchema.group !== 'block-or-inline') {
        problems.push(`${path}[${i}]: inline node "${child.type}" not allowed inside block node "${node.type}"`);
      }
      problems.push(...validateNode(child, `${path}[${i}]`));
    }
  } else if (schema.inline) {
    for (let i = 0; i < (node.children ?? []).length; i++) {
      const child = node.children[i];
      if (!isTextNode(child)) {
        const childSchema = NODE_SCHEMA[child.type];
        if (childSchema && !childSchema.inline) {
          problems.push(`${path}[${i}]: block node "${child.type}" not allowed inside inline node "${node.type}"`);
        }
      }
      problems.push(...validateNode(child, `${path}[${i}]`));
    }
  }
  return problems;
}

export function validateMark(mark: Mark, path: string = 'mark'): string[] {
  const problems: string[] = [];
  const schema = MARK_SCHEMA[mark.type];
  if (!schema) {
    problems.push(`${path}: unknown mark type "${mark.type}"`);
    return problems;
  }
  // Required attrs must be present
  for (const [key, attrSchema] of Object.entries(schema.attrs)) {
    if (attrSchema.default === '' && mark.attrs?.[key] === undefined) {
      problems.push(`${path}: missing required attribute "${key}" on mark "${mark.type}"`);
    }
  }
  for (const [key, value] of Object.entries(mark.attrs ?? {})) {
    const attrSchema = schema.attrs[key];
    if (!attrSchema) {
      problems.push(`${path}: unknown attribute "${key}" on mark "${mark.type}"`);
      continue;
    }
    if (attrSchema.validate && !attrSchema.validate(value)) {
      problems.push(`${path}: invalid value for attribute "${key}" on mark "${mark.type}"`);
    }
  }
  return problems;
}

/** Validate a whole document. Returns a list of problems (empty = valid). */
export function validateDocument(doc: Doc): string[] {
  const problems: string[] = [];
  if (doc.type !== 'doc') problems.push('doc: root must be a doc node');
  if (!Array.isArray(doc.children)) problems.push('doc: children must be an array');
  else {
    for (let i = 0; i < doc.children.length; i++) {
      const child = doc.children[i];
      if (isTextNode(child)) problems.push(`doc[${i}]: text node not allowed at root`);
      else problems.push(...validateNode(child, `doc[${i}]`));
    }
  }
  return problems;
}

/** Ensure a node has all required attrs with defaults filled in. */
export function normalizeNode(node: ElementNode): ElementNode {
  const schema = NODE_SCHEMA[node.type];
  if (!schema) return node;
  const attrs = { ...node.attrs };
  for (const [key, attrSchema] of Object.entries(schema.attrs)) {
    if (attrs[key] === undefined && attrSchema.default !== undefined) {
      attrs[key] = attrSchema.default;
    }
  }
  return { ...node, attrs };
}

export function normalizeDoc(doc: Doc): Doc {
  return {
    type: 'doc',
    children: doc.children.map((child) => normalizeNode(child)),
  };
}

/** Return the list of node types that can appear inside `parentType`. */
export function allowedChildren(parentType: string): string[] {
  const schema = NODE_SCHEMA[parentType];
  if (!schema) return [];
  if (schema.block) {
    // block nodes can contain block nodes (except table/table_row/table_cell handled by their own rules)
    if (parentType === 'table') return ['table_row'];
    if (parentType === 'table_row') return ['table_cell'];
    if (parentType === 'table_cell') return ['paragraph', 'heading', 'blockquote', 'code_block', 'list', 'horizontal_rule', 'image', 'media'];
    if (parentType === 'list') return ['list_item'];
    if (parentType === 'list_item') return ['paragraph', 'heading', 'blockquote', 'code_block', 'list', 'horizontal_rule', 'image', 'media'];
    if (parentType === 'blockquote') return ['paragraph', 'heading', 'blockquote', 'code_block', 'list', 'horizontal_rule', 'image', 'media'];
    if (parentType === 'doc') return ['paragraph', 'heading', 'blockquote', 'code_block', 'horizontal_rule', 'list', 'table', 'image', 'media'];
    return [];
  }
  if (schema.inline) {
    return ['text', 'mention', 'hard_break'];
  }
  return [];
}
