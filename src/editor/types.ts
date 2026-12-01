/**
 * Core document model types.
 *
 * The document model is intentionally independent of the rendered DOM.
 * It is a plain JSON-serialisable tree of nodes.
 */

/** A mark is an inline annotation applied to text (e.g. bold, link, colour). */
export interface Mark {
  type: string;
  attrs?: Record<string, any>;
}

/** A leaf text node. */
export interface TextNode {
  type: 'text';
  text: string;
  marks: Mark[];
}

/** An element node. */
export interface ElementNode {
  type: string;
  attrs: Record<string, any>;
  children: Node[];
}

export type Node = TextNode | ElementNode;

/** The root document node. */
export interface Doc {
  type: 'doc';
  children: ElementNode[];
}

/** A position inside the document. */
export interface Position {
  /** Path to the parent node (empty = document root). */
  path: number[];
  /**
   * If the parent is a text node: the character offset within the text.
   * Otherwise: the index of the child (or a valid insertion index).
   */
  offset: number;
}

/** A selection: two positions. */
export interface Selection {
  anchor: Position;
  focus: Position;
}

/** A range is the ordered pair of anchor/focus (start/end). */
export interface Range {
  start: Position;
  end: Position;
}

export const isTextNode = (node: Node): node is TextNode => node.type === 'text';
export const isElementNode = (node: Node): node is ElementNode => node.type !== 'text';

export const isDoc = (node: Doc | Node): node is Doc => node.type === 'doc';

export function createTextNode(text: string, marks: Mark[] = []): TextNode {
  return { type: 'text', text, marks: marks.map((m) => ({ ...m, attrs: m.attrs ? { ...m.attrs } : undefined })) };
}

export function createElementNode(type: string, attrs: Record<string, any> = {}, children: Node[] = []): ElementNode {
  return { type, attrs: { ...attrs }, children: [...children] };
}

export function createDoc(children: ElementNode[] = []): Doc {
  return { type: 'doc', children };
}

/** Deep clone a node/doc. */
export function clone<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

/** Serialise a doc to a plain JSON string (stable ordering). */
export function docToJSON(doc: Doc): string {
  return JSON.stringify(doc);
}

/** Parse a doc from JSON. */
export function docFromJSON(json: string): Doc {
  const parsed = JSON.parse(json);
  if (!parsed || parsed.type !== 'doc' || !Array.isArray(parsed.children)) {
    throw new Error('Invalid document JSON: expected a doc node');
  }
  return parsed as Doc;
}
