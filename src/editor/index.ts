/**
 * Public API for the rich text editor.
 */
export { Editor } from './editor';
export type { EditorOptions } from './editor';

export type { Doc, ElementNode, TextNode, Node, Mark, Position, Selection, Range } from './types';
export { createDoc, createTextNode, createElementNode, clone, docToJSON, docFromJSON } from './types';

export { History } from './history';
export { createTransaction } from './transaction';
export type { Transaction as TransactionType } from './transaction';

export { EventEmitter, Events } from './events';

export { PluginManager, definePlugin } from './plugins';
export type { Plugin } from './plugins';

export { CommentStore } from './comments';
export type { Comment } from './comments';

export { TrackChangesStore, applyTrackChange } from './trackChanges';
export type { TrackedInsertion, TrackedDeletion } from './trackChanges';

export { MentionStore, DEFAULT_MENTIONABLES } from './mentions';
export type { Mentionable } from './mentions';

export { AutosaveStore, AutosaveScheduler, LocalStorageBackend } from './autosave';
export type { StorageBackend } from './autosave';

export { parseHTML } from './html/parse';
export { serializeHTML } from './html/serialize';

export { sanitizeDoc, sanitizeUrl, sanitizeColor, sanitizeFontValue, sanitizeMark, sanitizeNode } from './sanitize';

export { validateDocument, validateNode, validateMark, NODE_SCHEMA, MARK_SCHEMA, allowedChildren, INLINE_NODE_TYPES, BLOCK_NODE_TYPES } from './schema';
export type { NodeSchema, MarkSchema, AttributeSchema, ContentGroup } from './schema';

export { applyMarkdownShortcut, applyMarkdownShortcutToDoc, MARKDOWN_SHORTCUTS } from './markdown';

export {
  toggleMark, setMark, clearFormatting, setAlignment, setIndent, indent, outdent,
  setBlockType, insertHorizontalRule, insertList, removeList, toggleTask,
  insertLink, removeLink, insertImage, insertMedia, updateImage,
  insertTable, addTableRowAfter, addTableRowBefore, removeTableRow,
  addTableColumnAfter, addTableColumnBefore, removeTableColumn,
  mergeTableCells, splitTableCells, toggleHeaderRow, toggleHeaderColumn,
  setCellAlign, setCellBackground, resizeColumn,
  insertMention, selectAll, insertParagraphAfter, removeBlock, splitBlock,
} from './commands';
export type { Command, CommandContext, CommandResult } from './commands';

export {
  getNodeAt, getParentNode, getChildAt, getTextNodeAt, inlineContentLength, documentLength,
  documentText, walkNodes, findBlockAt, findListItem, findTable, findCell, getTablePosition,
  textNodesInRange, positionOfPath, normalizeRange, positionCompare, positionEqual,
  selectionToRange, isCollapsed, getTopLevelBlock, cloneDoc, replaceNodeAt, insertNodeAt,
  removeNodeAt, updateNodeAttrs, updateTextMarks, updateTextNodeText, arraysEqual,
  countWords, countCharacters,
} from './model';

export {
  collapsedSelection, selectionFromRange, selectionRange, isCollapsedSelection,
  selectionText, getSelectedText, endOfBlock, startOfBlock, isPositionInBlock, getPositionParent,
} from './selection';

export { Events as EditorEvents } from './events';
