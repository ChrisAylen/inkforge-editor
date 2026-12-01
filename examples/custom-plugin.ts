/**
 * Example custom plugin.
 *
 * This plugin demonstrates:
 * - Listening to editor events
 * - Adding custom behavior (word count logging)
 * - Cleanup on destroy
 *
 * Usage:
 *   import { Editor } from '../src/editor';
 *   import { wordCountPlugin } from './examples/custom-plugin';
 *
 *   const editor = new Editor({
 *     content: '<p>Hello</p>',
 *     plugins: [wordCountPlugin()],
 *   });
 */
import { definePlugin, Events } from '../src/editor';
import type { Editor } from '../src/editor';

export function wordCountPlugin() {
  return definePlugin('word-count', {
    init: (editor: Editor) => {
      // Log word count on every change
      editor.on(Events.CHANGE, () => {
        const words = editor.getWordCount();
        const chars = editor.getCharacterCount();
        console.log(`[word-count] ${words} words, ${chars} characters`);
      });

      // Log undo/redo
      editor.on(Events.UNDO, () => console.log('[word-count] undo'));
      editor.on(Events.REDO, () => console.log('[word-count] redo'));
    },
    destroy: () => {
      // Cleanup — remove listeners if needed
      console.log('[word-count] plugin destroyed');
    },
  });
}

/**
 * Example: a plugin that tracks the last edited block.
 */
export function lastEditedBlockPlugin() {
  let lastEditedBlock: string | null = null;

  return definePlugin('last-edited-block', {
    init: (editor: Editor) => {
      editor.on(Events.TRANSACTION, () => {
        // Find the changed block (simplified — just track the document)
        lastEditedBlock = editor.exportHTML();
        console.log('[last-edited-block] document changed, length:', lastEditedBlock.length);
      });
    },
    destroy: () => {
      lastEditedBlock = null;
    },
  });
}
