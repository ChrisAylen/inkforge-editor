/**
 * RichTextEditor — the main React component.
 *
 * Renders the editor with a toolbar, a contentEditable surface, status bar,
 * and supports slash commands, mentions, source editing, dark mode, fullscreen,
 * autosave, import/export, and drag-and-drop image upload.
 */
import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { Editor } from '../editor/editor';
import { LocalStorageBackend } from '../editor/autosave';
import { Events } from '../editor/events';
import type { Selection } from '../editor/types';
import { parseHTML } from '../editor/html/parse';
import { serializeHTML } from '../editor/html/serialize';
import { sanitizeDoc } from '../editor/sanitize';
import {
  toggleMark, setBlockType, insertHorizontalRule, insertList, toggleTask,
  insertLink, removeLink, insertImage, insertMedia, insertTable,
  selectAll, insertMention,
} from '../editor/commands';
import { restoreSelection, getBrowserSelection } from './selection-restore';
import { applyMarkdownShortcut, applyMarkdownShortcutToDoc } from '../editor/markdown';
import { endOfBlock, collapsedSelection } from '../editor/selection';
import { findBlockAt, cloneDoc, getNodeAt, getTablePosition } from '../editor/model';
import type { Comment } from '../editor/comments';
import type { TrackedInsertion, TrackedDeletion } from '../editor/trackChanges';
import { Toolbar } from './Toolbar';
import './themes.css';

export interface RichTextEditorProps {
  content?: string;
  className?: string;
  placeholder?: string;
  darkMode?: boolean;
  onChange?: (html: string) => void;
  onSelectionChange?: (selection: Selection) => void;
  onWordCount?: (words: number, chars: number) => void;
  autosaveKey?: string;
  autosaveDelay?: number;
  enableAutosave?: boolean;
  showStatusBar?: boolean;
  showToolbar?: boolean;
  readOnly?: boolean;
  maxWidth?: string;
  distractionFree?: boolean;
  toolbarGroups?: string[];
}

const SLASH_ITEMS: Array<{ icon: string; label: string; description: string; action: (editor: Editor) => void }> = [
  { icon: 'H1', label: 'Heading 1', description: 'Large heading', action: (e) => e.runCommand(setBlockType('heading', { level: 1 }), 'heading1') },
  { icon: 'H2', label: 'Heading 2', description: 'Medium heading', action: (e) => e.runCommand(setBlockType('heading', { level: 2 }), 'heading2') },
  { icon: 'H3', label: 'Heading 3', description: 'Small heading', action: (e) => e.runCommand(setBlockType('heading', { level: 3 }), 'heading3') },
  { icon: 'P', label: 'Paragraph', description: 'Normal text', action: (e) => e.runCommand(setBlockType('paragraph'), 'paragraph') },
  { icon: 'Q', label: 'Blockquote', description: 'Quote from another source', action: (e) => e.runCommand(setBlockType('blockquote'), 'blockquote') },
  { icon: 'C', label: 'Code block', description: 'Monospace code', action: (e) => e.runCommand(setBlockType('code_block'), 'code_block') },
  { icon: '—', label: 'Horizontal rule', description: 'Divider line', action: (e) => e.runCommand(insertHorizontalRule(), 'hr') },
  { icon: '•', label: 'Bullet list', description: 'Unordered list', action: (e) => e.runCommand(insertList('bullet'), 'bulletList') },
  { icon: '1.', label: 'Numbered list', description: 'Ordered list', action: (e) => e.runCommand(insertList('numbered'), 'numberedList') },
  { icon: '☑', label: 'Task list', description: 'Checklist', action: (e) => e.runCommand(insertList('task'), 'taskList') },
];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content = '',
  className = '',
  placeholder = 'Start writing...',
  darkMode = false,
  onChange,
  onWordCount,
  autosaveKey,
  autosaveDelay = 2000,
  enableAutosave = false,
  showStatusBar = true,
  showToolbar = true,
  distractionFree = false,
  toolbarGroups,
  readOnly = false,
  maxWidth,
}) => {
  const editorRef = useRef<Editor | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [, forceUpdate] = useState(0);
  const [showSource, setShowSource] = useState(false);
  const [sourceValue, setSourceValue] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [isDistractionFree, setIsDistractionFree] = useState(distractionFree);
  const [isDark, setIsDark] = useState(darkMode);
  const [slashMenu, setSlashMenu] = useState<{ visible: boolean; query: string; position: { top: number; left: number } }>({ visible: false, query: '', position: { top: 0, left: 0 } });
  const [slashSelectedIndex, setSlashSelectedIndex] = useState(0);
  const [mentionMenu, setMentionMenu] = useState<{ visible: boolean; query: string; position: { top: number; left: number } }>({ visible: false, query: '', position: { top: 0, left: 0 } });
  const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);
  const [dialog, setDialog] = useState<null | 'link' | 'image' | 'media' | 'table' | 'mention'>(null);
  const [dialogValue, setDialogValue] = useState('');
  const [dialogValue2, setDialogValue2] = useState('');
  const [dialogValue3, setDialogValue3] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [linkEditMode, setLinkEditMode] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [autosaveRecovery, setAutosaveRecovery] = useState<{ savedAt: number } | null>(null);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [showTrackChanges, setShowTrackChanges] = useState(false);
  const [trackChanges, setTrackChanges] = useState<{ insertions: TrackedInsertion[]; deletions: TrackedDeletion[] }>({ insertions: [], deletions: [] });
  const [trackChangesEnabled, setTrackChangesEnabled] = useState(false);
  const [tableToolbar, setTableToolbar] = useState<{ visible: boolean; tablePath: number[]; rowIndex: number; colIndex: number; align: string; background: string; colWidths: number[] } | null>(null);
  const [importExportDialog, setImportExportDialog] = useState<null | 'import' | 'export'>(null);
  const [importExportValue, setImportExportValue] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  void isDragOver;
  const [floatingToolbar, setFloatingToolbar] = useState<{ visible: boolean; position: { top: number; left: number } }>({ visible: false, position: { top: 0, left: 0 } });
  const [findReplace, setFindReplace] = useState<{ visible: boolean; query: string; replaceQuery: string; currentIndex: number; totalMatches: number }>({ visible: false, query: '', replaceQuery: '', currentIndex: -1, totalMatches: 0 });
  const [imageToolbar, setImageToolbar] = useState<{ visible: boolean; path: number[]; src: string; alt: string; width: number; align: string; caption: string } | null>(null);
  const isApplyingRef = useRef(false);
  const savedSelectionRef = useRef<{ anchor: { path: number[]; offset: number }; focus: { path: number[]; offset: number } } | null>(null);

  const renderContent = useCallback(() => {
    const editor = editorRef.current;
    const el = contentRef.current;
    if (!editor || !el) return;
    const html = editor.exportHTML();
    el.innerHTML = html;
  }, []);

  // Re-render when dark mode changes
  useEffect(() => {
    setIsDark(darkMode);
  }, [darkMode]);

  // Re-render content when leaving source mode
  useEffect(() => {
    if (!showSource) {
      renderContent();
    }
  }, [showSource, renderContent]);

  const updateCounts = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    setWordCount(editor.getWordCount());
    setCharCount(editor.getCharacterCount());
  }, []);

  // Initialize editor
  useEffect(() => {
    const editor = new Editor({
      content: content || '<p></p>',
      autosaveKey,
      autosaveDelay,
      autosaveEnabled: enableAutosave,
      storageBackend: enableAutosave ? new LocalStorageBackend() : undefined,
    });
    editorRef.current = editor;

    const handler = () => {
      forceUpdate((n) => n + 1);
      const html = editor.exportHTML();
      onChange?.(html);
      const words = editor.getWordCount();
      const chars = editor.getCharacterCount();
      setWordCount(words);
      setCharCount(chars);
      onWordCount?.(words, chars);
    };
    editor.on(Events.CHANGE, handler);
    editor.on(Events.TRANSACTION, handler);

    // Check for autosave recovery
    if (enableAutosave) {
      const savedAt = editor.hasAutosave();
      if (savedAt !== null && savedAt > 0) {
        setAutosaveRecovery({ savedAt });
      }
    }

    renderContent();
    updateCounts();

    return () => {
      editor.destroy();
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const handleChange = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = el_innerHTML();
    if (html !== undefined) {
      const before = editor.getDocument();
      const parsed = parseHTML(html);
      const sanitized = sanitizeDoc(parsed);
      editor.commitInput(before, sanitized, 'input');
    }
    updateCounts();
    onChange?.(editor.exportHTML());
  }, [onChange, updateCounts]);

  const el_innerHTML = (): string | undefined => {
    return contentRef.current?.innerHTML;
  };

  // Sync the editor's selection with the browser selection
  const syncSelection = useCallback(() => {
    const editor = editorRef.current;
    const el = contentRef.current;
    if (!editor || !el) return;
    const sel = getBrowserSelection(el);
    if (!sel) return;
    try {
      editor.setSelection({
        anchor: { path: sel.anchorPath, offset: sel.anchorOffset },
        focus: { path: sel.focusPath, offset: sel.focusOffset },
      });
    } catch {
      // Selection may be in an invalid state — ignore
    }
  }, []);

  const runCommand = useCallback((command: any, label: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    syncSelection();
    editor.runCommand(command, label);
    renderContent();
    restoreSelection(contentRef.current!, editor.getSelection());
    updateCounts();
    onChange?.(editor.exportHTML());
  }, [renderContent, updateCounts, onChange, syncSelection]);


  // Sync selection on document selectionchange events
  useEffect(() => {
    const handler = () => {
        const el = contentRef.current;
      if (!el) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      // Only sync if the selection is inside the contentEditable
      let node: Node | null = sel.anchorNode;
      while (node && node !== el) {
        node = node.parentNode;
      }
      if (node !== el) return;
      syncSelection();
    };
    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, [syncSelection]);

  const handleInput = useCallback(() => {
    const editor = editorRef.current;
    const el = contentRef.current;
    if (!editor || !el) return;
    if (isApplyingRef.current) return;

    syncSelection();

    // Check for slash command / mention — look at text since the last block start
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const anchor = selection.anchorNode;
      if (anchor) {
        const parent = anchor.parentElement;
        if (parent) {
          // Text from the start of the block to the cursor
          const textRange = document.createRange();
          try {
            textRange.selectNodeContents(parent);
            textRange.setEnd(anchor, selection.anchorOffset);
            const textBeforeCursor = textRange.toString();
            // Slash command detection — slash at start of block, or after whitespace
            const slashMatch = textBeforeCursor.match(/(?:^|\s)\/(\w*)$/);
            if (slashMatch) {
              const rect = range.getBoundingClientRect();
              setSlashMenu({
                visible: true,
                query: slashMatch[1],
                position: { top: rect.bottom + 4, left: rect.left },
              });
              return;
            }
            // Mention detection — @ at start of block, or after whitespace
            const mentionMatch = textBeforeCursor.match(/(?:^|\s)@(\w*)$/);
            if (mentionMatch) {
              const rect = range.getBoundingClientRect();
              setMentionMenu({
                visible: true,
                query: mentionMatch[1],
                position: { top: rect.bottom + 4, left: rect.left },
              });
              return;
            }
          } catch {
            // Selection may be in a detached node — ignore
          }
        }
      }
    }
    setSlashMenu((m) => ({ ...m, visible: false }));
    setMentionMenu((m) => ({ ...m, visible: false }));

    handleChange();
    // Refresh track changes panel if it's open
    if (editor.isTrackChangesEnabled()) {
      setTrackChanges(editor.getTrackChanges());
    }
  }, [handleChange, syncSelection]);

  // Paste as plain text (Ctrl+Shift+V)
  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    // Check if Ctrl+Shift+V was pressed (plain text paste)
    const isPlainPaste = (e.nativeEvent as any).ctrlKey && (e.nativeEvent as any).shiftKey;
    if (isPlainPaste) {
      e.preventDefault();
      const text = e.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, text);
      return;
    }
    // Clean paste — strip formatting from Word/Google Docs
    const html = e.clipboardData.getData('text/html');
    if (html) {
      e.preventDefault();
      // Parse and re-serialize to clean the HTML
      const parsed = parseHTML(html);
      const sanitized = sanitizeDoc(parsed);
      const cleanHtml = serializeHTML(sanitized);
      document.execCommand('insertHTML', false, cleanHtml);
    }
  }, []);

  // Floating toolbar on selection
  const handleSelectionChange = useCallback(() => {
    syncSelection();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      setFloatingToolbar((t) => ({ ...t, visible: false }));
      return;
    }
    const range = selection.getRangeAt(0);
    const text = range.toString();
    if (!text || text.trim().length === 0) {
      setFloatingToolbar((t) => ({ ...t, visible: false }));
      return;
    }
    // Only show if selection is inside the content editable
    const el = contentRef.current;
    if (!el) return;
    let node: Node | null = range.commonAncestorContainer;
    while (node && node !== el) {
      node = node.parentNode;
    }
    if (node !== el) {
      setFloatingToolbar((t) => ({ ...t, visible: false }));
      return;
    }
    const rect = range.getBoundingClientRect();
    setFloatingToolbar({
      visible: true,
      position: { top: rect.top - 48, left: rect.left + rect.width / 2 - 100 },
    });
  }, [syncSelection]);

  // Find/replace
  const handleFindReplace = useCallback((query: string) => {
    const el = contentRef.current;
    if (!el) return;
    if (!query.trim()) {
      setFindReplace((f) => ({ ...f, visible: true, query: '', totalMatches: 0, currentIndex: -1 }));
      return;
    }
    // Count matches
    const text = el.textContent ?? '';
    const lowerQuery = query.toLowerCase();
    const lowerText = text.toLowerCase();
    let count = 0;
    let idx = 0;
    while ((idx = lowerText.indexOf(lowerQuery, idx)) !== -1) {
      count++;
      idx += lowerQuery.length;
    }
    setFindReplace((f) => ({ ...f, visible: true, query, totalMatches: count, currentIndex: count > 0 ? 0 : -1 }));
  }, []);

  const handleReplace = useCallback(() => {
    const el = contentRef.current;
    if (!el || !findReplace.query.trim()) return;
    const text = el.textContent ?? '';
    const lowerQuery = findReplace.query.toLowerCase();
    const lowerText = text.toLowerCase();
    const idx = lowerText.indexOf(lowerQuery);
    if (idx === -1) return;
    // Replace via execCommand
    const range = document.createRange();
    // Find the text node containing the match
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    let charCount = 0;
    let targetNode: Node | null = null;
    let targetOffset = 0;
    while ((node = walker.nextNode())) {
      const nodeLen = node.textContent?.length ?? 0;
      if (charCount + nodeLen > idx && charCount <= idx) {
        targetNode = node;
        targetOffset = idx - charCount;
        break;
      }
      charCount += nodeLen;
    }
    if (targetNode) {
      range.setStart(targetNode, targetOffset);
      range.setEnd(targetNode, targetOffset + findReplace.query.length);
      range.deleteContents();
      range.insertNode(document.createTextNode(findReplace.replaceQuery));
      handleChange();
      handleFindReplace(findReplace.query);
    }
  }, [findReplace, handleChange, handleFindReplace]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const editor = editorRef.current;
    if (!editor) return;

    // Slash menu navigation
    if (slashMenu.visible) {
      const items = SLASH_ITEMS.filter((item) => item.label.toLowerCase().includes(slashMenu.query.toLowerCase()));
      if (e.key === 'Escape') {
        setSlashMenu((m) => ({ ...m, visible: false }));
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashSelectedIndex((i) => Math.min(items.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashSelectedIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'Enter') {
        if (items.length > 0) {
          e.preventDefault();
          const item = items[Math.min(slashSelectedIndex, items.length - 1)];
          // Remove the slash text
          const el = contentRef.current;
          if (el) {
            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0);
              const parent = range.startContainer.parentElement;
              if (parent) {
                const blockText = parent.textContent ?? '';
                const slashIndex = blockText.indexOf('/');
                if (slashIndex >= 0) {
                  range.setStart(range.startContainer, 0);
                  range.setEnd(range.endContainer, range.endContainer.textContent?.length ?? 0);
                  range.deleteContents();
                }
              }
            }
          }
          item.action(editor);
          renderContent();
          restoreSelection(contentRef.current!, editor.getSelection());
          setSlashMenu((m) => ({ ...m, visible: false }));
          setSlashSelectedIndex(0);
          return;
        }
      }
    }

    // Mention menu navigation
    if (mentionMenu.visible) {
      const results = editor.searchMentionables(mentionMenu.query).slice(0, 5);
      if (e.key === 'Escape') {
        setMentionMenu((m) => ({ ...m, visible: false }));
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionSelectedIndex((i) => Math.min(results.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionSelectedIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'Enter') {
        if (results.length > 0) {
          e.preventDefault();
          const mention = results[Math.min(mentionSelectedIndex, results.length - 1)];
          // Remove the @mention text
          const el = contentRef.current;
          if (el) {
            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
              const range = selection.getRangeAt(0);
              const parent = range.startContainer.parentElement;
              if (parent) {
                const blockText = parent.textContent ?? '';
                const mentionIndex = blockText.indexOf('@');
                if (mentionIndex >= 0) {
                  range.setStart(range.startContainer, 0);
                  range.setEnd(range.endContainer, range.endContainer.textContent?.length ?? 0);
                  range.deleteContents();
                }
              }
            }
          }
          runCommand(insertMention(mention.name, mention.id, mention.email), 'mention');
          setMentionMenu((m) => ({ ...m, visible: false }));
          setMentionSelectedIndex(0);
          return;
        }
      }
    }

    // Markdown shortcuts — trigger on space after a trigger at the start of a block
    if (e.key === ' ') {
      const el = contentRef.current;
      if (el) {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const anchor = selection.anchorNode;
          const parent = anchor?.parentElement;
          if (parent) {
            const textRange = document.createRange();
            try {
              textRange.selectNodeContents(parent);
              textRange.setEnd(anchor, selection.anchorOffset);
              const textBeforeCursor = textRange.toString();
              const result = applyMarkdownShortcut(textBeforeCursor);
              if (result) {
                e.preventDefault();
                syncSelection();
                const editor = editorRef.current!;
                const sel = editor.getSelection();
                const blockIndex = sel.anchor.path[0] ?? 0;
                const newDoc = applyMarkdownShortcutToDoc(editor.getDocument(), [blockIndex], textBeforeCursor);
                if (newDoc) {
                  editor.setDocument(newDoc, { recordHistory: true, label: 'markdown' });
                  const newBlock = editor.getDocument().children[blockIndex];
                  if (newBlock) {
                    const endPos = endOfBlock(editor.getDocument(), [blockIndex]);
                    editor.setSelection(collapsedSelection(endPos));
                  }
                  renderContent();
                  restoreSelection(contentRef.current!, editor.getSelection());
                  return;
                }
              }
            } catch {
              // Selection may be in a detached node — ignore
            }
          }
        }
      }
    }

    // Automatic URL detection — convert a trailing URL into a link on space
    if (e.key === ' ') {
      const el = contentRef.current;
      if (el) {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const anchor = selection.anchorNode;
          const parent = anchor?.parentElement;
          if (parent) {
            const textRange = document.createRange();
            try {
              textRange.selectNodeContents(parent);
              textRange.setEnd(anchor, selection.anchorOffset);
              const textBeforeCursor = textRange.toString();
              const urlMatch = textBeforeCursor.match(/(https?:\/\/[^\s]+)$/);
              if (urlMatch && urlMatch[1].length > 7) {
                const url = urlMatch[1];
                e.preventDefault();
                syncSelection();
                const editor = editorRef.current!;
                const sel = editor.getSelection();
                const blockIndex = sel.anchor.path[0] ?? 0;
                const block = editor.getDocument().children[blockIndex] as any;
                if (block && block.type !== 'code_block') {
                  // Find the URL text node and wrap it in a link mark
                  const newDoc = cloneDoc(editor.getDocument());
                  const newBlock = newDoc.children[blockIndex] as any;
                  const textNode = newBlock.children?.find?.((c: any) => c.type === 'text' && c.text.includes(url));
                  if (textNode) {
                    const idx = textNode.text.indexOf(url);
                    const before = textNode.text.slice(0, idx);
                    const after = textNode.text.slice(idx + url.length);
                    const newChildren: any[] = [];
                    if (before) newChildren.push({ type: 'text', text: before, marks: [] });
                    newChildren.push({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] });
                    if (after) newChildren.push({ type: 'text', text: after, marks: [] });
                    newBlock.children = newChildren;
                    editor.setDocument(newDoc, { recordHistory: true, label: 'url-detect' });
                    renderContent();
                    const endPos = endOfBlock(editor.getDocument(), [blockIndex]);
                    editor.setSelection(collapsedSelection(endPos));
                    restoreSelection(contentRef.current!, editor.getSelection());
                    return;
                  }
                }
              }
            } catch {
              // ignore
            }
          }
        }
      }
    }

    // Keyboard shortcuts
    if (e.ctrlKey || e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 'b':
          e.preventDefault();
          runCommand(toggleMark('bold'), 'bold');
          return;
        case 'i':
          e.preventDefault();
          runCommand(toggleMark('italic'), 'italic');
          return;
        case 'u':
          e.preventDefault();
          runCommand(toggleMark('underline'), 'underline');
          return;
        case 'k':
          e.preventDefault();
          setDialog('link');
          return;
        case 'z':
          e.preventDefault();
          if (e.shiftKey) {
            editor.redo();
          } else {
            editor.undo();
          }
          renderContent();
          restoreSelection(contentRef.current!, editor.getSelection());
          return;
        case 'y':
          e.preventDefault();
          editor.redo();
          renderContent();
          restoreSelection(contentRef.current!, editor.getSelection());
          return;
        case 'a':
          e.preventDefault();
          runCommand(selectAll(), 'selectAll');
          return;
        case 's':
          e.preventDefault();
          editor.enableAutosave(autosaveDelay);
          return;
        case 'f':
          e.preventDefault();
          handleFindReplace('');
          return;
      }
    }

    // Escape closes menus
    if (e.key === 'Escape') {
      setSlashMenu((m) => ({ ...m, visible: false }));
      setMentionMenu((m) => ({ ...m, visible: false }));
      setDialog(null);
    }
  }, [slashMenu, mentionMenu, runCommand, renderContent, autosaveDelay]);

  const handleSelectAll = useCallback(() => {
    runCommand(selectAll(), 'selectAll');
  }, [runCommand]);

  const handleToggleSource = useCallback(() => {
    if (showSource) {
      // Apply the source — re-render is handled by the useEffect below
      const editor = editorRef.current;
      if (editor) {
        editor.importHTML(sourceValue, { recordHistory: false });
      }
    } else {
      setSourceValue(editorRef.current?.exportHTML() ?? '');
    }
    setShowSource((s) => !s);
  }, [showSource, sourceValue]);

  const handleToggleFullscreen = useCallback(() => {
    setFullscreen((f) => !f);
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    setIsDark((d) => !d);
  }, []);

  const handleInsertLink = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      syncSelection();
      savedSelectionRef.current = editor.getSelection();
    }
    setDialogValue('');
    setDialogError('');
    setLinkEditMode(false);
    setDialog('link');
  }, [syncSelection]);

  const handleInsertImage = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      syncSelection();
      savedSelectionRef.current = editor.getSelection();
    }
    setDialogValue('');
    setDialogError('');
    setDialog('image');
  }, [syncSelection]);

  const handleInsertMedia = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      syncSelection();
      savedSelectionRef.current = editor.getSelection();
    }
    setDialogValue('');
    setDialogValue2('video');
    setDialogError('');
    setDialog('media');
  }, [syncSelection]);

  const handleInsertTable = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      syncSelection();
      savedSelectionRef.current = editor.getSelection();
    }
    setDialogValue('3');
    setDialogValue2('3');
    setDialogError('');
    setDialog('table');
  }, [syncSelection]);

  const handleInsertMention = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      syncSelection();
      savedSelectionRef.current = editor.getSelection();
    }
    setDialogValue('');
    setDialogError('');
    setDialog('mention');
  }, [syncSelection]);

  const handleDialogSubmit = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    // Restore the saved selection — the dialog may have changed the browser selection
    if (savedSelectionRef.current) {
      const saved = savedSelectionRef.current;
      editor.setSelection(saved);
      savedSelectionRef.current = null;
      // Restore the browser selection so syncSelection in runCommand captures the correct range
      restoreSelection(contentRef.current!, editor.getSelection());
    }

    if (dialog === 'link') {
      if (!dialogValue.trim()) {
        setDialogError('Please enter a URL');
        return;
      }
      runCommand(insertLink(dialogValue.trim()), 'link');
      setDialog(null);
    } else if (dialog === 'image') {
      if (!dialogValue.trim()) {
        setDialogError('Please enter an image URL');
        return;
      }
      runCommand(insertImage(dialogValue.trim()), 'image');
      setDialog(null);
    } else if (dialog === 'media') {
      if (!dialogValue.trim()) {
        setDialogError('Please enter a media URL');
        return;
      }
      runCommand(insertMedia(dialogValue.trim(), dialogValue2 as 'video' | 'audio' | 'embed'), 'media');
      setDialog(null);
    } else if (dialog === 'table') {
      const rows = parseInt(dialogValue, 10) || 3;
      const cols = parseInt(dialogValue2, 10) || 3;
      runCommand(insertTable(rows, cols), 'table');
      setDialog(null);
    } else if (dialog === 'mention') {
      if (!dialogValue.trim()) {
        setDialogError('Please enter a name');
        return;
      }
      runCommand(insertMention(dialogValue.trim(), `user-${Date.now()}`), 'mention');
      setDialog(null);
    }
  }, [dialog, dialogValue, dialogValue2, runCommand]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'];
      const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
      if (!ALLOWED_TYPES.includes(file.type)) {
        setUploadError(`Unsupported file type: ${file.type || 'unknown'}. Allowed: PNG, JPEG, GIF, WebP, SVG.`);
        return;
      }
      if (file.size > MAX_SIZE) {
        setUploadError(`File too large: ${(file.size / 1024 / 1024).toFixed(1)} MB. Maximum is 5 MB.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        runCommand(insertImage(dataUrl), 'image');
      };
      reader.onerror = () => {
        setUploadError('Failed to read file.');
      };
      reader.readAsDataURL(file);
    }
  }, [runCommand]);

  const handleMentionSelect = useCallback((mentionable: { id: string; name: string; email?: string }) => {
    const el = contentRef.current;
    if (el) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const parent = range.startContainer.parentElement;
        if (parent) {
          const blockText = parent.textContent ?? '';
          const mentionIndex = blockText.indexOf('@');
          if (mentionIndex >= 0) {
            range.setStart(range.startContainer, 0);
            range.setEnd(range.endContainer, range.endContainer.textContent?.length ?? 0);
            range.deleteContents();
          }
        }
      }
    }
    runCommand(insertMention(mentionable.name, mentionable.id, mentionable.email), 'mention');
    setMentionMenu((m) => ({ ...m, visible: false }));
  }, [runCommand]);

  const handleSlashSelect = useCallback((item: typeof SLASH_ITEMS[0]) => {
    const el = contentRef.current;
    if (el) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const parent = range.startContainer.parentElement;
        if (parent) {
          const blockText = parent.textContent ?? '';
          const slashIndex = blockText.indexOf('/');
          if (slashIndex >= 0) {
            range.setStart(range.startContainer, 0);
            range.setEnd(range.endContainer, range.endContainer.textContent?.length ?? 0);
            range.deleteContents();
          }
        }
      }
    }
    item.action(editorRef.current!);
    renderContent();
    restoreSelection(contentRef.current!, editorRef.current!.getSelection());
    setSlashMenu((m) => ({ ...m, visible: false }));
  }, [renderContent]);

  const handleContentClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target && target.tagName === 'INPUT' && target.getAttribute('type') === 'checkbox') {
      e.preventDefault();
      e.stopPropagation();
      runCommand(toggleTask(), 'task');
      return;
    }
    // Image click — show image toolbar
    const img = target?.closest?.('img');
    if (img) {
      const editor = editorRef.current;
      if (editor) {
        syncSelection();
        const sel = editor.getSelection();
        const doc = editor.getDocument();
        const found = findBlockAt(doc, sel.anchor);
        if (found && found.block.type === 'image') {
          const attrs = found.block.attrs ?? {};
          setImageToolbar({
            visible: true,
            path: [found.blockIndex],
            src: attrs.src ?? '',
            alt: attrs.alt ?? '',
            width: Number(attrs.width) || 0,
            align: attrs.align ?? 'center',
            caption: attrs.caption ?? '',
          });
          return;
        }
      }
    }
    // Table cell click — show table toolbar
    const cell = target?.closest?.('td, th');
    if (cell) {
      const editor = editorRef.current;
      if (editor) {
        syncSelection();
        const sel = editor.getSelection();
        const doc = editor.getDocument();
        const pos = getTablePosition(doc, sel.anchor);
        if (pos) {
          const table = getNodeAt(doc, pos.tablePath) as any;
          const colWidths = Array.isArray(table?.attrs?.colWidths) ? table.attrs.colWidths : [];
          const cellNode = getNodeAt(doc, [...pos.tablePath, pos.row, pos.col]) as any;
          setTableToolbar({
            visible: true,
            tablePath: pos.tablePath,
            rowIndex: pos.row,
            colIndex: pos.col,
            align: cellNode?.attrs?.align ?? 'left',
            background: cellNode?.attrs?.background ?? '',
            colWidths,
          });
          return;
        }
      }
    }

    // Link click — show link dialog pre-filled for editing
    const link = target?.closest?.('a');
    if (link) {
      e.preventDefault();
      const href = link.getAttribute('href') ?? '';
      const editor = editorRef.current;
      if (editor) savedSelectionRef.current = editor.getSelection();
      setDialogValue(href);
      setDialogError('');
      setLinkEditMode(true);
      setDialog('link');
      return;
    }
    setImageToolbar(null);
    setTableToolbar(null);
  }, [runCommand, syncSelection]);

  const updateImageAttr = useCallback((attrs: Record<string, any>) => {
    const editor = editorRef.current;
    if (!editor || !imageToolbar) return;
    const doc = editor.getDocument();
    const newDoc = cloneDoc(doc);
    const image = getNodeAt(newDoc, imageToolbar.path);
    if (image && image.type === 'image') {
      image.attrs = { ...image.attrs, ...attrs };
      editor.setDocument(newDoc, { recordHistory: true, label: 'updateImage' });
    }
    renderContent();
    setImageToolbar((t) => (t ? { ...t, ...attrs } : t));
  }, [imageToolbar, renderContent]);

  const updateTableAttr = useCallback((attrs: Record<string, any>) => {
    const editor = editorRef.current;
    if (!editor || !tableToolbar) return;
    const doc = editor.getDocument();
    const newDoc = cloneDoc(doc);
    const table = getNodeAt(newDoc, tableToolbar.tablePath) as any;
    if (!table) return;
    if (attrs.colWidths) {
      table.attrs = { ...table.attrs, colWidths: attrs.colWidths };
    } else {
      // Update the cell at the current position
      const row = table.children[tableToolbar.rowIndex] as any;
      if (row && row.children[tableToolbar.colIndex]) {
        const cell = row.children[tableToolbar.colIndex] as any;
        cell.attrs = { ...cell.attrs, ...attrs };
      }
    }
    editor.setDocument(newDoc, { recordHistory: true, label: 'updateTable' });
    renderContent();
    setTableToolbar((t) => (t ? { ...t, ...attrs } : t));
  }, [tableToolbar, renderContent]);

  const resizeColumnWidth = useCallback((newWidth: number) => {
    if (!tableToolbar) return;
    const colWidths = [...tableToolbar.colWidths];
    if (colWidths.length === 0) return;
    colWidths[tableToolbar.colIndex] = Math.max(5, Math.min(95, newWidth));
    const total = colWidths.reduce((a, b) => a + b, 0);
    const normalized = colWidths.map((w) => Math.round((w / total) * 10000) / 100);
    updateTableAttr({ colWidths: normalized });
  }, [tableToolbar, updateTableAttr]);

  useEffect(() => {
    setSlashSelectedIndex(0);
  }, [slashMenu.query, slashMenu.visible]);

  useEffect(() => {
    setMentionSelectedIndex(0);
  }, [mentionMenu.query, mentionMenu.visible]);

  const filteredSlashItems = useMemo(() => {
    if (!slashMenu.visible) return [];
    return SLASH_ITEMS.filter((item) => item.label.toLowerCase().includes(slashMenu.query.toLowerCase()));
  }, [slashMenu]);

  const mentionResults = useMemo(() => {
    const editor = editorRef.current;
    if (!editor || !mentionMenu.visible) return [];
    return editor.searchMentionables(mentionMenu.query).slice(0, 5);
  }, [mentionMenu]);

  useEffect(() => {
    if (!uploadError) return;
    const t = setTimeout(() => setUploadError(''), 5000);
    return () => clearTimeout(t);
  }, [uploadError]);

  const handleRestoreAutosave = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      editor.loadAutosave();
      renderContent();
      updateCounts();
    }
    setAutosaveRecovery(null);
  }, [renderContent, updateCounts]);

  const handleDiscardAutosave = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      editor.clearAutosave();
    }
    setAutosaveRecovery(null);
  }, []);

  const refreshComments = useCallback(() => {
    const editor = editorRef.current;
    if (editor) setComments(editor.getComments());
  }, []);

  const handleAddComment = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || !newCommentText.trim()) return;
    editor.addComment(newCommentText.trim(), 'You');
    setNewCommentText('');
    refreshComments();
  }, [newCommentText, refreshComments]);

  const handleResolveComment = useCallback((id: string) => {
    const editor = editorRef.current;
    if (editor) {
      editor.resolveComment(id);
      refreshComments();
    }
  }, [refreshComments]);

  const handleRemoveComment = useCallback((id: string) => {
    const editor = editorRef.current;
    if (editor) {
      editor.removeComment(id);
      refreshComments();
    }
  }, [refreshComments]);

  const refreshTrackChanges = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      setTrackChanges(editor.getTrackChanges());
      setTrackChangesEnabled(editor.isTrackChangesEnabled());
    }
  }, []);

  const handleToggleTrackChanges = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editor.isTrackChangesEnabled()) {
      editor.disableTrackChanges();
    } else {
      editor.enableTrackChanges('You');
    }
    refreshTrackChanges();
  }, [refreshTrackChanges]);

  const handleAcceptTrackChange = useCallback((id: string) => {
    const editor = editorRef.current;
    if (editor) {
      editor.acceptTrackChange(id);
      renderContent();
      refreshTrackChanges();
    }
  }, [renderContent, refreshTrackChanges]);

  const handleRejectTrackChange = useCallback((id: string) => {
    const editor = editorRef.current;
    if (editor) {
      editor.rejectTrackChange(id);
      renderContent();
      refreshTrackChanges();
    }
  }, [renderContent, refreshTrackChanges]);

  const handleOpenImport = useCallback(() => {
    setImportExportValue('');
    setImportExportDialog('import');
  }, []);

  const handleOpenExport = useCallback(() => {
    const editor = editorRef.current;
    if (editor) setImportExportValue(editor.exportHTML());
    setImportExportDialog('export');
  }, []);

  const handleImportApply = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || !importExportValue.trim()) return;
    editor.importHTML(importExportValue);
    renderContent();
    updateCounts();
    setImportExportDialog(null);
    setImportExportValue('');
  }, [importExportValue, renderContent, updateCounts]);

  const handleExportCopy = useCallback(() => {
    const editor = editorRef.current;
    if (editor) {
      navigator.clipboard?.writeText(editor.exportHTML()).catch(() => {});
    }
  }, []);

  const handleDialogKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const dialog = (e.currentTarget as HTMLElement).querySelector('.rte-dialog, .rte-comments-panel, .rte-track-changes-panel, .rte-autosave-recovery');
    if (!dialog) return;
    const focusable = dialog.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])');
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement;
    if (e.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (active === last || !dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  }, []);

  const containerClass = [
    'rte-editor',
    className,
    fullscreen ? 'rte-fullscreen' : '',
    isDark ? 'rte-dark' : '',
    isDistractionFree ? 'rte-distraction-free' : '',
  ].filter(Boolean).join(' ');

  const toolbarProps = {
    editor: editorRef.current!,
    onAction: (_label: string) => {
      renderContent();
      restoreSelection(contentRef.current!, editorRef.current!.getSelection());
      updateCounts();
      onChange?.(editorRef.current!.exportHTML());
    },
    darkMode: isDark,
    onToggleDarkMode: handleToggleDarkMode,
    fullscreen,
    onToggleFullscreen: handleToggleFullscreen,
    distractionFree: isDistractionFree,
    onToggleDistractionFree: () => setIsDistractionFree((d) => !d),
    toolbarGroups,
    showSource,
    onToggleSource: handleToggleSource,
    onInsertImage: handleInsertImage,
    onInsertMedia: handleInsertMedia,
    onInsertTable: handleInsertTable,
    onInsertLink: handleInsertLink,
    onInsertMention: handleInsertMention,
    onSelectAll: handleSelectAll,
    wordCount,
    charCount,
  };

  return (
    <div
      className={containerClass}
      data-theme={isDark ? 'dark' : 'light'}
      onKeyDown={handleDialogKeyDown}
      style={maxWidth ? { maxWidth } : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <a href="#rte-content" className="rte-skip-link" onClick={(e) => { e.preventDefault(); contentRef.current?.focus(); }}>Skip to content</a>

      {showToolbar && !showSource && !isDistractionFree && editorRef.current && (
        <Toolbar {...toolbarProps} />
      )}

      {showSource ? (
        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <textarea
            className="rte-source-editor"
            value={sourceValue}
            onChange={(e) => setSourceValue(e.target.value)}
            spellCheck={false}
          />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="rte-dialog-button" onClick={handleToggleSource}>Cancel</button>
            <button type="button" className="rte-dialog-button primary" onClick={handleToggleSource}>Apply</button>
          </div>
        </div>
      ) : (
        <div
          ref={contentRef}
          id="rte-content"
          className="rte-content"
          contentEditable={!readOnly}
          suppressContentEditableWarning
          data-placeholder={placeholder}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onClick={handleContentClick}
          onMouseUp={handleSelectionChange}
          onKeyUp={handleSelectionChange}
          onFocus={syncSelection}
          onBlur={() => {
            setSlashMenu((m) => ({ ...m, visible: false }));
            setMentionMenu((m) => ({ ...m, visible: false }));
          }}
          role="textbox"
          aria-multiline="true"
          aria-label="Rich text editor"
        />
      )}

      {/* Floating toolbar */}
      {floatingToolbar.visible && (
        <div className="rte-floating-toolbar" style={{ position: 'fixed', top: floatingToolbar.position.top, left: floatingToolbar.position.left }}>
          <button type="button" className="rte-floating-button" title="Bold" onMouseDown={(e) => { e.preventDefault(); runCommand(toggleMark('bold'), 'bold'); }}>B</button>
          <button type="button" className="rte-floating-button" title="Italic" onMouseDown={(e) => { e.preventDefault(); runCommand(toggleMark('italic'), 'italic'); }}>I</button>
          <button type="button" className="rte-floating-button" title="Underline" onMouseDown={(e) => { e.preventDefault(); runCommand(toggleMark('underline'), 'underline'); }}>U</button>
          <button type="button" className="rte-floating-button" title="Strikethrough" onMouseDown={(e) => { e.preventDefault(); runCommand(toggleMark('strikethrough'), 'strikethrough'); }}>S</button>
          <button type="button" className="rte-floating-button" title="Link" onMouseDown={(e) => { e.preventDefault(); setDialog('link'); }}>🔗</button>
        </div>
      )}

      {/* Image toolbar */}
      {imageToolbar && imageToolbar.visible && (
        <div className="rte-image-toolbar" role="toolbar" aria-label="Image options">
          <img src={imageToolbar.src} alt="" style={{ maxHeight: 48, maxWidth: 80, borderRadius: 4, objectFit: 'cover' }} />
          <div className="rte-image-toolbar-controls">
            <div className="rte-image-toolbar-row">
              <span className="rte-image-toolbar-label">Align</span>
              <button type="button" className={`rte-button ${imageToolbar.align === 'left' ? 'active' : ''}`} title="Align left" onClick={() => updateImageAttr({ align: 'left' })}>L</button>
              <button type="button" className={`rte-button ${imageToolbar.align === 'center' ? 'active' : ''}`} title="Align center" onClick={() => updateImageAttr({ align: 'center' })}>C</button>
              <button type="button" className={`rte-button ${imageToolbar.align === 'right' ? 'active' : ''}`} title="Align right" onClick={() => updateImageAttr({ align: 'right' })}>R</button>
            </div>
            <div className="rte-image-toolbar-row">
              <span className="rte-image-toolbar-label">Width</span>
              <input type="range" min="100" max="1200" step="10" value={imageToolbar.width || 600} onChange={(e) => updateImageAttr({ width: Number(e.target.value) })} />
              <span className="rte-image-toolbar-value">{imageToolbar.width || 600}px</span>
            </div>
            <div className="rte-image-toolbar-row">
              <span className="rte-image-toolbar-label">Alt</span>
              <input type="text" placeholder="Alt text" value={imageToolbar.alt} onChange={(e) => updateImageAttr({ alt: e.target.value })} />
            </div>
            <div className="rte-image-toolbar-row">
              <span className="rte-image-toolbar-label">Caption</span>
              <input type="text" placeholder="Caption" value={imageToolbar.caption} onChange={(e) => updateImageAttr({ caption: e.target.value })} />
            </div>
            <div className="rte-image-toolbar-row">
              <button type="button" className="rte-dialog-button" onClick={() => setImageToolbar(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Table toolbar */}
      {tableToolbar && tableToolbar.visible && (
        <div className="rte-image-toolbar" role="toolbar" aria-label="Table options">
          <div className="rte-image-toolbar-controls">
            <div className="rte-image-toolbar-row">
              <span className="rte-image-toolbar-label">Align</span>
              <button type="button" className={`rte-button ${tableToolbar.align === 'left' ? 'active' : ''}`} title="Align left" onClick={() => updateTableAttr({ align: 'left' })}>L</button>
              <button type="button" className={`rte-button ${tableToolbar.align === 'center' ? 'active' : ''}`} title="Align center" onClick={() => updateTableAttr({ align: 'center' })}>C</button>
              <button type="button" className={`rte-button ${tableToolbar.align === 'right' ? 'active' : ''}`} title="Align right" onClick={() => updateTableAttr({ align: 'right' })}>R</button>
            </div>
            <div className="rte-image-toolbar-row">
              <span className="rte-image-toolbar-label">Background</span>
              <input type="color" value={tableToolbar.background || '#ffffff'} onChange={(e) => updateTableAttr({ background: e.target.value })} aria-label="Cell background colour" />
              <button type="button" className="rte-dialog-button" onClick={() => updateTableAttr({ background: '' })}>Clear</button>
            </div>
            {tableToolbar.colWidths.length > 0 && (
              <div className="rte-image-toolbar-row">
                <span className="rte-image-toolbar-label">Col width</span>
                <input type="range" min="5" max="80" step="1" value={tableToolbar.colWidths[tableToolbar.colIndex] ?? 10} onChange={(e) => resizeColumnWidth(Number(e.target.value))} />
                <span className="rte-image-toolbar-value">{tableToolbar.colWidths[tableToolbar.colIndex] ?? 10}%</span>
              </div>
            )}
            <div className="rte-image-toolbar-row">
              <button type="button" className="rte-dialog-button" onClick={() => setTableToolbar(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Find/replace dialog */}
      {findReplace.visible && (
        <div className="rte-dialog-backdrop" onClick={() => setFindReplace((f) => ({ ...f, visible: false }))}>
          <div className="rte-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Find and replace">
            <h2>Find &amp; Replace</h2>
            <input
              type="text"
              placeholder="Find..."
              value={findReplace.query}
              onChange={(e) => handleFindReplace(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleFindReplace(findReplace.query); if (e.key === 'Escape') setFindReplace((f) => ({ ...f, visible: false })); }}
              autoFocus
            />
            <input
              type="text"
              placeholder="Replace with..."
              value={findReplace.replaceQuery}
              onChange={(e) => setFindReplace((f) => ({ ...f, replaceQuery: e.target.value }))}
            />
            <div style={{ fontSize: 12, color: 'var(--rte-text-muted)', marginBottom: 8 }}>
              {findReplace.totalMatches > 0 ? `${findReplace.currentIndex + 1} of ${findReplace.totalMatches} matches` : findReplace.query ? 'No matches' : ''}
            </div>
            <div className="rte-dialog-actions">
              <button type="button" className="rte-dialog-button" onClick={() => setFindReplace((f) => ({ ...f, visible: false }))}>Close</button>
              <button type="button" className="rte-dialog-button" onClick={handleReplace} disabled={!findReplace.query.trim() || findReplace.totalMatches === 0}>Replace</button>
              <button type="button" className="rte-dialog-button primary" onClick={handleReplace} disabled={!findReplace.query.trim() || findReplace.totalMatches === 0}>Replace all</button>
            </div>
          </div>
        </div>
      )}

      {/* Slash command menu */}
      {slashMenu.visible && filteredSlashItems.length > 0 && (
        <div className="rte-slash-menu" style={{ position: 'fixed', top: slashMenu.position.top, left: slashMenu.position.left }}>
          {filteredSlashItems.map((item, idx) => (
            <button
              key={item.label}
              type="button"
              className={`rte-slash-item ${idx === slashSelectedIndex ? 'selected' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); handleSlashSelect(item); }}
            >
              <span className="rte-slash-item-icon">{item.icon}</span>
              <span>
                <div style={{ fontWeight: 500 }}>{item.label}</div>
                <div style={{ fontSize: 11, color: 'var(--rte-text-muted)' }}>{item.description}</div>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Mention menu */}
      {mentionMenu.visible && mentionResults.length > 0 && (
        <div className="rte-mention-menu" style={{ position: 'fixed', top: mentionMenu.position.top, left: mentionMenu.position.left }}>
          {mentionResults.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              className={`rte-mention-item ${idx === mentionSelectedIndex ? 'selected' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); handleMentionSelect(m); }}
            >
              <span className="rte-mention-avatar">{m.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
              <span>
                <div style={{ fontWeight: 500 }}>{m.name}</div>
                {m.email && <div style={{ fontSize: 11, color: 'var(--rte-text-muted)' }}>{m.email}</div>}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Autosave recovery prompt */}
      {autosaveRecovery && (
        <div className="rte-autosave-recovery" role="alert">
          <span>A previous autosave was found ({new Date(autosaveRecovery.savedAt).toLocaleString()}). Restore it?</span>
          <div className="rte-autosave-recovery-actions">
            <button type="button" className="rte-dialog-button" onClick={handleDiscardAutosave}>Discard</button>
            <button type="button" className="rte-dialog-button primary" onClick={handleRestoreAutosave}>Restore</button>
          </div>
        </div>
      )}

      {/* Upload error toast */}
      {uploadError && (
        <div className="rte-upload-error" role="alert">
          <span>{uploadError}</span>
          <button type="button" onClick={() => setUploadError('')} aria-label="Dismiss">×</button>
        </div>
      )}

      {/* Status bar */}
      {showStatusBar && !showSource && !isDistractionFree && (
        <div className="rte-status-bar">
          <span>{wordCount} words · {charCount} characters</span>
          <button type="button" className="rte-status-bar-button" onClick={() => { setShowComments((v) => !v); refreshComments(); }} aria-label="Toggle comments">
            Comments ({comments.filter((c) => !c.resolved).length})
          </button>
          <button type="button" className={`rte-status-bar-button ${trackChangesEnabled ? 'active' : ''}`} onClick={handleToggleTrackChanges} aria-label="Toggle track changes">
            {trackChangesEnabled ? 'Tracking' : 'Track changes'}
          </button>
          <button type="button" className="rte-status-bar-button" onClick={() => { setShowTrackChanges((v) => !v); refreshTrackChanges(); }} aria-label="Toggle track changes panel">
            Changes ({trackChanges.insertions.length + trackChanges.deletions.filter((d) => d.status === 'pending').length})
          </button>
          <button type="button" className="rte-status-bar-button" onClick={handleOpenImport} aria-label="Import HTML">Import</button>
          <button type="button" className="rte-status-bar-button" onClick={handleOpenExport} aria-label="Export HTML">Export</button>
          <span>{isDark ? 'Dark' : 'Light'} mode</span>
        </div>
      )}

      {/* Comments panel */}
      {showComments && !showSource && (
        <div className="rte-comments-panel" role="complementary" aria-label="Comments">
          <div className="rte-comments-panel-header">
            <h3>Comments</h3>
            <button type="button" className="rte-comments-close" onClick={() => setShowComments(false)} aria-label="Close comments">×</button>
          </div>
          <div className="rte-comments-input">
            <textarea
              placeholder="Add a comment..."
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddComment(); }}
              rows={2}
            />
            <button type="button" className="rte-dialog-button primary" onClick={handleAddComment} disabled={!newCommentText.trim()}>Add comment</button>
          </div>
          <div className="rte-comments-list">
            {comments.length === 0 && <div className="rte-comments-empty">No comments yet.</div>}
            {comments.map((c) => (
              <div key={c.id} className={`rte-comment ${c.resolved ? 'resolved' : ''}`}>
                <div className="rte-comment-header">
                  <span className="rte-comment-author">{c.author}</span>
                  <span className="rte-comment-date">{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <p className="rte-comment-text">{c.text}</p>
                <div className="rte-comment-actions">
                  {!c.resolved && (
                    <button type="button" className="rte-comment-action" onClick={() => handleResolveComment(c.id)}>Resolve</button>
                  )}
                  <button type="button" className="rte-comment-action" onClick={() => handleRemoveComment(c.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Track changes panel */}
      {showTrackChanges && !showSource && (
        <div className="rte-track-changes-panel" role="complementary" aria-label="Track changes">
          <div className="rte-track-changes-panel-header">
            <h3>Track changes</h3>
            <button type="button" className="rte-comments-close" onClick={() => setShowTrackChanges(false)} aria-label="Close track changes">×</button>
          </div>
          <div className="rte-track-changes-list">
            {trackChanges.insertions.length === 0 && trackChanges.deletions.filter((d) => d.status === 'pending').length === 0 && (
              <div className="rte-comments-empty">No tracked changes.</div>
            )}
            {trackChanges.insertions.map((ins) => (
              <div key={ins.id} className="rte-track-change">
                <div className="rte-track-change-type">Insertion</div>
                <p className="rte-track-change-text"><ins>{ins.text}</ins></p>
                <div className="rte-track-change-meta">{ins.author} · {new Date(ins.createdAt).toLocaleString()}</div>
                <div className="rte-track-change-actions">
                  <button type="button" className="rte-comment-action" onClick={() => handleAcceptTrackChange(ins.id)}>Accept</button>
                  <button type="button" className="rte-comment-action" onClick={() => handleRejectTrackChange(ins.id)}>Reject</button>
                </div>
              </div>
            ))}
            {trackChanges.deletions.filter((d) => d.status === 'pending').map((del) => (
              <div key={del.id} className="rte-track-change">
                <div className="rte-track-change-type">Deletion</div>
                <p className="rte-track-change-text"><del>{del.text}</del></p>
                <div className="rte-track-change-meta">{del.author} · {new Date(del.createdAt).toLocaleString()}</div>
                <div className="rte-track-change-actions">
                  <button type="button" className="rte-comment-action" onClick={() => handleAcceptTrackChange(del.id)}>Accept</button>
                  <button type="button" className="rte-comment-action" onClick={() => handleRejectTrackChange(del.id)}>Reject</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Import/Export dialog */}
      {importExportDialog && (
        <div className="rte-dialog-backdrop" onClick={() => setImportExportDialog(null)}>
          <div className="rte-dialog" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={importExportDialog === 'import' ? 'Import HTML' : 'Export HTML'}>
            <h2>{importExportDialog === 'import' ? 'Import HTML' : 'Export HTML'}</h2>
            <textarea
              className="rte-source-editor"
              value={importExportValue}
              onChange={(e) => setImportExportValue(e.target.value)}
              readOnly={importExportDialog === 'export'}
              rows={12}
              spellCheck={false}
            />
            <div className="rte-dialog-actions">
              {importExportDialog === 'export' && (
                <button type="button" className="rte-dialog-button" onClick={handleExportCopy}>Copy</button>
              )}
              <button type="button" className="rte-dialog-button" onClick={() => setImportExportDialog(null)}>Close</button>
              {importExportDialog === 'import' && (
                <button type="button" className="rte-dialog-button primary" onClick={handleImportApply} disabled={!importExportValue.trim()}>Import</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dialogs */}
      {dialog && (
        <div className="rte-dialog-backdrop" onClick={() => setDialog(null)}>
          <div className="rte-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Insert ${dialog}`}>
            {dialog === 'link' && (
              <>
                <h2>{linkEditMode ? 'Edit link' : 'Insert link'}</h2>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={dialogValue}
                  onChange={(e) => setDialogValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleDialogSubmit(); if (e.key === 'Escape') setDialog(null); }}
                  autoFocus
                />
                {dialogError && <div style={{ color: '#dc2626', fontSize: 12, marginBottom: 8 }}>{dialogError}</div>}
                <div className="rte-dialog-actions">
                  {linkEditMode && (
                    <button type="button" className="rte-dialog-button" style={{ color: '#dc2626' }} onClick={() => { runCommand(removeLink(), 'removeLink'); setDialog(null); }}>Remove</button>
                  )}
                  <button type="button" className="rte-dialog-button" onClick={() => setDialog(null)}>Cancel</button>
                  <button type="button" className="rte-dialog-button primary" onClick={handleDialogSubmit}>{linkEditMode ? 'Save' : 'Insert'}</button>
                </div>
              </>
            )}
            {dialog === 'image' && (
              <>
                <h2>Insert image</h2>
                <input
                  type="url"
                  placeholder="https://example.com/image.png"
                  value={dialogValue}
                  onChange={(e) => setDialogValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleDialogSubmit(); if (e.key === 'Escape') setDialog(null); }}
                  autoFocus
                />
                {dialogError && <div style={{ color: '#dc2626', fontSize: 12, marginBottom: 8 }}>{dialogError}</div>}
                <div className="rte-dialog-actions">
                  <button type="button" className="rte-dialog-button" onClick={() => setDialog(null)}>Cancel</button>
                  <button type="button" className="rte-dialog-button primary" onClick={handleDialogSubmit}>Insert</button>
                </div>
              </>
            )}
            {dialog === 'media' && (
              <>
                <h2>Insert media</h2>
                <select value={dialogValue2} onChange={(e) => setDialogValue2(e.target.value)}>
                  <option value="video">Video</option>
                  <option value="audio">Audio</option>
                  <option value="embed">Embed</option>
                </select>
                <input
                  type="url"
                  placeholder="https://example.com/video.mp4"
                  value={dialogValue}
                  onChange={(e) => setDialogValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleDialogSubmit(); if (e.key === 'Escape') setDialog(null); }}
                  autoFocus
                />
                {dialogError && <div style={{ color: '#dc2626', fontSize: 12, marginBottom: 8 }}>{dialogError}</div>}
                <div className="rte-dialog-actions">
                  <button type="button" className="rte-dialog-button" onClick={() => setDialog(null)}>Cancel</button>
                  <button type="button" className="rte-dialog-button primary" onClick={handleDialogSubmit}>Insert</button>
                </div>
              </>
            )}
            {dialog === 'table' && (
              <>
                <h2>Insert table</h2>
                <label style={{ fontSize: 13, color: 'var(--rte-text-muted)', display: 'block', marginBottom: 4 }}>Rows</label>
                <input type="number" min="1" max="20" value={dialogValue} onChange={(e) => setDialogValue(e.target.value)} />
                <label style={{ fontSize: 13, color: 'var(--rte-text-muted)', display: 'block', marginBottom: 4 }}>Columns</label>
                <input type="number" min="1" max="10" value={dialogValue2} onChange={(e) => setDialogValue2(e.target.value)} />
                {dialogError && <div style={{ color: '#dc2626', fontSize: 12, marginBottom: 8 }}>{dialogError}</div>}
                <div className="rte-dialog-actions">
                  <button type="button" className="rte-dialog-button" onClick={() => setDialog(null)}>Cancel</button>
                  <button type="button" className="rte-dialog-button primary" onClick={handleDialogSubmit}>Insert</button>
                </div>
              </>
            )}
            {dialog === 'mention' && (
              <>
                <h2>Insert mention</h2>
                <input
                  type="text"
                  placeholder="Name"
                  value={dialogValue}
                  onChange={(e) => setDialogValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleDialogSubmit(); if (e.key === 'Escape') setDialog(null); }}
                  autoFocus
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={dialogValue3}
                  onChange={(e) => setDialogValue3(e.target.value)}
                />
                {dialogError && <div style={{ color: '#dc2626', fontSize: 12, marginBottom: 8 }}>{dialogError}</div>}
                <div className="rte-dialog-actions">
                  <button type="button" className="rte-dialog-button" onClick={() => setDialog(null)}>Cancel</button>
                  <button type="button" className="rte-dialog-button primary" onClick={handleDialogSubmit}>Insert</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

