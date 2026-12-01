import { describe, it, expect } from 'vitest';
import { parseHTML } from '../../src/editor/html/parse';
import { serializeHTML } from '../../src/editor/html/serialize';
import { documentText } from '../../src/editor/model';

describe('HTML parsing', () => {
  it('parses a simple paragraph', () => {
    const doc = parseHTML('<p>Hello world</p>');
    expect(doc.children.length).toBe(1);
    expect(doc.children[0].type).toBe('paragraph');
    expect(documentText(doc)).toBe('Hello world');
  });

  it('parses headings', () => {
    const doc = parseHTML('<h1>Title</h1>');
    expect(doc.children[0].type).toBe('heading');
    expect((doc.children[0] as any).attrs.level).toBe(1);
  });

  it('parses bold text', () => {
    const doc = parseHTML('<p><strong>bold</strong></p>');
    const textNode = doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'bold')).toBe(true);
  });

  it('parses italic text', () => {
    const doc = parseHTML('<p><em>italic</em></p>');
    const textNode = doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'italic')).toBe(true);
  });

  it('parses links', () => {
    const doc = parseHTML('<p><a href="https://example.com">link</a></p>');
    const textNode = doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'link' && m.attrs.href === 'https://example.com')).toBe(true);
  });

  it('parses blockquote', () => {
    const doc = parseHTML('<blockquote><p>quote</p></blockquote>');
    expect(doc.children[0].type).toBe('blockquote');
  });

  it('parses code block', () => {
    const doc = parseHTML('<pre><code>const x = 1;</code></pre>');
    expect(doc.children[0].type).toBe('code_block');
  });

  it('parses horizontal rule', () => {
    const doc = parseHTML('<hr>');
    expect(doc.children[0].type).toBe('horizontal_rule');
  });

  it('parses bullet list', () => {
    const doc = parseHTML('<ul><li>item 1</li><li>item 2</li></ul>');
    expect(doc.children[0].type).toBe('list');
    expect((doc.children[0] as any).attrs.listType).toBe('bullet');
    expect(doc.children[0].children.length).toBe(2);
  });

  it('parses numbered list', () => {
    const doc = parseHTML('<ol><li>item 1</li><li>item 2</li></ol>');
    expect(doc.children[0].type).toBe('list');
    expect((doc.children[0] as any).attrs.listType).toBe('numbered');
  });

  it('parses task list', () => {
    const doc = parseHTML('<ul><li><input type="checkbox" checked> task 1</li><li><input type="checkbox"> task 2</li></ul>');
    expect(doc.children[0].type).toBe('list');
    expect((doc.children[0] as any).attrs.listType).toBe('task');
    expect((doc.children[0].children[0] as any).attrs.checked).toBe(true);
    expect((doc.children[0].children[1] as any).attrs.checked).toBe(false);
  });

  it('parses table', () => {
    const doc = parseHTML('<table><thead><tr><th>H1</th><th>H2</th></tr></thead><tbody><tr><td>A1</td><td>A2</td></tr></tbody></table>');
    expect(doc.children[0].type).toBe('table');
    expect(doc.children[0].children.length).toBe(2);
  });

  it('parses image', () => {
    const doc = parseHTML('<figure><img src="https://example.com/img.png" alt="test"><figcaption>caption</figcaption></figure>');
    expect(doc.children[0].type).toBe('image');
    expect((doc.children[0] as any).attrs.src).toBe('https://example.com/img.png');
    expect((doc.children[0] as any).attrs.caption).toBe('caption');
  });

  it('parses image without src', () => {
    const doc = parseHTML('<img alt="no src">');
    expect(doc.children.some((c) => c.type === 'image')).toBe(false);
  });

  it('parses video media', () => {
    const doc = parseHTML('<video src="https://example.com/video.mp4" controls></video>');
    expect(doc.children[0].type).toBe('media');
    expect((doc.children[0] as any).attrs.mediaType).toBe('video');
  });

  it('parses mention', () => {
    const doc = parseHTML('<p><span class="mention" data-name="Alice" data-id="user-1">@Alice</span></p>');
    const mention = doc.children[0].children[0] as any;
    expect(mention.type).toBe('mention');
    expect(mention.attrs.name).toBe('Alice');
  });

  it('parses hard break', () => {
    const doc = parseHTML('<p>line 1<br>line 2</p>');
    const block = doc.children[0] as any;
    expect(block.children.some((c: any) => c.type === 'hard_break')).toBe(true);
  });

  it('parses multiple paragraphs', () => {
    const doc = parseHTML('<p>para 1</p><p>para 2</p>');
    expect(doc.children.length).toBe(2);
  });

  it('parses styled text with color', () => {
    const doc = parseHTML('<p><span style="color: #ff0000">red</span></p>');
    const textNode = doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'color' && m.attrs.value === '#ff0000')).toBe(true);
  });

  it('parses styled text with background', () => {
    const doc = parseHTML('<p><mark style="background-color: #ffff00">yellow</mark></p>');
    const textNode = doc.children[0].children[0] as any;
    expect(textNode.marks.some((m: any) => m.type === 'background' && m.attrs.value === '#ffff00')).toBe(true);
  });
});

describe('HTML serialization', () => {
  it('serializes a simple paragraph', () => {
    const doc = parseHTML('<p>Hello world</p>');
    const html = serializeHTML(doc);
    expect(html).toContain('<p>');
    expect(html).toContain('Hello world');
  });

  it('serializes bold text', () => {
    const doc = parseHTML('<p><strong>bold</strong></p>');
    const html = serializeHTML(doc);
    expect(html).toContain('<strong>');
    expect(html).toContain('bold');
  });

  it('serializes links with target and rel', () => {
    const doc = parseHTML('<p><a href="https://example.com">link</a></p>');
    const html = serializeHTML(doc);
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('serializes headings', () => {
    const doc = parseHTML('<h2>Title</h2>');
    const html = serializeHTML(doc);
    expect(html).toContain('<h2>');
  });

  it('serializes blockquote', () => {
    const doc = parseHTML('<blockquote><p>quote</p></blockquote>');
    const html = serializeHTML(doc);
    expect(html).toContain('<blockquote>');
  });

  it('serializes code block', () => {
    const doc = parseHTML('<pre><code>const x = 1;</code></pre>');
    const html = serializeHTML(doc);
    expect(html).toContain('<pre>');
    expect(html).toContain('<code');
  });

  it('serializes horizontal rule', () => {
    const doc = parseHTML('<hr>');
    const html = serializeHTML(doc);
    expect(html).toContain('<hr>');
  });

  it('serializes bullet list', () => {
    const doc = parseHTML('<ul><li>item 1</li><li>item 2</li></ul>');
    const html = serializeHTML(doc);
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>');
    expect(html).toContain('item 1');
  });

  it('serializes numbered list', () => {
    const doc = parseHTML('<ol><li>item 1</li><li>item 2</li></ol>');
    const html = serializeHTML(doc);
    expect(html).toContain('<ol>');
  });

  it('serializes task list', () => {
    const doc = parseHTML('<ul><li><input type="checkbox" checked> task 1</li></ul>');
    const html = serializeHTML(doc);
    expect(html).toContain('type="checkbox"');
  });

  it('serializes table', () => {
    const doc = parseHTML('<table><thead><tr><th>H1</th></tr></thead><tbody><tr><td>A1</td></tr></tbody></table>');
    const html = serializeHTML(doc);
    expect(html).toContain('<table>');
    expect(html).toContain('<th>');
    expect(html).toContain('<td>');
  });

  it('serializes image', () => {
    const doc = parseHTML('<figure><img src="https://example.com/img.png" alt="test"><figcaption>caption</figcaption></figure>');
    const html = serializeHTML(doc);
    expect(html).toContain('<figure>');
    expect(html).toContain('<img');
    expect(html).toContain('<figcaption>caption</figcaption>');
  });

  it('serializes mention', () => {
    const doc = parseHTML('<p><span class="mention" data-name="Alice" data-id="user-1">@Alice</span></p>');
    const html = serializeHTML(doc);
    expect(html).toContain('mention');
    expect(html).toContain('@Alice');
  });

  it('escapes HTML in text', () => {
    const doc = parseHTML('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
    const html = serializeHTML(doc);
    expect(html).not.toContain('<script>');
  });
});

describe('HTML round-trip', () => {
  it('round-trips a document', () => {
    const original = '<h1>Title</h1><p>Hello <strong>world</strong></p><blockquote><p>quote</p></blockquote>';
    const doc = parseHTML(original);
    const html = serializeHTML(doc);
    const doc2 = parseHTML(html);
    expect(documentText(doc2)).toContain('Title');
    expect(documentText(doc2)).toContain('Hello');
    expect(documentText(doc2)).toContain('world');
    expect(documentText(doc2)).toContain('quote');
  });
});
