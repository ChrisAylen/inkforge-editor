/**
 * Autosave.
 *
 * Periodically persists the document to a storage backend.
 * The storage backend is pluggable (localStorage by default, or a custom one).
 */
import type { Doc } from './types';
import { docToJSON } from './types';

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class LocalStorageBackend implements StorageBackend {
  constructor(private prefix = 'rte-autosave') {}

  getItem(key: string): string | null {
    try {
      return localStorage.getItem(`${this.prefix}:${key}`);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(`${this.prefix}:${key}`, value);
    } catch {
      // storage may be unavailable (private mode, quota exceeded) — ignore
    }
  }

  removeItem(key: string): void {
    try {
      localStorage.removeItem(`${this.prefix}:${key}`);
    } catch {
      // ignore
    }
  }
}

export class AutosaveStore {
  private backend: StorageBackend;
  private key: string;

  constructor(backend: StorageBackend, key = 'document') {
    this.backend = backend;
    this.key = key;
  }

  save(doc: Doc, meta: Record<string, any> = {}): void {
    const payload = JSON.stringify({
      doc: docToJSON(doc),
      savedAt: Date.now(),
      meta,
    });
    this.backend.setItem(this.key, payload);
  }

  load(): { doc: Doc; savedAt: number; meta: Record<string, any> } | null {
    const raw = this.backend.getItem(this.key);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.doc) return null;
      const doc = JSON.parse(parsed.doc);
      return { doc, savedAt: parsed.savedAt ?? 0, meta: parsed.meta ?? {} };
    } catch {
      return null;
    }
  }

  clear(): void {
    this.backend.removeItem(this.key);
  }
}

/** Autosave scheduler. */
export class AutosaveScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private delay: number;
  private onSave: () => void;

  constructor(delay = 2000, onSave: () => void = () => {}) {
    this.delay = delay;
    this.onSave = onSave;
  }

  /** Schedule a save (debounced). */
  schedule(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.onSave();
    }, this.delay);
  }

  /** Cancel any pending save. */
  cancel(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** Flush immediately. */
  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      this.onSave();
    }
  }
}
