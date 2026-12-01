import { describe, it, expect } from 'vitest';
import { highlightCode, tokenize } from '../../src/editor/syntax';

describe('syntax highlighting', () => {
  it('tokenizes javascript keywords and strings', () => {
    const tokens = tokenize('const x = "hello";', 'javascript');
    const types = tokens.map((t) => t.type);
    expect(types).toContain('keyword');
    expect(types).toContain('string');
  });

  it('tokenizes python comments', () => {
    const tokens = tokenize('# comment\nprint("hi")', 'python');
    const types = tokens.map((t) => t.type);
    expect(types).toContain('comment');
    expect(types).toContain('string');
  });

  it('highlights code with token spans', () => {
    const html = highlightCode('const x = 1;', 'javascript');
    expect(html).toContain('rte-token-keyword');
    expect(html).toContain('rte-token-number');
  });

  it('escapes HTML in code', () => {
    const html = highlightCode('<div>', 'html');
    expect(html).not.toContain('<div>');
    expect(html).toContain('&lt;');
  });

  it('handles plaintext gracefully', () => {
    const html = highlightCode('hello world 42', 'plaintext');
    expect(html).toContain('hello world');
    expect(html).toContain('42');
  });
});
