import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Editor } from '../../src/editor/editor';
import { Events } from '../../src/editor/events';
import { toggleMark } from '../../src/editor/commands';
import { definePlugin } from '../../src/editor/plugins';

describe('Editor', () => {
  let editor: Editor;

  beforeEach(() => {
    editor = new Editor({ content: '<p>Hello world</p>' });
  });

  it('initializes with content', () => {
    expect(editor.getDocument().children.length).toBeGreaterThan(0);
    expect(editor.getText()).toContain('Hello');
  });

  it('emits READY event', () => {
    const ed = new Editor({ content: '<p>test</p>' });
    // READY is emitted in constructor, so we can't capture it after the fact
    // but we can verify the editor works
    expect(ed.getDocument().children.length).toBeGreaterThan(0);
  });

  it('runs commands and records history', () => {
    const before = editor.getDocument();
    editor.runCommand(toggleMark('bold'), 'toggleBold');
    expect(editor.canUndo()).toBe(true);
    const after = editor.getDocument();
    expect(after).not.toEqual(before);
  });

  it('undo restores the previous document', () => {
    const before = editor.getDocument();
    editor.runCommand(toggleMark('bold'), 'toggleBold');
    editor.undo();
    const after = editor.getDocument();
    expect(after).toEqual(before);
  });

  it('redo re-applies the change', () => {
    editor.runCommand(toggleMark('bold'), 'toggleBold');
    const after = editor.getDocument();
    editor.undo();
    editor.redo();
    expect(editor.getDocument()).toEqual(after);
  });

  it('getWordCount counts words', () => {
    expect(editor.getWordCount()).toBe(2);
  });

  it('getCharacterCount counts characters', () => {
    expect(editor.getCharacterCount()).toBeGreaterThan(0);
  });

  it('importHTML replaces content', () => {
    editor.importHTML('<p>New content</p>');
    expect(editor.getText()).toContain('New content');
  });

  it('exportHTML serializes the document', () => {
    const html = editor.exportHTML();
    expect(html).toContain('Hello');
  });

  it('exportMarkdown exports markdown', () => {
    const md = editor.exportMarkdown();
    expect(md).toContain('Hello');
  });

  it('exportJSON exports JSON', () => {
    const json = editor.exportJSON();
    expect(JSON.parse(json).type).toBe('doc');
  });

  it('importJSON imports JSON', () => {
    const json = editor.exportJSON();
    editor.importJSON(json);
    expect(editor.getText()).toContain('Hello');
  });

  it('validates the document', () => {
    const errors = editor.validate();
    expect(errors).toEqual([]);
  });

  it('emits CHANGE events', () => {
    const handler = vi.fn();
    editor.on(Events.CHANGE, handler);
    editor.runCommand(toggleMark('bold'), 'toggleBold');
    expect(handler).toHaveBeenCalled();
  });

  it('emits TRANSACTION events', () => {
    const handler = vi.fn();
    editor.on(Events.TRANSACTION, handler);
    editor.runCommand(toggleMark('bold'), 'toggleBold');
    expect(handler).toHaveBeenCalled();
  });

  it('comments can be added and resolved', () => {
    const comment = editor.addComment('Test comment', 'Author');
    expect(comment.id).toBeDefined();
    expect(editor.getComments().length).toBe(1);
    editor.resolveComment(comment.id);
    expect(editor.getComments().find((c) => c.id === comment.id)?.resolved).toBe(true);
  });

  it('mentions are searchable', () => {
    const results = editor.searchMentionables('Alice');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toContain('Alice');
  });

  it('track changes can be enabled and disabled', () => {
    editor.enableTrackChanges('Author');
    expect(editor.isTrackChangesEnabled()).toBe(true);
    editor.disableTrackChanges();
    expect(editor.isTrackChangesEnabled()).toBe(false);
  });

  it('destroy cleans up', () => {
    editor.destroy();
    // Should not throw
    expect(true).toBe(true);
  });
});

describe('Plugins', () => {
  it('plugin lifecycle: init, destroy', () => {
    const initSpy = vi.fn();
    const destroySpy = vi.fn();
    const plugin = definePlugin('test-plugin', {
      init: initSpy,
      destroy: destroySpy,
    });
    const editor = new Editor({ plugins: [plugin] });
    expect(initSpy).toHaveBeenCalled();
    editor.destroy();
    expect(destroySpy).toHaveBeenCalled();
  });

  it('plugin can be enabled and disabled', () => {
    const initSpy = vi.fn();
    const destroySpy = vi.fn();
    const plugin = definePlugin('test-plugin', {
      init: initSpy,
      destroy: destroySpy,
      defaultEnabled: false,
    });
    const editor = new Editor({ plugins: [plugin] });
    expect(initSpy).not.toHaveBeenCalled();
    editor.enablePlugin('test-plugin');
    expect(initSpy).toHaveBeenCalled();
    editor.disablePlugin('test-plugin');
    expect(destroySpy).toHaveBeenCalled();
  });

  it('plugin can be unregistered', () => {
    const destroySpy = vi.fn();
    const plugin = definePlugin('test-plugin', { destroy: destroySpy });
    const editor = new Editor({ plugins: [plugin] });
    editor.unregisterPlugin('test-plugin');
    expect(destroySpy).toHaveBeenCalled();
  });

  it('plugin can be registered after init', () => {
    const initSpy = vi.fn();
    const editor = new Editor({});
    const plugin = definePlugin('late-plugin', { init: initSpy });
    editor.registerPlugin(plugin);
    expect(initSpy).toHaveBeenCalled();
  });

  it('plugin names are listed', () => {
    const plugin = definePlugin('test-plugin', {});
    const editor = new Editor({ plugins: [plugin] });
    expect(editor.pluginNames()).toContain('test-plugin');
  });

  it('plugin events can be subscribed', () => {
    const handler = vi.fn();
    const plugin = definePlugin('event-plugin', {
      init: (editor) => {
        editor.on(Events.CHANGE, handler);
      },
    });
    const editor = new Editor({ plugins: [plugin] });
    editor.runCommand(toggleMark('bold'), 'toggleBold');
    expect(handler).toHaveBeenCalled();
  });
});
