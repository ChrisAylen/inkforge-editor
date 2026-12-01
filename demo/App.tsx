import React, { useState, useCallback } from 'react';
import { RichTextEditor } from '../src/react/RichTextEditor';

const params = new URLSearchParams(window.location.search);
const multipleInstances = params.get('instances') === '2';

export const App: React.FC = () => {
  const [html, setHtml] = useState('<h1>Welcome to the Rich Text Editor</h1><p>This is a <strong>production-quality</strong> rich text editor built from scratch with TypeScript, React, and Vite.</p><p>Try the toolbar above — it supports:</p><ul><li>Text formatting: <strong>bold</strong>, <em>italic</em>, <u>underline</u>, <s>strikethrough</s></li><li>Headings, blockquotes, code blocks</li><li>Lists (bullet, numbered, task)</li><li>Tables, images, media</li><li>Links, mentions, slash commands</li></ul><p>Type <code>/</code> for slash commands, or <code>@</code> for mentions.</p>');
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [darkMode, setDarkMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const handleChange = useCallback((newHtml: string) => {
    setHtml(newHtml);
  }, []);

  const handleWordCount = useCallback((words: number, chars: number) => {
    setWordCount(words);
    setCharCount(chars);
  }, []);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(html).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [html]);

  const handleExport = useCallback(() => {
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.html';
    a.click();
    URL.revokeObjectURL(url);
  }, [html]);

  return (
    <div className="demo-app">
      <header className="demo-header">
        <div className="demo-header-inner">
          <div>
            <h1>Rich Text Editor</h1>
            <p className="demo-subtitle">Production-quality, built from scratch — TypeScript, React, Vite</p>
          </div>
          <div className="demo-header-actions">
            <button type="button" className="demo-button" onClick={() => setDarkMode((d) => !d)}>
              {darkMode ? '☀️ Light' : '🌙 Dark'}
            </button>
            <button type="button" className="demo-button" onClick={handleCopy}>
              {copied ? '✓ Copied' : 'Copy HTML'}
            </button>
            <button type="button" className="demo-button primary" onClick={handleExport}>
              Export HTML
            </button>
            <button type="button" className="demo-button" onClick={() => setHelpOpen(true)}>
              Help
            </button>
          </div>
        </div>
      </header>

      <main className="demo-main">
        <div className="demo-editor-wrapper">
          <RichTextEditor
            content={html}
            darkMode={darkMode}
            onChange={handleChange}
            onWordCount={handleWordCount}
            placeholder="Start writing..."
            autosaveKey="demo-autosave"
            enableAutosave
          />
          {multipleInstances && (
            <div className="demo-editor-wrapper" style={{ marginTop: 24 }}>
              <RichTextEditor
                content="<h2>Second instance</h2><p>Independent editor</p>"
                darkMode={darkMode}
                placeholder="Second instance..."
              />
            </div>
          )}
        </div>

        <aside className="demo-sidebar">
          <div className="demo-card">
            <h2>Statistics</h2>
            <div className="demo-stat">
              <span className="demo-stat-value">{wordCount}</span>
              <span className="demo-stat-label">Words</span>
            </div>
            <div className="demo-stat">
              <span className="demo-stat-value">{charCount}</span>
              <span className="demo-stat-label">Characters</span>
            </div>
          </div>

          <div className="demo-card">
            <h2>HTML Output</h2>
            <pre className="demo-output">{html}</pre>
          </div>
        </aside>
      </main>

      {helpOpen && (
        <div className="demo-help-overlay" role="dialog" aria-modal="true" aria-label="User guide" onClick={() => setHelpOpen(false)}>
          <div className="demo-help-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="demo-help-header">
              <h2>User Guide</h2>
              <button type="button" className="demo-help-close" onClick={() => setHelpOpen(false)} aria-label="Close help">×</button>
            </div>
            <div className="demo-help-body">
              <section>
                <h3>Getting started</h3>
                <p>Type directly into the editor. Use the toolbar to format text, insert blocks, tables, images and links.</p>
              </section>
              <section>
                <h3>Keyboard shortcuts</h3>
                <ul>
                  <li><kbd>Ctrl+B</kbd> bold · <kbd>Ctrl+I</kbd> italic · <kbd>Ctrl+U</kbd> underline</li>
                  <li><kbd>Ctrl+K</kbd> insert link · <kbd>Ctrl+Z</kbd> / <kbd>Ctrl+Y</kbd> undo / redo</li>
                  <li><kbd>Ctrl+S</kbd> save autosave · <kbd>Ctrl+F</kbd> find/replace</li>
                  <li><kbd>/</kbd> slash commands · <kbd>@</kbd> mentions</li>
                </ul>
              </section>
              <section>
                <h3>Tables</h3>
                <p>Click a cell to show alignment, background colour and column width controls. Use toolbar buttons to add/remove rows and columns, merge/split cells, and toggle header row/column.</p>
              </section>
              <section>
                <h3>Images</h3>
                <p>Click an image to edit alignment, width, alt text and caption. Drag and drop images onto the editor (PNG/JPEG/GIF/WebP/SVG, max 5 MB).</p>
              </section>
              <section>
                <h3>Comments & track changes</h3>
                <p>Use the status bar buttons to open the comments panel and the track-changes panel. Accept or reject tracked insertions/deletions from the panel.</p>
              </section>
              <section>
                <h3>Import / Export</h3>
                <p>Use the status bar buttons to import HTML or export the current document as HTML.</p>
              </section>
              <section>
                <h3>Modes</h3>
                <p>Use the distraction-free toggle to hide the toolbar and status bar. Use the dark mode toggle in the header.</p>
              </section>
            </div>
          </div>
        </div>
      )}

      <footer className="demo-footer">
        <p>Built from scratch — no CKEditor, TinyMCE, TipTap, ProseMirror, Lexical, or Quill.</p>
      </footer>
    </div>
  );
};
