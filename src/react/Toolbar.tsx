/**
 * Toolbar component — renders the editor's formatting controls.
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Editor } from '../editor/editor';
import {
  toggleMark, setMark, clearFormatting, setAlignment, indent, outdent,
  setBlockType, insertHorizontalRule, insertList, removeList,
  removeLink,
  addTableRowAfter, removeTableRow, addTableColumnAfter, removeTableColumn,
  mergeTableCells, splitTableCells, toggleHeaderRow, toggleHeaderColumn,
} from '../editor/commands';
import {
  BoldIcon, ItalicIcon, UnderlineIcon, StrikethroughIcon, SuperscriptIcon, SubscriptIcon,
  LinkIcon, RemoveLinkIcon, AlignLeftIcon, AlignCenterIcon, AlignRightIcon, AlignJustifyIcon,
  IndentIcon, OutdentIcon, BulletListIcon, NumberedListIcon, TaskListIcon,
  TableIcon, ImageIcon, VideoIcon, QuoteIcon, CodeIcon, HorizontalRuleIcon,
  UndoIcon, RedoIcon, MentionIcon, ClearFormattingIcon,
  TableRowIcon, TableColumnIcon, MergeCellsIcon, SplitCellsIcon, HeaderRowIcon, HeaderColumnIcon,
  SlashCommandIcon, SelectAllIcon, SourceIcon, WordCountIcon, FullscreenIcon,
  DarkModeIcon, LightModeIcon, FocusIcon,
} from './icons';

export interface ToolbarProps {
  editor: Editor;
  onAction: (label: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onToggleFullscreen: () => void;
  onToggleDistractionFree?: () => void;
  distractionFree?: boolean;
  toolbarGroups?: string[];
  onToggleSource: () => void;
  onInsertImage: () => void;
  onInsertMedia: () => void;
  onInsertTable: () => void;
  onInsertLink: () => void;
  onInsertMention: () => void;
  onSelectAll: () => void;
}

const FONT_FAMILIES = [
  'Arial, sans-serif',
  'Georgia, serif',
  'Times New Roman, serif',
  'Courier New, monospace',
  'Verdana, sans-serif',
  'Trebuchet MS, sans-serif',
  'Comic Sans MS, cursive',
];

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '40px', '48px'];

function Dropdown({ trigger, children, align = 'left' }: { trigger: React.ReactNode; children: (close: () => void) => React.ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div className="rte-dropdown" ref={ref} style={{ position: 'relative' }}>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" onClick={() => setOpen((o) => !o)} aria-haspopup="true" aria-expanded={open}>
        {trigger}
      </button>
      {open && (
        <div className="rte-menu" style={{ top: '100%', left: align === 'left' ? 0 : 'auto', right: align === 'right' ? 0 : 'auto', marginTop: 4 }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export const Toolbar: React.FC<ToolbarProps> = ({
  editor, onAction, darkMode, onToggleDarkMode, onToggleFullscreen,
  onToggleDistractionFree, distractionFree, toolbarGroups,
  onToggleSource, onInsertImage, onInsertMedia, onInsertTable,
  onInsertLink, onInsertMention, onSelectAll,
}) => {
  const show = (group: string) => !toolbarGroups || toolbarGroups.length === 0 || toolbarGroups.includes(group);
  const [textColor, setTextColor] = useState('#1e293b');
  const [bgColor, setBgColor] = useState('#ffff00');

  const run = useCallback((command: any, label: string) => {
    editor.runCommand(command, label);
    onAction(label);
  }, [editor, onAction]);

  const getBlockType = (): string => {
    const sel = editor.getSelection();
    const path = sel.anchor.path;
    // Find the top-level block
    const doc = editor.getDocument();
    const blockIndex = path[0] ?? 0;
    const block = doc.children[blockIndex];
    return block?.type ?? 'paragraph';
  };

  const blockType = getBlockType();

  return (
    <div className="rte-toolbar" role="toolbar" aria-label="Editor toolbar">
      {/* History */}
      {show('history') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Undo (Ctrl+Z)" onClick={() => { editor.undo(); onAction('undo'); }} disabled={!editor.canUndo()}>
          <UndoIcon />
        </button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Redo (Ctrl+Shift+Z)" onClick={() => { editor.redo(); onAction('redo'); }} disabled={!editor.canRedo()}>
          <RedoIcon />
        </button>
      </div>
      )}

      {/* Block type */}
      {show('block') && (
        <div className="rte-toolbar-group">
        <Dropdown trigger={<span style={{ fontSize: 12, fontWeight: 600 }}>{blockType === 'heading' ? `H${getHeadingLevel(editor)}` : blockType.charAt(0).toUpperCase() + blockType.slice(1)}</span>}>
          {(close) => (
            <>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('paragraph'), 'paragraph'); close(); }}>Paragraph</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('heading', { level: 1 }), 'heading1'); close(); }}>Heading 1</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('heading', { level: 2 }), 'heading2'); close(); }}>Heading 2</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('heading', { level: 3 }), 'heading3'); close(); }}>Heading 3</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('heading', { level: 4 }), 'heading4'); close(); }}>Heading 4</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('heading', { level: 5 }), 'heading5'); close(); }}>Heading 5</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('heading', { level: 6 }), 'heading6'); close(); }}>Heading 6</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('blockquote'), 'blockquote'); close(); }}>Blockquote</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-menu-item" onClick={() => { run(setBlockType('code_block'), 'code_block'); close(); }}>Code block</button>
            </>
          )}
        </Dropdown>
      </div>
      )}

      {/* Inline formatting */}
      {show('inline') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Bold (Ctrl+B)" onClick={() => run(toggleMark('bold'), 'bold')}><BoldIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Italic (Ctrl+I)" onClick={() => run(toggleMark('italic'), 'italic')}><ItalicIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Underline (Ctrl+U)" onClick={() => run(toggleMark('underline'), 'underline')}><UnderlineIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Strikethrough" onClick={() => run(toggleMark('strikethrough'), 'strikethrough')}><StrikethroughIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Superscript" onClick={() => run(toggleMark('superscript'), 'superscript')}><SuperscriptIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Subscript" onClick={() => run(toggleMark('subscript'), 'subscript')}><SubscriptIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Code" onClick={() => run(toggleMark('code'), 'code')}><CodeIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Clear formatting" onClick={() => run(clearFormatting(), 'clearFormatting')}><ClearFormattingIcon /></button>
      </div>
      )}

      {/* Font family and size */}
      {show('text') && (
        <div className="rte-toolbar-group">
        <select className="rte-button-select" title="Font family" onChange={(e) => { run(setMark('fontFamily', { value: e.target.value }), 'fontFamily'); }} defaultValue="">
          <option value="" disabled>Font</option>
          {FONT_FAMILIES.map((f) => <option key={f} value={f}>{f.split(',')[0]}</option>)}
        </select>
        <select className="rte-button-select" title="Font size" onChange={(e) => { run(setMark('fontSize', { value: e.target.value }), 'fontSize'); }} defaultValue="">
          <option value="" disabled>Size</option>
          {FONT_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      )}

      {/* Colors */}
      {show('text') && (
        <div className="rte-toolbar-group">
        <label className="rte-color-picker" title="Text color">
          <input type="color" value={textColor} onChange={(e) => { setTextColor(e.target.value); run(setMark('color', { value: e.target.value }), 'color'); }} />
          <span style={{ fontSize: 12 }}>A</span>
        </label>
        <label className="rte-color-picker" title="Background color">
          <input type="color" value={bgColor} onChange={(e) => { setBgColor(e.target.value); run(setMark('background', { value: e.target.value }), 'background'); }} />
          <span style={{ fontSize: 12 }}>B</span>
        </label>
      </div>
      )}

      {/* Alignment */}
      {show('text') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Align left" onClick={() => run(setAlignment('left'), 'alignLeft')}><AlignLeftIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Align center" onClick={() => run(setAlignment('center'), 'alignCenter')}><AlignCenterIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Align right" onClick={() => run(setAlignment('right'), 'alignRight')}><AlignRightIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Justify" onClick={() => run(setAlignment('justify'), 'alignJustify')}><AlignJustifyIcon /></button>
      </div>
      )}

      {/* Lists */}
      {show('lists') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Bullet list" onClick={() => run(insertList('bullet'), 'bulletList')}><BulletListIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Numbered list" onClick={() => run(insertList('numbered'), 'numberedList')}><NumberedListIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Task list" onClick={() => run(insertList('task'), 'taskList')}><TaskListIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Remove list" onClick={() => run(removeList(), 'removeList')}><SlashCommandIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Indent" onClick={() => run(indent(), 'indent')}><IndentIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Outdent" onClick={() => run(outdent(), 'outdent')}><OutdentIcon /></button>
      </div>
      )}

      {/* Links and media */}
      {show('links-media') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Insert link (Ctrl+K)" onClick={onInsertLink}><LinkIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Remove link" onClick={() => run(removeLink(), 'removeLink')}><RemoveLinkIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Insert image" onClick={onInsertImage}><ImageIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Insert media" onClick={onInsertMedia}><VideoIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Insert mention" onClick={onInsertMention}><MentionIcon /></button>
      </div>
      )}

      {/* Blocks */}
      {show('blocks') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Blockquote" onClick={() => run(setBlockType('blockquote'), 'blockquote')}><QuoteIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Code block" onClick={() => run(setBlockType('code_block'), 'codeBlock')}><CodeIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Horizontal rule" onClick={() => run(insertHorizontalRule(), 'hr')}><HorizontalRuleIcon /></button>
      </div>
      )}

      {/* Table */}
      {show('tables') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Insert table" onClick={onInsertTable}><TableIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Add row" onClick={() => run(addTableRowAfter(), 'addRow')}><TableRowIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Remove row" onClick={() => run(removeTableRow(), 'removeRow')}><TableRowIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Add column" onClick={() => run(addTableColumnAfter(), 'addColumn')}><TableColumnIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Remove column" onClick={() => run(removeTableColumn(), 'removeColumn')}><TableColumnIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Merge cells" onClick={() => run(mergeTableCells(), 'mergeCells')}><MergeCellsIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Split cells" onClick={() => run(splitTableCells(), 'splitCells')}><SplitCellsIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Toggle header row" onClick={() => run(toggleHeaderRow(), 'headerRow')}><HeaderRowIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Toggle header column" onClick={() => run(toggleHeaderColumn(), 'headerColumn')}><HeaderColumnIcon /></button>
      </div>
      )}

      {/* Document */}
      {show('document') && (
        <div className="rte-toolbar-group">
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Select all (Ctrl+A)" onClick={onSelectAll}><SelectAllIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Word count" onClick={() => onAction('wordCount')}><WordCountIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Toggle source view" onClick={onToggleSource}><SourceIcon /></button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title={darkMode ? 'Light mode' : 'Dark mode'} onClick={onToggleDarkMode}>{darkMode ? <LightModeIcon /> : <DarkModeIcon />}</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="rte-button" title="Fullscreen" onClick={onToggleFullscreen}><FullscreenIcon /></button>
        {onToggleDistractionFree && (
          <button type="button" onMouseDown={(e) => e.preventDefault()} className={`rte-button ${distractionFree ? 'active' : ''}`} title="Distraction-free mode" onClick={onToggleDistractionFree}><FocusIcon /></button>
        )}
      </div>
      )}
    </div>
  );
};

function getHeadingLevel(editor: Editor): number {
  const sel = editor.getSelection();
  const blockIndex = sel.anchor.path[0] ?? 0;
  const block = editor.getDocument().children[blockIndex];
  if (block?.type === 'heading') return block.attrs?.level ?? 1;
  return 1;
}
