import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { RichTextEditor } from 'rich-text-editor/react';
import 'rich-text-editor/style.css';

const App: React.FC = () => {
  const [html, setHtml] = useState('<h1>Example App</h1><p>This app consumes the <strong>built library</strong> from <code>dist-lib</code>.</p>');

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Rich Text Editor — Example App</h1>
      <p>This example app imports the editor from the built library (<code>dist-lib/</code>), not from source.</p>
      <RichTextEditor
        content={html}
        placeholder="Start writing..."
        onChange={setHtml}
        toolbarGroups={['history', 'block', 'inline', 'text', 'lists', 'links-media', 'blocks', 'tables', 'document']}
      />
      <pre style={{ marginTop: 16, padding: 12, background: '#f1f5f9', borderRadius: 8, overflowX: 'auto' }}>{html}</pre>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
