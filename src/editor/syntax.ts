/**
 * Lightweight syntax highlighting for code blocks.
 *
 * A regex-based tokenizer that recognises common constructs across a small
 * set of languages (javascript/typescript, python, css, html, json, bash,
 * plaintext). It is intentionally simple — it produces token spans with
 * stable class names (.rte-token-*) that the themes.css styles.
 */

export interface Token {
  type: 'keyword' | 'string' | 'number' | 'comment' | 'function' | 'operator' | 'punctuation' | 'plain';
  value: string;
}

const KEYWORDS: Record<string, string[]> = {
  javascript: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'class', 'extends', 'new', 'this', 'super', 'import', 'export', 'from', 'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'switch', 'case', 'break', 'continue', 'typeof', 'instanceof', 'in', 'of', 'delete', 'void', 'null', 'undefined', 'true', 'false', 'yield', 'static', 'get', 'set', 'interface', 'type', 'enum', 'implements', 'public', 'private', 'protected', 'readonly', 'abstract', 'declare', 'namespace', 'module', 'require', 'module', 'exports', 'console', 'window', 'document', 'process', 'require', 'module', 'exports'],
  typescript: ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'class', 'extends', 'new', 'this', 'super', 'import', 'export', 'from', 'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'switch', 'case', 'break', 'continue', 'typeof', 'instanceof', 'in', 'of', 'delete', 'void', 'null', 'undefined', 'true', 'false', 'yield', 'static', 'get', 'set', 'interface', 'type', 'enum', 'implements', 'public', 'private', 'protected', 'readonly', 'abstract', 'declare', 'namespace', 'module', 'require', 'exports', 'any', 'unknown', 'never', 'void', 'string', 'number', 'boolean'],
  python: ['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'break', 'continue', 'import', 'from', 'as', 'try', 'except', 'finally', 'raise', 'with', 'lambda', 'pass', 'in', 'is', 'not', 'and', 'or', 'None', 'True', 'False', 'yield', 'async', 'await', 'global', 'nonlocal', 'assert', 'del', 'print', 'len', 'range', 'list', 'dict', 'set', 'tuple', 'str', 'int', 'float', 'bool'],
  css: ['color', 'background', 'background-color', 'font-family', 'font-size', 'margin', 'padding', 'border', 'border-radius', 'width', 'height', 'display', 'position', 'top', 'left', 'right', 'bottom', 'flex', 'grid', 'justify-content', 'align-items', 'text-align', 'font-weight', 'line-height', 'transition', 'animation', 'transform', 'opacity', 'z-index', 'overflow', 'cursor', 'content', 'var', 'calc'],
  json: ['true', 'false', 'null'],
  bash: ['echo', 'if', 'then', 'else', 'fi', 'for', 'in', 'do', 'done', 'while', 'case', 'esac', 'function', 'return', 'exit', 'export', 'source', 'alias', 'cd', 'ls', 'cat', 'grep', 'sed', 'awk', 'sudo', 'apt', 'npm', 'pnpm', 'yarn', 'node', 'python', 'pip', 'git', 'mkdir', 'rm', 'cp', 'mv', 'chmod', 'chown', 'curl', 'wget', 'tar', 'zip', 'unzip'],
  html: ['div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'section', 'article', 'nav', 'header', 'footer', 'main', 'aside', 'figure', 'figcaption', 'blockquote', 'pre', 'code', 'em', 'strong', 'br', 'hr', 'input', 'button', 'select', 'option', 'form', 'label', 'script', 'style', 'link', 'meta', 'title', 'head', 'body', 'html', '!doctype'],
  plaintext: [],
};

function normalizeLanguage(language: string): string {
  const lang = (language || 'plaintext').toLowerCase().replace(/^language-/, '');
  if (['js', 'jsx', 'mjs', 'cjs'].includes(lang)) return 'javascript';
  if (['ts', 'tsx'].includes(lang)) return 'typescript';
  if (['py', 'python3', 'python2'].includes(lang)) return 'python';
  if (['css', 'scss', 'less'].includes(lang)) return 'css';
  if (['json', 'jsonc'].includes(lang)) return 'json';
  if (['sh', 'bash', 'zsh', 'shell'].includes(lang)) return 'bash';
  if (['html', 'xml', 'svg', 'xhtml'].includes(lang)) return 'html';
  return lang;
}

const TOKEN_REGEXES: Record<string, RegExp> = {
  javascript: /(\/\/.*$)|(\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b[a-zA-Z_$][\w$]*\b)/gm,
  typescript: /(\/\/.*$)|(\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b[a-zA-Z_$][\w$]*\b)/gm,
  python: /(#.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b[a-zA-Z_][\w]*\b)/gm,
  css: /(\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?(?:px|em|rem|%|s|ms|vh|vw|pt|pc|cm|mm|in|ex|ch|fr|deg|rad|grad|turn)?\b)|(\b[a-zA-Z_-][\w-]*\b)/gm,
  json: /("(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b[a-zA-Z_][\w]*\b)/gm,
  bash: /(#.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_][\w]*\b)/gm,
  html: /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w-]*)|(\/?>)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b[a-zA-Z_-][\w-]*\b)/gm,
  plaintext: /(\b\d+(?:\.\d+)?\b)/gm,
};

/** Tokenize a code block's text into typed tokens. */
export function tokenize(code: string, language: string): Token[] {
  const lang = normalizeLanguage(language);
  const regex = TOKEN_REGEXES[lang] ?? TOKEN_REGEXES.plaintext;
  const keywords = new Set(KEYWORDS[lang] ?? []);
  const tokens: Token[] = [];
  let lastIndex = 0;
  regex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', value: code.slice(lastIndex, match.index) });
    }
    const full = match[0];
    // Identify which group matched by checking each index
    const groups = match.slice(1);
    const commentIdx = groups.findIndex((g) => g !== undefined && (g.startsWith('//') || g.startsWith('#') || g.startsWith('/*') || g.startsWith('<!--')));
    const stringIdx = groups.findIndex((g) => g !== undefined && (g.startsWith("'") || g.startsWith('"') || g.startsWith('`') || g.startsWith('<!')));
    const numberIdx = groups.findIndex((g) => g !== undefined && /^\d/.test(g));
    const wordIdx = groups.findIndex((g) => g !== undefined && /^[a-zA-Z_]/.test(g) && !g.startsWith('<'));
    if (commentIdx >= 0) {
      tokens.push({ type: 'comment', value: full });
    } else if (stringIdx >= 0) {
      tokens.push({ type: 'string', value: full });
    } else if (numberIdx >= 0) {
      tokens.push({ type: 'number', value: full });
    } else if (wordIdx >= 0) {
      const word = groups[wordIdx];
      if (keywords.has(word)) {
        tokens.push({ type: 'keyword', value: full });
      } else {
        tokens.push({ type: 'plain', value: full });
      }
    } else {
      tokens.push({ type: 'plain', value: full });
    }
    lastIndex = match.index + full.length;
    if (full.length === 0) regex.lastIndex++;
  }
  if (lastIndex < code.length) {
    tokens.push({ type: 'plain', value: code.slice(lastIndex) });
  }
  return tokens;
}

/** Escape a string for HTML. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Render a code block's HTML with token spans. */
export function highlightCode(code: string, language: string): string {
  const tokens = tokenize(code, language);
  return tokens
    .map((token) => {
      const escaped = escapeHtml(token.value);
      if (token.type === 'plain') return escaped;
      return `<span class="rte-token-${token.type}">${escaped}</span>`;
    })
    .join('');
}
