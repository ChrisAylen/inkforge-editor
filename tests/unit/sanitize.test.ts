import { describe, it, expect } from 'vitest';
import { sanitizeUrl, sanitizeColor, sanitizeFontValue, sanitizeDoc, sanitizeMark, sanitizeNode } from '../../src/editor/sanitize';
import { createTextNode } from '../../src/editor/types';

describe('sanitize', () => {
  it('sanitizeUrl allows http URLs', () => {
    expect(sanitizeUrl('https://example.com')).toBe('https://example.com');
    expect(sanitizeUrl('http://example.com')).toBe('http://example.com');
  });

  it('sanitizeUrl allows relative URLs', () => {
    expect(sanitizeUrl('/path/to/file')).toBe('/path/to/file');
    expect(sanitizeUrl('./relative')).toBe('./relative');
  });

  it('sanitizeUrl allows mailto and tel', () => {
    expect(sanitizeUrl('mailto:user@example.com')).toBe('mailto:user@example.com');
    expect(sanitizeUrl('tel:+1234567890')).toBe('tel:+1234567890');
  });

  it('sanitizeUrl rejects javascript: URLs', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('  javascript:alert(1)')).toBe('');
  });

  it('sanitizeUrl rejects data: URLs by default', () => {
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
  });

  it('sanitizeUrl allows safe image data URLs', () => {
    expect(sanitizeUrl('data:image/png;base64,iVBORw0KGgo=', { allowDataImages: true })).toBe('data:image/png;base64,iVBORw0KGgo=');
  });

  it('sanitizeColor allows hex colors', () => {
    expect(sanitizeColor('#ff0000')).toBe('#ff0000');
    expect(sanitizeColor('#fff')).toBe('#fff');
    expect(sanitizeColor('#ff000080')).toBe('#ff000080');
  });

  it('sanitizeColor allows rgb/hsl', () => {
    expect(sanitizeColor('rgb(255, 0, 0)')).toBe('rgb(255, 0, 0)');
    expect(sanitizeColor('hsl(120, 50%, 50%)')).toBe('hsl(120, 50%, 50%)');
  });

  it('sanitizeColor rejects invalid colors', () => {
    expect(sanitizeColor('not-a-color')).toBe('');
    expect(sanitizeColor('url(javascript:alert(1))')).toBe('');
  });

  it('sanitizeFontValue allows safe fonts', () => {
    expect(sanitizeFontValue('Arial, sans-serif')).toBe('Arial, sans-serif');
  });

  it('sanitizeFontValue rejects dangerous fonts', () => {
    expect(sanitizeFontValue('Arial; } body { display:none')).toBe('');
    expect(sanitizeFontValue('Arial\nfont-size: 999px')).toBe('');
  });

  it('sanitizeDoc removes unknown nodes', () => {
    const doc = {
      type: 'doc',
      children: [
        { type: 'paragraph', attrs: { align: 'left', indent: 0 }, children: [createTextNode('Hello')] },
        { type: 'unknown_node', attrs: {}, children: [] },
      ],
    } as any;
    const result = sanitizeDoc(doc);
    expect(result.children.length).toBe(1);
  });

  it('sanitizeDoc wraps stray text nodes in paragraphs', () => {
    const doc = {
      type: 'doc',
      children: [createTextNode('stray text')],
    } as any;
    const result = sanitizeDoc(doc);
    expect(result.children[0].type).toBe('paragraph');
  });

  it('sanitizeDoc ensures at least one block', () => {
    const doc = { type: 'doc', children: [] } as any;
    const result = sanitizeDoc(doc);
    expect(result.children.length).toBeGreaterThan(0);
  });

  it('sanitizeDoc sanitizes image URLs', () => {
    const doc = {
      type: 'doc',
      children: [
        { type: 'image', attrs: { src: 'javascript:alert(1)', alt: '', width: 0, height: 0, align: 'center', caption: '' }, children: [] },
      ],
    } as any;
    const result = sanitizeDoc(doc);
    expect(result.children.some((c) => c.type === 'image')).toBe(false);
  });

  it('sanitizeMark removes invalid marks', () => {
    expect(sanitizeMark({ type: 'unknown_mark' })).toBeNull();
    expect(sanitizeMark({ type: 'link', attrs: { href: 'javascript:alert(1)' } })).toBeNull();
    expect(sanitizeMark({ type: 'link', attrs: { href: 'https://example.com' } })).toBeDefined();
  });

  it('sanitizeNode sanitizes image', () => {
    const node = {
      type: 'image',
      attrs: { src: 'javascript:alert(1)', alt: 'test', width: 0, height: 0, align: 'center', caption: '' },
      children: [],
    } as any;
    expect(sanitizeNode(node)).toBeNull();
  });
});
