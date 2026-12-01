/**
 * Comments and annotations.
 *
 * Comments are stored separately from the document model and anchored to
 * positions. They are not part of the document content.
 */
import type { Position } from './types';

export interface Comment {
  id: string;
  text: string;
  author: string;
  createdAt: number;
  /** The position this comment is anchored to. */
  anchor: Position;
  resolved: boolean;
  /** Whether the comment is a reply to another comment. */
  parentId?: string;
}

export class CommentStore {
  private comments: Comment[] = [];

  constructor(initial: Comment[] = []) {
    this.comments = [...initial];
  }

  get all(): Comment[] {
    return [...this.comments];
  }

  get unresolved(): Comment[] {
    return this.comments.filter((c) => !c.resolved);
  }

  get(id: string): Comment | undefined {
    return this.comments.find((c) => c.id === id);
  }

  add(text: string, author: string, anchor: Position, parentId?: string): Comment {
    const comment: Comment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text,
      author,
      createdAt: Date.now(),
      anchor: { path: [...anchor.path], offset: anchor.offset },
      resolved: false,
      parentId,
    };
    this.comments.push(comment);
    return comment;
  }

  resolve(id: string): boolean {
    const comment = this.comments.find((c) => c.id === id);
    if (!comment) return false;
    comment.resolved = true;
    return true;
  }

  unresolve(id: string): boolean {
    const comment = this.comments.find((c) => c.id === id);
    if (!comment) return false;
    comment.resolved = false;
    return true;
  }

  remove(id: string): boolean {
    const before = this.comments.length;
    this.comments = this.comments.filter((c) => c.id !== id);
    return this.comments.length < before;
  }

  update(id: string, patch: Partial<Pick<Comment, 'text' | 'resolved'>>): boolean {
    const comment = this.comments.find((c) => c.id === id);
    if (!comment) return false;
    if (patch.text !== undefined) comment.text = patch.text;
    if (patch.resolved !== undefined) comment.resolved = patch.resolved;
    return true;
  }

  toJSON(): Comment[] {
    return [...this.comments];
  }

  static fromJSON(json: string): CommentStore {
    const parsed = JSON.parse(json);
    const store = new CommentStore();
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.text === 'string' && item.anchor) {
          store.comments.push({
            id: item.id ?? `comment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            text: item.text,
            author: item.author ?? 'Unknown',
            createdAt: item.createdAt ?? Date.now(),
            anchor: { path: [...(item.anchor.path ?? [])], offset: item.anchor.offset ?? 0 },
            resolved: Boolean(item.resolved),
            parentId: item.parentId,
          });
        }
      }
    }
    return store;
  }
}
