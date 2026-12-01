/**
 * Mentions.
 *
 * A mention is a reference to a person. The editor keeps a list of mentionables;
 * when the user types "@", the mention plugin shows a dropdown and inserts a
 * mention node when a person is selected.
 */
export interface Mentionable {
  id: string;
  name: string;
  email?: string;
}

export class MentionStore {
  private mentionables: Mentionable[] = [];

  constructor(initial: Mentionable[] = []) {
    this.mentionables = [...initial];
  }

  get all(): Mentionable[] {
    return [...this.mentionables];
  }

  add(mentionable: Mentionable): void {
    if (this.mentionables.some((m) => m.id === mentionable.id)) return;
    this.mentionables.push(mentionable);
  }

  remove(id: string): boolean {
    const before = this.mentionables.length;
    this.mentionables = this.mentionables.filter((m) => m.id !== id);
    return this.mentionables.length < before;
  }

  search(query: string): Mentionable[] {
    const q = query.trim().toLowerCase();
    if (!q) return [...this.mentionables];
    return this.mentionables.filter(
      (m) => m.name.toLowerCase().includes(q) || (m.email ?? '').toLowerCase().includes(q)
    );
  }

  toJSON(): Mentionable[] {
    return [...this.mentionables];
  }

  static fromJSON(json: string): MentionStore {
    const parsed = JSON.parse(json);
    const store = new MentionStore();
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.name === 'string' && item.id) {
          store.mentionables.push({ id: item.id, name: item.name, email: item.email });
        }
      }
    }
    return store;
  }
}

/** Default demo mentionables. */
export const DEFAULT_MENTIONABLES: Mentionable[] = [
  { id: 'user-1', name: 'Alice Chen', email: 'alice@example.com' },
  { id: 'user-2', name: 'Bob Smith', email: 'bob@example.com' },
  { id: 'user-3', name: 'Carol Davis', email: 'carol@example.com' },
  { id: 'user-4', name: 'Dan Lee', email: 'dan@example.com' },
  { id: 'user-5', name: 'Eve Wilson', email: 'eve@example.com' },
];
