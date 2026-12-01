/**
 * Tiny event emitter used by the editor and plugins.
 */
export type EventHandler<T = any> = (payload: T) => void;

export class EventEmitter {
  private listeners = new Map<string, Set<EventHandler>>();

  on<T = any>(event: string, handler: EventHandler<T>): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(handler);
    return () => this.off(event, handler);
  }

  once<T = any>(event: string, handler: EventHandler<T>): () => void {
    const wrapped: EventHandler<T> = (payload) => {
      this.off(event, wrapped);
      handler(payload);
    };
    this.on(event, wrapped);
    return () => this.off(event, wrapped);
  }

  off<T = any>(event: string, handler: EventHandler<T>): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(handler);
      if (set.size === 0) this.listeners.delete(event);
    }
  }

  emit<T = any>(event: string, payload?: T): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        handler(payload);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[events] handler for "${event}" threw:`, err);
      }
    }
  }

  removeAllListeners(): void {
    this.listeners.clear();
  }

  listenerCount(event?: string): number {
    if (event === undefined) {
      let total = 0;
      for (const set of this.listeners.values()) total += set.size;
      return total;
    }
    return this.listeners.get(event)?.size ?? 0;
  }
}

export const Events = {
  READY: 'ready',
  CHANGE: 'change',
  TRANSACTION: 'transaction',
  UNDO: 'undo',
  REDO: 'redo',
  SELECTION_CHANGE: 'selectionChange',
  COMMAND: 'command',
  COMMAND_EXECUTED: 'commandExecuted',
  SAVE: 'save',
  IMPORT: 'import',
  EXPORT: 'export',
  IMAGE_UPLOAD: 'imageUpload',
  LINK_CLICK: 'linkClick',
  MENTION_SELECTED: 'mentionSelected',
  SLASH_SELECTED: 'slashSelected',
  COMMENT_ADDED: 'commentAdded',
  COMMENT_REMOVED: 'commentRemoved',
  TRACK_CHANGE_ADDED: 'trackChangeAdded',
  TRACK_CHANGE_ACCEPTED: 'trackChangeAccepted',
  TRACK_CHANGE_REJECTED: 'trackChangeRejected',
  AUTO_SAVE: 'autoSave',
  ERROR: 'error',
} as const;

export type EditorEvent = typeof Events[keyof typeof Events];
