/**
 * The Editor class.
 *
 * Central orchestrator: holds the document model, selection, history,
 * plugins, events, and stores. All editing operations go through commands
 * wrapped in transactions.
 */
import type { Doc, Position, Selection } from './types';
import { isTextNode, createDoc, docToJSON, docFromJSON, clone } from './types';
import { cloneDoc, documentText, documentLength, countWords, countCharacters } from './model';
import { collapsedSelection } from './selection';
import { History } from './history';
import { createTransaction } from './transaction';
import { EventEmitter, Events } from './events';
import { PluginManager, Plugin } from './plugins';
import { CommentStore, Comment } from './comments';
import { TrackChangesStore, TrackedInsertion, TrackedDeletion, applyTrackChange, recordTrackedChanges, diffText } from './trackChanges';
import { MentionStore, Mentionable, DEFAULT_MENTIONABLES } from './mentions';
import { AutosaveStore, AutosaveScheduler, StorageBackend } from './autosave';
import { parseHTML } from './html/parse';
import { serializeHTML } from './html/serialize';
import { sanitizeDoc } from './sanitize';
import { validateDocument } from './schema';

export interface EditorOptions {
  /** Initial document content (HTML string). */
  content?: string;
  /** Maximum history size. */
  maxHistory?: number;
  /** Whether to sanitize imported content (default true). */
  sanitize?: boolean;
  /** Plugins to register. */
  plugins?: Plugin[];
  /** Initial mentionables. */
  mentionables?: Mentionable[];
  /** Autosave interval in ms (0 to disable). */
  autosaveDelay?: number;
  /** Storage backend for autosave. */
  storageBackend?: StorageBackend;
  /** Autosave storage key. */
  autosaveKey?: string;
  /** Whether to enable autosave (default false). */
  autosaveEnabled?: boolean;
}

function docToPlainText(doc: Doc): string {
  let text = '';
  function walk(node: any) {
    if (node.type === 'text') {
      text += node.text ?? '';
      return;
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) walk(child);
    }
  }
  walk(doc);
  return text;
}

export class Editor {
  private doc: Doc;
  private selection: Selection;
  private history: History;
  private events = new EventEmitter();
  private pluginManager = new PluginManager();
  private comments = new CommentStore();
  private trackChanges = new TrackChangesStore();
  private mentions = new MentionStore();
  private autosaveStore: AutosaveStore | null = null;
  private autosaveScheduler: AutosaveScheduler | null = null;
  private sanitize: boolean;
  private maxHistory: number;
  private trackChangesEnabled = false;
  private trackChangesAuthor = 'Editor';
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private autosaveEnabled = false;
  private autosaveDelay = 0;
  private autosaveKey = 'document';
  private storageBackend: StorageBackend | undefined;

  constructor(options: EditorOptions = {}) {
    this.sanitize = options.sanitize !== false;
    this.maxHistory = options.maxHistory ?? 100;
    this.history = new History(this.maxHistory);
    this.selection = collapsedSelection({ path: [], offset: 0 });

    // Initialize document
    if (options.content) {
      try {
        this.doc = parseHTML(options.content);
        if (this.sanitize) this.doc = sanitizeDoc(this.doc);
      } catch {
        this.doc = createDoc([{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }]);
      }
    } else {
      this.doc = createDoc([{ type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [] }]);
    }

    // Initialize selection at the start of the first text node
    this.selection = this.findStartSelection();

    // Mentionables
    const mentionables = options.mentionables ?? DEFAULT_MENTIONABLES;
    for (const m of mentionables) this.mentions.add(m);

    // Plugins
    if (options.plugins) {
      for (const plugin of options.plugins) this.pluginManager.register(plugin);
    }

    // Autosave
    this.autosaveEnabled = options.autosaveEnabled ?? false;
    this.autosaveDelay = options.autosaveDelay ?? 2000;
    this.autosaveKey = options.autosaveKey ?? 'document';
    this.storageBackend = options.storageBackend;
    if (this.autosaveEnabled && this.storageBackend) {
      this.autosaveStore = new AutosaveStore(this.storageBackend, this.autosaveKey);
      this.autosaveScheduler = new AutosaveScheduler(this.autosaveDelay, () => this.performAutosave());
    }

    this.pluginManager.initAll(this);
    this.events.emit(Events.READY, this);
  }

  /** Find the start of the first text node in the document. */
  private findStartSelection(): Selection {
    const visit = (node: any, path: number[]): Selection | null => {
      if (isTextNode(node)) {
        return collapsedSelection({ path, offset: 0 });
      }
      for (let i = 0; i < (node.children ?? []).length; i++) {
        const result = visit(node.children[i], [...path, i]);
        if (result) return result;
      }
      return null;
    };
    for (let i = 0; i < this.doc.children.length; i++) {
      const result = visit(this.doc.children[i], [i]);
      if (result) return result;
    }
    // Fallback: start of first block
    return collapsedSelection({ path: [0], offset: 0 });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Document access
  // ──────────────────────────────────────────────────────────────────────────

  getDocument(): Doc {
    return clone(this.doc);
  }

  getDocumentJSON(): string {
    return docToJSON(this.doc);
  }

  setDocument(doc: Doc, options: { recordHistory?: boolean; label?: string } = {}): void {
    const record = options.recordHistory !== false;
    const before = cloneDoc(this.doc);
    const sanitized = this.sanitize ? sanitizeDoc(doc) : doc;
    this.doc = sanitized;
    if (record) {
      const transaction = createTransaction(before, this.doc, this.selection, options.label ?? 'setDocument');
      this.history.push(transaction);
    }
    this.events.emit(Events.CHANGE, this.doc);
    this.events.emit(Events.TRANSACTION, { before, after: this.doc, label: options.label });
  }

  importHTML(html: string, options: { recordHistory?: boolean } = {}): void {
    const parsed = parseHTML(html);
    const sanitized = this.sanitize ? sanitizeDoc(parsed) : parsed;
    this.setDocument(sanitized, { recordHistory: options.recordHistory !== false, label: 'importHTML' });
    this.events.emit(Events.IMPORT, { html });
  }

  /**
   * Commit an input change (from the editing surface) as a coalesced transaction.
   * Consecutive input changes within `coalesceMs` are merged into one transaction.
   */
  commitInput(before: Doc, after: Doc, label = 'input', coalesceMs = 800): void {
    const now = Date.now();
    const last = this.history.lastTransaction?.timestamp ?? 0;
    const sameLabel = this.history.lastTransaction?.label === label;
    const shouldCoalesce = sameLabel && now - last < coalesceMs;

    if (shouldCoalesce) {
      // Merge: update the last transaction's after-doc
      const lastTx = this.history.lastTransaction;
      if (lastTx) {
        lastTx.after = cloneDoc(after);
      }
    } else {
      const transaction = createTransaction(before, after, this.selection, label);
      this.history.push(transaction);
    }
    if (this.trackChangesEnabled) {
      if (shouldCoalesce) {
        // Update the last insertion with the newly inserted text
        const { inserted } = diffText(docToPlainText(before), docToPlainText(after));
        if (inserted) this.trackChanges.appendToLastInsertion(inserted);
      } else {
        recordTrackedChanges(before, after, this.trackChangesAuthor, this.trackChanges);
      }
    }
    this.doc = after;
    this.events.emit(Events.CHANGE, this.doc);
    this.scheduleAutosave();
  }

  exportHTML(): string {
    return serializeHTML(this.doc);
  }

  exportMarkdown(): string {
    return docToMarkdown(this.doc);
  }

  exportJSON(): string {
    return docToJSON(this.doc);
  }

  importJSON(json: string, options: { recordHistory?: boolean } = {}): void {
    const doc = docFromJSON(json);
    this.setDocument(doc, { recordHistory: options.recordHistory !== false, label: 'importJSON' });
    this.events.emit(Events.IMPORT, { json });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Selection
  // ──────────────────────────────────────────────────────────────────────────

  getSelection(): Selection {
    return {
      anchor: { path: [...this.selection.anchor.path], offset: this.selection.anchor.offset },
      focus: { path: [...this.selection.focus.path], offset: this.selection.focus.offset },
    };
  }

  setSelection(selection: Selection): void {
    this.selection = {
      anchor: { path: [...selection.anchor.path], offset: selection.anchor.offset },
      focus: { path: [...selection.focus.path], offset: selection.focus.offset },
    };
    this.events.emit(Events.SELECTION_CHANGE, this.selection);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Commands
  // ──────────────────────────────────────────────────────────────────────────

  /** Run a command, wrap in a transaction, and emit events. */
  runCommand(command: (ctx: { doc: Doc; selection: Selection }) => { doc: Doc; selection: Selection }, label = 'command'): void {
    const before = cloneDoc(this.doc);
    const result = command({ doc: this.doc, selection: this.selection });
    this.doc = result.doc;
    this.selection = result.selection;
    const transaction = createTransaction(before, this.doc, this.selection, label);
    this.history.push(transaction);
    this.events.emit(Events.COMMAND, { label });
    this.events.emit(Events.COMMAND_EXECUTED, { label });
    this.events.emit(Events.TRANSACTION, transaction);
    this.events.emit(Events.CHANGE, this.doc);
    this.scheduleAutosave();
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Undo / redo
  // ──────────────────────────────────────────────────────────────────────────

  canUndo(): boolean {
    return this.history.canUndo;
  }

  canRedo(): boolean {
    return this.history.canRedo;
  }

  undo(): boolean {
    const transaction = this.history.undo();
    if (!transaction) return false;
    this.doc = cloneDoc(transaction.before);
    this.selection = transaction.selection;
    this.events.emit(Events.UNDO, transaction);
    this.events.emit(Events.CHANGE, this.doc);
    this.events.emit(Events.TRANSACTION, transaction);
    return true;
  }

  redo(): boolean {
    const transaction = this.history.redo();
    if (!transaction) return false;
    this.doc = cloneDoc(transaction.after);
    this.selection = transaction.selection;
    this.events.emit(Events.REDO, transaction);
    this.events.emit(Events.CHANGE, this.doc);
    this.events.emit(Events.TRANSACTION, transaction);
    return true;
  }

  clearHistory(): void {
    this.history.clear();
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Text statistics
  // ──────────────────────────────────────────────────────────────────────────

  getText(): string {
    return documentText(this.doc);
  }

  getWordCount(): number {
    return countWords(this.doc);
  }

  getCharacterCount(includeSpaces = false): number {
    return countCharacters(this.doc, includeSpaces);
  }

  getDocumentLength(): number {
    return documentLength(this.doc);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Validation
  // ──────────────────────────────────────────────────────────────────────────

  validate(): string[] {
    return validateDocument(this.doc);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Comments
  // ──────────────────────────────────────────────────────────────────────────

  getComments(): Comment[] {
    return this.comments.all;
  }

  addComment(text: string, author: string, anchor?: Position): Comment {
    const position = anchor ?? this.selection.anchor;
    const comment = this.comments.add(text, author, position);
    this.events.emit(Events.COMMENT_ADDED, comment);
    return comment;
  }

  resolveComment(id: string): boolean {
    const result = this.comments.resolve(id);
    if (result) this.events.emit(Events.COMMENT_REMOVED, { id, resolved: true });
    return result;
  }

  removeComment(id: string): boolean {
    const result = this.comments.remove(id);
    if (result) this.events.emit(Events.COMMENT_REMOVED, { id });
    return result;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Track changes
  // ──────────────────────────────────────────────────────────────────────────

  enableTrackChanges(author = 'Editor'): void {
    this.trackChangesEnabled = true;
    this.trackChangesAuthor = author;
  }

  disableTrackChanges(): void {
    this.trackChangesEnabled = false;
  }

  isTrackChangesEnabled(): boolean {
    return this.trackChangesEnabled;
  }

  getTrackChangesAuthor(): string {
    return this.trackChangesAuthor;
  }

  getTrackChanges(): { insertions: TrackedInsertion[]; deletions: TrackedDeletion[] } {
    return {
      insertions: [...this.trackChanges.getAllInsertions()],
      deletions: [...this.trackChanges.deletionsList],
    };
  }

  acceptTrackChange(id: string): boolean {
    const insertion = this.trackChanges.getInsertion(id);
    if (insertion) {
      const before = cloneDoc(this.doc);
      this.doc = applyTrackChange(this.doc, 'accept', insertion);
      this.trackChanges.removeInsertion(id);
      const transaction = createTransaction(before, this.doc, this.selection, 'acceptTrackChange');
      this.history.push(transaction);
      this.events.emit(Events.TRACK_CHANGE_ACCEPTED, insertion);
      this.events.emit(Events.CHANGE, this.doc);
      return true;
    }
    const deletion = this.trackChanges.getDeletion(id);
    if (deletion) {
      this.trackChanges.setDeletionStatus(id, 'accepted');
      this.events.emit(Events.TRACK_CHANGE_ACCEPTED, deletion);
      return true;
    }
    return false;
  }

  rejectTrackChange(id: string): boolean {
    const insertion = this.trackChanges.getInsertion(id);
    if (insertion) {
      const before = cloneDoc(this.doc);
      this.doc = applyTrackChange(this.doc, 'reject', insertion);
      this.trackChanges.removeInsertion(id);
      const transaction = createTransaction(before, this.doc, this.selection, 'rejectTrackChange');
      this.history.push(transaction);
      this.events.emit(Events.TRACK_CHANGE_REJECTED, insertion);
      this.events.emit(Events.CHANGE, this.doc);
      return true;
    }
    const deletion = this.trackChanges.getDeletion(id);
    if (deletion) {
      const before = cloneDoc(this.doc);
      this.doc = applyTrackChange(this.doc, 'reject', deletion);
      this.trackChanges.setDeletionStatus(id, 'rejected');
      const transaction = createTransaction(before, this.doc, this.selection, 'rejectTrackChange');
      this.history.push(transaction);
      this.events.emit(Events.TRACK_CHANGE_REJECTED, deletion);
      this.events.emit(Events.CHANGE, this.doc);
      return true;
    }
    return false;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Mentions
  // ──────────────────────────────────────────────────────────────────────────

  getMentionables(): Mentionable[] {
    return this.mentions.all;
  }

  searchMentionables(query: string): Mentionable[] {
    return this.mentions.search(query);
  }

  addMentionable(mentionable: Mentionable): void {
    this.mentions.add(mentionable);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Autosave
  // ──────────────────────────────────────────────────────────────────────────

  enableAutosave(delay = 2000): void {
    this.autosaveEnabled = true;
    this.autosaveDelay = delay;
    if (this.storageBackend) {
      this.autosaveStore = new AutosaveStore(this.storageBackend, this.autosaveKey);
      this.autosaveScheduler = new AutosaveScheduler(this.autosaveDelay, () => this.performAutosave());
    }
  }

  disableAutosave(): void {
    this.autosaveEnabled = false;
    this.autosaveScheduler?.cancel();
  }

  private scheduleAutosave(): void {
    if (!this.autosaveEnabled || !this.autosaveScheduler) return;
    this.autosaveScheduler.schedule();
  }

  private performAutosave(): void {
    if (!this.autosaveStore) return;
    this.autosaveStore.save(this.doc);
    this.events.emit(Events.AUTO_SAVE, { savedAt: Date.now() });
  }

  loadAutosave(): boolean {
    if (!this.autosaveStore) return false;
    const result = this.autosaveStore.load();
    if (!result) return false;
    this.setDocument(result.doc, { recordHistory: false, label: 'loadAutosave' });
    return true;
  }

  /** Check whether an autosave exists without loading it. Returns the savedAt timestamp or null. */
  hasAutosave(): number | null {
    if (!this.autosaveStore) return null;
    const result = this.autosaveStore.load();
    if (!result) return null;
    return result.savedAt ?? 0;
  }

  /** Clear the autosave (e.g. after the user discards a recovery prompt). */
  clearAutosave(): void {
    if (this.autosaveStore) this.autosaveStore.clear();
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Plugins
  // ──────────────────────────────────────────────────────────────────────────

  registerPlugin(plugin: Plugin): void {
    this.pluginManager.register(plugin);
    if (this.pluginManager.isEnabled(plugin.name)) {
      plugin.init?.(this);
    }
  }

  unregisterPlugin(name: string): boolean {
    const plugin = this.pluginManager.get(name);
    if (plugin) plugin.destroy?.(this);
    return this.pluginManager.unregister(name);
  }

  enablePlugin(name: string): void {
    this.pluginManager.enable(name);
    const plugin = this.pluginManager.get(name);
    if (plugin) plugin.init?.(this);
  }

  disablePlugin(name: string): void {
    this.pluginManager.disable(name);
    const plugin = this.pluginManager.get(name);
    if (plugin) plugin.destroy?.(this);
  }

  isPluginEnabled(name: string): boolean {
    return this.pluginManager.isEnabled(name);
  }

  pluginNames(): string[] {
    return this.pluginManager.names();
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Events
  // ──────────────────────────────────────────────────────────────────────────

  on<T = any>(event: string, handler: (payload: T) => void): () => void {
    return this.events.on(event, handler);
  }

  once<T = any>(event: string, handler: (payload: T) => void): () => void {
    return this.events.once(event, handler);
  }

  off<T = any>(event: string, handler: (payload: T) => void): void {
    this.events.off(event, handler);
  }

  emit<T = any>(event: string, payload?: T): void {
    this.events.emit(event, payload);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Teardown
  // ──────────────────────────────────────────────────────────────────────────

  destroy(): void {
    this.autosaveScheduler?.cancel();
    this.pluginManager.destroyAll(this);
    this.events.removeAllListeners();
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Markdown export
// ──────────────────────────────────────────────────────────────────────────

function docToMarkdown(doc: Doc): string {
  const parts: string[] = [];
  for (const block of doc.children) {
    const el = block as any;
    if (el.type === 'paragraph') {
      parts.push(inlineContentToMarkdown(el.children));
    } else if (el.type === 'heading') {
      const level = Math.min(6, Math.max(1, Number(el.attrs?.level) || 1));
      parts.push(`${'#'.repeat(level)} ${inlineContentToMarkdown(el.children)}`);
    } else if (el.type === 'blockquote') {
      const inner = el.children.map((c: any) => inlineContentToMarkdown(c.children)).join('\n');
      parts.push(`> ${inner}`);
    } else if (el.type === 'code_block') {
      const language = el.attrs?.language ?? 'plaintext';
      const text = inlineContentToMarkdown(el.children);
      parts.push(`\`\`\`${language}\n${text}\n\`\`\``);
    } else if (el.type === 'horizontal_rule') {
      parts.push('---');
    } else if (el.type === 'list') {
      const listType = el.attrs?.listType ?? 'bullet';
      const start = Number(el.attrs?.start) || 1;
      for (let i = 0; i < el.children.length; i++) {
        const item = el.children[i];
        const text = inlineContentToMarkdown(item.children);
        if (listType === 'numbered') {
          parts.push(`${start + i}. ${text}`);
        } else if (listType === 'task') {
          const checked = item.attrs?.checked ? 'x' : ' ';
          parts.push(`- [${checked}] ${text}`);
        } else {
          parts.push(`- ${text}`);
        }
      }
    } else if (el.type === 'table') {
      parts.push(tableToMarkdown(el));
    } else if (el.type === 'image') {
      const alt = el.attrs?.alt ?? '';
      const src = el.attrs?.src ?? '';
      parts.push(`![${alt}](${src})`);
    } else if (el.type === 'media') {
      const alt = el.attrs?.alt ?? '';
      const src = el.attrs?.src ?? '';
      parts.push(`[${alt || 'media'}](${src})`);
    }
  }
  return parts.join('\n\n');
}

function inlineContentToMarkdown(children: any[]): string {
  const parts: string[] = [];
  for (const child of children) {
    if (child.type === 'paragraph' || child.type === 'heading') {
      parts.push(inlineContentToMarkdown(child.children));
      continue;
    }
    if (isTextNode(child)) {
      let text = child.text;
      const marks = child.marks ?? [];
      const hasBold = marks.some((m) => m.type === 'bold');
      const hasItalic = marks.some((m) => m.type === 'italic');
      const hasCode = marks.some((m) => m.type === 'code');
      const link = marks.find((m) => m.type === 'link');
      if (hasCode) text = `\`${text}\``;
      if (hasBold) text = `**${text}**`;
      if (hasItalic) text = `*${text}*`;
      if (link) text = `[${text}](${link.attrs?.href ?? ''})`;
      parts.push(text);
    } else if (child.type === 'hard_break') {
      parts.push('  \n');
    } else if (child.type === 'mention') {
      parts.push(`@${child.attrs?.name ?? ''}`);
    }
  }
  return parts.join('');
}

function tableToMarkdown(table: any): string {
  const rows = table.children;
  if (rows.length === 0) return '';
  const colCount = rows[0].children.length;
  const lines: string[] = [];
  const headerRow = rows[0];
  const headerCells = headerRow.children.map((c: any) => inlineContentToMarkdown(c.children).trim());
  lines.push(`| ${headerCells.join(' | ')} |`);
  lines.push(`| ${Array(colCount).fill('---').join(' | ')} |`);
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const cells = row.children.map((c: any) => inlineContentToMarkdown(c.children).trim());
    lines.push(`| ${cells.join(' | ')} |`);
  }
  return lines.join('\n');
}
