import { describe, it, expect } from 'vitest';
import { Editor } from '../../src/editor/editor';
import { toggleMark } from '../../src/editor/commands';

describe('Independent editor instances', () => {
  it('two editors maintain independent documents', () => {
    const ed1 = new Editor({ content: '<p>Editor one</p>' });
    const ed2 = new Editor({ content: '<p>Editor two</p>' });
    expect(ed1.getText()).toContain('Editor one');
    expect(ed2.getText()).toContain('Editor two');
    expect(ed1.getText()).not.toContain('Editor two');
    expect(ed2.getText()).not.toContain('Editor one');
  });

  it('commands in one editor do not affect the other', () => {
    const ed1 = new Editor({ content: '<p>Shared text</p>' });
    const ed2 = new Editor({ content: '<p>Shared text</p>' });
    // Select all in ed1 and bold
    ed1.runCommand(toggleMark('bold'), 'bold');
    // ed2 should be unaffected
    const ed2Html = ed2.exportHTML();
    expect(ed2Html).not.toContain('<strong>');
    expect(ed1.exportHTML()).toContain('<strong>');
  });

  it('history is independent between editors', () => {
    const ed1 = new Editor({ content: '<p>One</p>' });
    const ed2 = new Editor({ content: '<p>Two</p>' });
    ed1.runCommand(toggleMark('bold'), 'bold');
    expect(ed1.canUndo()).toBe(true);
    expect(ed2.canUndo()).toBe(false);
  });

  it('comments are independent between editors', () => {
    const ed1 = new Editor({ content: '<p>One</p>' });
    const ed2 = new Editor({ content: '<p>Two</p>' });
    ed1.addComment('Comment on one', 'Author');
    expect(ed1.getComments()).toHaveLength(1);
    expect(ed2.getComments()).toHaveLength(0);
  });

  it('track changes are independent between editors', () => {
    const ed1 = new Editor({ content: '<p>One</p>' });
    const ed2 = new Editor({ content: '<p>Two</p>' });
    ed1.enableTrackChanges('Author');
    ed2.enableTrackChanges('Author');
    // Both editors start with no tracked changes
    expect(ed1.getTrackChanges().insertions).toHaveLength(0);
    expect(ed2.getTrackChanges().insertions).toHaveLength(0);
  });
});
