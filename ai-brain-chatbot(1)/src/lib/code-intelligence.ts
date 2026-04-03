import { db } from './db';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ParsedCodeInfo {
  fileName: string;
  language: string;
  functions: { name: string; params: string; description: string; code: string }[];
  components: { name: string; props: string; description: string }[];
  classes: { name: string; methods: string[]; description: string }[];
  variables: { name: string; type: string; value: string }[];
  imports: string[];
  htmlElements: { tag: string; id?: string; classes?: string }[];
  cssClasses: { name: string; properties: number; description: string }[];
  routes: { path: string; method: string; handler: string }[];
  summary: string;
}

export interface CodeSearchResult {
  fileId: string;
  fileName: string;
  projectName: string;
  language: string;
  relevance: number;
  snippet: string;
  matchedItem: string;
}

// ─── Language Detection ──────────────────────────────────────────────────────

const EXTENSION_MAP: Record<string, string> = {
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  ts: 'typescript', tsx: 'typescript',
  html: 'html', htm: 'html',
  css: 'css', scss: 'scss', sass: 'scss', less: 'less',
  py: 'python', pyw: 'python',
  json: 'json',
  md: 'markdown', mdx: 'markdown',
  xml: 'xml', svg: 'xml',
  yaml: 'yaml', yml: 'yaml',
  sql: 'sql',
  sh: 'bash', bash: 'bash', zsh: 'bash',
  rb: 'ruby',
  go: 'go',
  rs: 'rust',
  java: 'java',
  php: 'php',
  c: 'c', cpp: 'cpp', h: 'c', hpp: 'cpp',
  txt: 'text',
};

export function detectLanguage(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return EXTENSION_MAP[ext] || 'text';
}

// ─── Code Parsers ────────────────────────────────────────────────────────────

function parseJSTypeScript(content: string, fileName: string): Omit<ParsedCodeInfo, 'fileName' | 'language'> {
  const functions: ParsedCodeInfo['functions'] = [];
  const components: ParsedCodeInfo['components'] = [];
  const classes: ParsedCodeInfo['classes'] = [];
  const variables: ParsedCodeInfo['variables'] = [];
  const imports: string[] = [];
  const routes: ParsedCodeInfo['routes'] = [];

  // Extract imports
  const importRegex = /import\s+(?:(?:\{[^}]*\}|\*\s+as\s+\w+|\w+)\s+from\s+)?['"]([^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.push(match[0].trim());
  }
  // Also match require
  const requireRegex = /(?:const|let|var)\s+\w+\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((match = requireRegex.exec(content)) !== null) {
    imports.push(match[0].trim());
  }

  // Extract function declarations: function name() or function name(
  const funcDeclRegex = /(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)\s*\{/g;
  while ((match = funcDeclRegex.exec(content)) !== null) {
    const name = match[1];
    const params = match[2].trim();
    const startIdx = match.index;
    const snippet = extractBraceBlock(content, startIdx);
    const desc = generateFuncDescription(name, params, snippet);
    functions.push({ name, params, description: desc, code: truncateCode(snippet, 500) });
  }

  // Extract arrow functions / const functions: const name = () => or const name = function()
  const arrowFuncRegex = /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*(?::\s*[^=]*)?=>/g;
  while ((match = arrowFuncRegex.exec(content)) !== null) {
    const name = match[1];
    const params = match[2].trim();
    const startIdx = match.index;
    const snippet = extractArrowBlock(content, startIdx, content.indexOf('=>', startIdx));
    const desc = generateFuncDescription(name, params, snippet);
    functions.push({ name, params, description: desc, code: truncateCode(snippet, 500) });
  }

  // Also match: const name = async function() pattern
  const constFuncRegex = /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?function\s*\(([^)]*)\)/g;
  while ((match = constFuncRegex.exec(content)) !== null) {
    const name = match[1];
    const params = match[2].trim();
    const startIdx = match.index;
    const snippet = extractBraceBlock(content, content.indexOf('{', startIdx));
    const desc = generateFuncDescription(name, params, snippet);
    functions.push({ name, params, description: desc, code: truncateCode(snippet, 500) });
  }

  // Detect React components (PascalCase functions)
  const componentRegex = /(?:export\s+)?(?:default\s+)?(?:function|const)\s+([A-Z]\w+)\s*(?:\(([^)]*)\)|=\s*(?:\(([^)]*)\)|\(([^)]*)\)\s*(?::\s*[^=]*)?=>))/g;
  while ((match = componentRegex.exec(content)) !== null) {
    const name = match[1];
    const params = match[2] || match[3] || match[4] || '';
    if (!functions.find(f => f.name === name)) {
      components.push({
        name,
        props: params.trim() || 'none',
        description: `React component: ${name}`,
      });
    }
  }

  // Extract classes
  const classRegex = /(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)(?:\s+extends\s+(\w+))?(?:\s+implements\s+[\w,\s]+)?\s*\{/g;
  while ((match = classRegex.exec(content)) !== null) {
    const name = match[1];
    const extendsClass = match[2];
    const startIdx = match.index;
    const block = extractBraceBlock(content, content.indexOf('{', startIdx));
    const methodRegex = /(?:(?:public|private|protected|static|async|abstract)\s+)*(\w+)\s*\(([^)]*)\)\s*[\{:]/g;
    const methods: string[] = [];
    let methodMatch;
    while ((methodMatch = methodRegex.exec(block)) !== null) {
      if (!['constructor', 'if', 'for', 'while', 'switch', 'catch'].includes(methodMatch[1])) {
        methods.push(`${methodMatch[1]}(${methodMatch[2].trim()})`);
      }
    }
    classes.push({
      name,
      methods,
      description: extendsClass ? `Class ${name} extends ${extendsClass}` : `Class ${name}`,
    });
  }

  // Extract variables
  const varRegex = /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*(?::\s*(\w+(?:<[^>]+>)?))?\s*=\s*([^;\n]+)/g;
  while ((match = varRegex.exec(content)) !== null) {
    const name = match[1];
    const type = match[2] || inferType(match[3].trim());
    const value = truncateCode(match[3].trim(), 100);
    // Skip if it's a function/component we already captured
    if (!functions.find(f => f.name === name) && !components.find(c => c.name === name) && !classes.find(c => c.name === name)) {
      variables.push({ name, type, value });
    }
  }

  // Extract API routes
  const routePatterns = [
    /(?:app|router)\.(get|post|put|delete|patch)\s*\(\s*['"]([^'"]+)['"]\s*,\s*(?:async\s*)?(\w+)/g,
    /\.(get|post|put|delete|patch)\s*\(\s*['"]([^'"]+)['"]\s*,\s*(?:async\s*)?(\w+)/g,
  ];
  for (const routeRegex of routePatterns) {
    while ((match = routeRegex.exec(content)) !== null) {
      routes.push({ path: match[2], method: match[1].toUpperCase(), handler: match[3] });
    }
  }

  const summary = generateSummary(content, fileName, functions, components, classes);

  return { functions, components, classes, variables, imports, htmlElements: [], cssClasses: [], routes, summary };
}

function parseHTML(content: string, fileName: string): Omit<ParsedCodeInfo, 'fileName' | 'language'> {
  const htmlElements: ParsedCodeInfo['htmlElements'] = [];
  const functions: ParsedCodeInfo['functions'] = [];
  const imports: string[] = [];
  const variables: ParsedCodeInfo['variables'] = [];

  // Extract inline script content and parse as JS
  const inlineScriptRegex = /<script(?![^>]*\bsrc\s*=)([^>]*)>([\s\S]*?)<\/script>/gi;
  let scriptMatch;
  while ((scriptMatch = inlineScriptRegex.exec(content)) !== null) {
    const scriptContent = scriptMatch[2].trim();
    if (scriptContent) {
      // Extract function declarations from inline scripts
      const funcRegex = /(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)\s*\{/g;
      let funcMatch;
      while ((funcMatch = funcRegex.exec(scriptContent)) !== null) {
        const name = funcMatch[1];
        const params = funcMatch[2].trim();
        const startIdx = funcMatch.index;
        const snippet = extractBraceBlock(scriptContent, scriptContent.indexOf('{', startIdx));
        functions.push({
          name,
          params,
          description: `Inline script function ${name}(${params})`,
          code: truncateCode(snippet, 500),
        });
      }
      // Also match arrow functions and const functions
      const arrowRegex = /(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?(?:function\s*\(([^)]*)\)|\(([^)]*)\)\s*(?::\s*[^=]*)?=>)/g;
      while ((funcMatch = arrowRegex.exec(scriptContent)) !== null) {
        const name = funcMatch[1];
        const params = funcMatch[2] || funcMatch[3] || '';
        if (!functions.find(f => f.name === name)) {
          functions.push({
            name,
            params: params.trim(),
            description: `Inline script function ${name}(${params.trim()})`,
            code: '',
          });
        }
      }
    }
  }

  // Extract elements with IDs
  const idRegex = /<(\w+)[^>]*\bid\s*=\s*["']([^"']+)["'][^>]*>/g;
  let match;
  while ((match = idRegex.exec(content)) !== null) {
    htmlElements.push({ tag: match[1], id: match[2] });
  }

  // Extract elements with classes (without duplicates from id matches)
  const classRegex = /<(\w+)(?![^>]*\bid\s*=)[^>]*\bclass\s*=\s*["']([^"']+)["'][^>]*>/g;
  while ((match = classRegex.exec(content)) !== null) {
    htmlElements.push({ tag: match[1], classes: match[2] });
  }

  // Extract forms
  const formRegex = /<form[^>]*>/g;
  while ((match = formRegex.exec(content)) !== null) {
    const formMatch = match[0];
    const actionMatch = formMatch.match(/action\s*=\s*["']([^"']+)["']/);
    const methodMatch = formMatch.match(/method\s*=\s*["']([^"']+)["']/);
    htmlElements.push({
      tag: 'form',
      id: actionMatch ? actionMatch[1] : undefined,
      classes: methodMatch ? `method: ${methodMatch[1]}` : undefined,
    });
  }

  // Extract links
  const linkRegex = /<a[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([^<]*)<\/a>/g;
  while ((match = linkRegex.exec(content)) !== null) {
    htmlElements.push({ tag: 'a', id: match[2].trim() || undefined, classes: `href: ${match[1]}` });
  }

  // Extract script sources
  const scriptSrcRegex = /<script[^>]*src\s*=\s*["']([^"']+)["'][^>]*>/g;
  while ((match = scriptSrcRegex.exec(content)) !== null) {
    imports.push(`script: ${match[1]}`);
  }

  // Extract meta tags
  const metaRegex = /<meta[^>]*>/g;
  while ((match = metaRegex.exec(content)) !== null) {
    const nameMatch = match[0].match(/name\s*=\s*["']([^"']+)["']/);
    const contentMatch = match[0].match(/content\s*=\s*["']([^"']+)["']/);
    if (nameMatch && contentMatch) {
      variables.push({ name: `meta:${nameMatch[1]}`, type: 'meta', value: contentMatch[1] });
    }
  }

  // Extract headings
  const headingRegex = /<(h[1-6])[^>]*>([^<]*)<\/\1>/g;
  while ((match = headingRegex.exec(content)) !== null) {
    htmlElements.push({ tag: match[1], id: match[2].trim() || undefined });
  }

  const totalElements = htmlElements.length;
  const hasForms = htmlElements.some(e => e.tag === 'form');
  const hasLinks = htmlElements.some(e => e.tag === 'a');
  const hasScripts = imports.some(i => i.startsWith('script:')) || functions.length > 0;

  const summary = `HTML page with ${totalElements} elements` +
    (hasForms ? ', including forms' : '') +
    (hasLinks ? ', links' : '') +
    (functions.length > 0 ? `, ${functions.length} inline script function(s)` : '') +
    (hasScripts && functions.length === 0 ? ', and external scripts' : '') +
    '.';

  return {
    functions, components: [], classes: [], variables, imports,
    htmlElements, cssClasses: [], routes: [], summary,
  };
}

function parseCSS(content: string, fileName: string): Omit<ParsedCodeInfo, 'fileName' | 'language'> {
  const cssClasses: ParsedCodeInfo['cssClasses'] = [];
  const variables: ParsedCodeInfo['variables'] = [];

  // Extract class definitions
  const classRegex = /\.([a-zA-Z_-][\w-]*)\s*\{([^}]*)\}/g;
  let match;
  while ((match = classRegex.exec(content)) !== null) {
    const name = match[1];
    const body = match[2];
    const propCount = body.split(';').filter(p => p.trim()).length;
    cssClasses.push({
      name,
      properties: propCount,
      description: `CSS class with ${propCount} properties`,
    });
  }

  // Extract ID definitions
  const idRegex = /#([a-zA-Z_-][\w-]*)\s*\{([^}]*)\}/g;
  while ((match = idRegex.exec(content)) !== null) {
    const name = `#${match[1]}`;
    const body = match[2];
    const propCount = body.split(';').filter(p => p.trim()).length;
    cssClasses.push({
      name,
      properties: propCount,
      description: `CSS ID selector with ${propCount} properties`,
    });
  }

  // Extract CSS variables
  const varRegex = /--([\w-]+)\s*:\s*([^;]+)/g;
  while ((match = varRegex.exec(content)) !== null) {
    variables.push({ name: `--${match[1]}`, type: 'css-variable', value: match[2].trim() });
  }

  // Extract media queries
  const mediaRegex = /@media\s*([^{]+)\{/g;
  while ((match = mediaRegex.exec(content)) !== null) {
    cssClasses.push({
      name: `@media ${match[1].trim()}`,
      properties: 0,
      description: `Media query: ${match[1].trim()}`,
    });
  }

  // Extract keyframes
  const keyframeRegex = /@keyframes\s+(\w+)/g;
  while ((match = keyframeRegex.exec(content)) !== null) {
    cssClasses.push({
      name: `@keyframes ${match[1]}`,
      properties: 0,
      description: `Animation: ${match[1]}`,
    });
  }

  const summary = `CSS file with ${cssClasses.length} selectors/rules and ${variables.length} CSS variables.`;

  return {
    functions: [], components: [], classes: [], variables, imports: [],
    htmlElements: [], cssClasses, routes: [], summary,
  };
}

function parsePython(content: string, fileName: string): Omit<ParsedCodeInfo, 'fileName' | 'language'> {
  const functions: ParsedCodeInfo['functions'] = [];
  const classes: ParsedCodeInfo['classes'] = [];
  const variables: ParsedCodeInfo['variables'] = [];
  const imports: string[] = [];

  // Extract imports
  const importRegex = /^(?:from\s+([\w.]+)\s+import\s+(?:\([\s\S]*?\)|[^;\n]+)|import\s+[\w,\s]+)/gm;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.push(match[0].trim());
  }

  // Extract functions
  const funcRegex = /^(?:async\s+)?def\s+(\w+)\s*\(([^)]*)\)/gm;
  while ((match = funcRegex.exec(content)) !== null) {
    const name = match[1];
    const params = match[2].trim();
    // Extract decorators above the function
    const lineStart = content.lastIndexOf('\n', match.index - 1) + 1;
    const prevLine = content.substring(lineStart, match.index).trim();
    const decorators: string[] = [];
    const decoratorRegex = /@(\w+)/g;
    let decMatch;
    while ((decMatch = decoratorRegex.exec(prevLine)) !== null) {
      decorators.push(decMatch[1]);
    }

    const startIdx = match.index;
    const lines = content.substring(startIdx).split('\n');
    let braceCount = 0;
    let endLine = 0;
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed === '' && i > 1) {
        // Check if next non-empty line is still indented
        const nextNonEmpty = lines.slice(i).find(l => l.trim() !== '');
        if (nextNonEmpty && !nextNonEmpty.startsWith('    ') && !nextNonEmpty.startsWith('\t')) {
          endLine = i;
          break;
        }
      }
      if (trimmed === '') continue;
      const indent = line.match(/^(\s*)/)?.[1]?.length || 0;
      if (indent === 0 && i > 1) {
        endLine = i;
        break;
      }
      endLine = i + 1;
    }
    const code = lines.slice(0, Math.min(endLine, 20)).join('\n');
    const desc = decorators.length > 0
      ? `Function decorated with: ${decorators.join(', ')}`
      : generateFuncDescription(name, params, code);
    functions.push({ name, params, description: desc, code: truncateCode(code, 500) });
  }

  // Extract classes
  const classRegex = /^class\s+(\w+)(?:\(([^)]*)\))?\s*:/gm;
  while ((match = classRegex.exec(content)) !== null) {
    const name = match[1];
    const inherits = match[2] || '';
    const startIdx = match.index;
    const lines = content.substring(startIdx).split('\n');
    let endLine = lines.length;
    for (let i = 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (trimmed === '' && i > 1) {
        const nextNonEmpty = lines.slice(i).find(l => l.trim() !== '');
        if (nextNonEmpty && !nextNonEmpty.startsWith('    ') && !nextNonEmpty.startsWith('\t')) {
          endLine = i;
          break;
        }
      }
      if (trimmed === '' && i > 1) continue;
      const indent = lines[i].match(/^(\s*)/)?.[1]?.length || 0;
      if (indent === 0 && i > 1) {
        endLine = i;
        break;
      }
    }
    const classBody = lines.slice(1, endLine).join('\n');
    const methodRegex = /(?:async\s+)?def\s+(\w+)\s*\(([^)]*)\)/g;
    const methods: string[] = [];
    let methodMatch;
    while ((methodMatch = methodRegex.exec(classBody)) !== null) {
      methods.push(`${methodMatch[1]}(${methodMatch[2].trim()})`);
    }
    classes.push({
      name,
      methods,
      description: inherits ? `Class ${name} inherits from ${inherits}` : `Class ${name}`,
    });
  }

  // Extract global variables
  const globalVarRegex = /^([A-Z_][A-Z_0-9]*)\s*=\s*([^;\n]+)/gm;
  while ((match = globalVarRegex.exec(content)) !== null) {
    variables.push({ name: match[1], type: 'constant', value: truncateCode(match[2].trim(), 100) });
  }

  const summary = generateSummary(content, fileName, functions, [], classes);

  return {
    functions, components: [], classes, variables, imports,
    htmlElements: [], cssClasses: [], routes: [], summary,
  };
}

function parseJSON(content: string, fileName: string): Omit<ParsedCodeInfo, 'fileName' | 'language'> {
  const variables: ParsedCodeInfo['variables'] = [];

  try {
    const parsed = JSON.parse(content);
    const describeValue = (key: string, value: unknown, path: string): void => {
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        const entries = Object.entries(value as Record<string, unknown>);
        variables.push({
          name: path || key,
          type: 'object',
          value: `${entries.length} fields: ${entries.slice(0, 5).map(([k]) => k).join(', ')}${entries.length > 5 ? '...' : ''}`,
        });
        for (const [k, v] of entries) {
          describeValue(k, v, `${path || key}.${k}`);
        }
      } else if (Array.isArray(value)) {
        variables.push({
          name: path || key,
          type: 'array',
          value: `${value.length} items`,
        });
      } else {
        variables.push({
          name: path || key,
          type: typeof value,
          value: truncateCode(String(value), 100),
        });
      }
    };

    if (typeof parsed === 'object' && parsed !== null) {
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        describeValue(key, value, key);
      }
    }
  } catch {
    variables.push({ name: fileName, type: 'json', value: 'Could not parse JSON' });
  }

  const summary = `JSON file with ${variables.length} top-level fields/entries.`;

  return {
    functions: [], components: [], classes: [], variables, imports: [],
    htmlElements: [], cssClasses: [], routes: [], summary,
  };
}

function parseGeneric(content: string, fileName: string): Omit<ParsedCodeInfo, 'fileName' | 'language'> {
  const lines = content.split('\n').filter(l => l.trim());
  const variables: ParsedCodeInfo['variables'] = [];

  // Extract any variable-like patterns
  const varPattern = /(?:const|let|var|def|fn|func|val)\s+(\w+)/g;
  let match;
  while ((match = varPattern.exec(content)) !== null) {
    variables.push({ name: match[1], type: 'variable', value: '' });
  }

  const summary = `Text file "${fileName}" with ${lines.length} lines of content.`;

  return {
    functions: [], components: [], classes: [], variables, imports: [],
    htmlElements: [], cssClasses: [], routes: [], summary,
  };
}

// ─── Helper Functions ────────────────────────────────────────────────────────

function extractBraceBlock(content: string, openBraceIdx: number): string {
  let depth = 0;
  let inString: string | null = null;
  let inTemplate = false;
  let escaped = false;

  for (let i = openBraceIdx; i < content.length; i++) {
    const char = content[i];

    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (inString) {
      if (char === inString) inString = null;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      inString = char;
      if (char === '`') inTemplate = true;
      continue;
    }

    if (char === '{') depth++;
    if (char === '}') {
      depth--;
      if (depth === 0) {
        return content.substring(openBraceIdx, i + 1);
      }
    }
  }

  return content.substring(openBraceIdx, Math.min(openBraceIdx + 1000, content.length));
}

function extractArrowBlock(content: string, startIdx: number, arrowIdx: number): string {
  // Find the opening brace after arrow
  const braceIdx = content.indexOf('{', arrowIdx);
  if (braceIdx === -1) {
    // Could be an expression after arrow: (x) => x + 1
    const endIdx = content.indexOf('\n', arrowIdx);
    return content.substring(startIdx, endIdx !== -1 ? endIdx : startIdx + 200);
  }
  return extractBraceBlock(content, braceIdx);
}

function generateFuncDescription(name: string, params: string, code: string): string {
  const lowerCode = code.toLowerCase();
  if (/return\s+.*<[^>]+>/.test(code) || /jsx/i.test(lowerCode)) {
    return `Function ${name} — appears to return JSX/HTML`;
  }
  if (/await/.test(code)) {
    return `Async function ${name}(${params || 'no params'})`;
  }
  if (/\.map\s*\(/.test(code)) {
    return `Function ${name} — processes/transforms data`;
  }
  if (/console\.(log|error|warn)/.test(code)) {
    return `Function ${name} — logging/debugging`;
  }
  if (/fetch\s*\(|axios/.test(code)) {
    return `Function ${name} — makes HTTP request`;
  }
  if (/setState|dispatch|useReducer/.test(code)) {
    return `Function ${name} — updates state`;
  }
  if (/addEventListener|onClick|onChange/.test(code)) {
    return `Function ${name} — event handler`;
  }
  if (/try\s*\{|catch\s*\(/.test(code)) {
    return `Function ${name} — includes error handling`;
  }
  return `Function ${name}(${params || 'no params'})`;
}

function generateSummary(
  content: string,
  fileName: string,
  functions: ParsedCodeInfo['functions'],
  components: ParsedCodeInfo['components'],
  classes: ParsedCodeInfo['classes'],
): string {
  const parts: string[] = [];
  const lines = content.split('\n').length;

  if (components.length > 0) {
    parts.push(`${components.length} React component(s): ${components.map(c => c.name).join(', ')}`);
  }
  if (classes.length > 0) {
    parts.push(`${classes.length} class(es): ${classes.map(c => c.name).join(', ')}`);
  }
  if (functions.length > 0) {
    parts.push(`${functions.length} function(s): ${functions.map(f => f.name).join(', ')}`);
  }

  if (parts.length === 0) {
    return `File "${fileName}" with ${lines} lines of code.`;
  }

  return `File "${fileName}" (${lines} lines) containing ${parts.join(', ')}.`;
}

function inferType(value: string): string {
  if (/^\d+$/.test(value)) return 'number';
  if (/^\d+\.\d+$/.test(value)) return 'number';
  if (value === 'true' || value === 'false') return 'boolean';
  if (value === 'null' || value === 'undefined') return value;
  if (/^['"`]/.test(value)) return 'string';
  if (/^\[/.test(value)) return 'array';
  if (/^\{/.test(value)) return 'object';
  if (/^new\s+/.test(value)) return 'instance';
  return 'unknown';
}

function truncateCode(code: string, maxLen: number): string {
  if (code.length <= maxLen) return code;
  return code.substring(0, maxLen) + '\n// ... (truncated)';
}

// ─── Main Parse Function ─────────────────────────────────────────────────────

export async function parseCodeFile(content: string, fileName: string): Promise<ParsedCodeInfo> {
  const language = detectLanguage(fileName);

  let parsed: Omit<ParsedCodeInfo, 'fileName' | 'language'>;

  switch (language) {
    case 'javascript':
    case 'typescript':
      parsed = parseJSTypeScript(content, fileName);
      break;
    case 'html':
      parsed = parseHTML(content, fileName);
      break;
    case 'css':
    case 'scss':
    case 'less':
      parsed = parseCSS(content, fileName);
      break;
    case 'python':
      parsed = parsePython(content, fileName);
      break;
    case 'json':
      parsed = parseJSON(content, fileName);
      break;
    default:
      parsed = parseGeneric(content, fileName);
  }

  return {
    fileName,
    language,
    ...parsed,
  };
}

// ─── Knowledge Generation ────────────────────────────────────────────────────

export async function indexCodeFile(fileId: string): Promise<number> {
  const file = await db.codeFile.findUnique({
    where: { id: fileId },
    include: { project: true },
  });

  if (!file) return 0;

  const parsed = await parseCodeFile(file.content, file.fileName);
  const category = `code:${file.project.name}`;
  const entries: { question: string; answer: string; keywords: string; category: string; priority: number }[] = [];

  // Generate entries from functions
  for (const func of parsed.functions) {
    entries.push({
      question: `What does the ${func.name} function do?`,
      answer: `**${func.name}** function (${file.fileName})\n\n${func.description}\n\n\`\`\`${file.language}\n${func.code}\n\`\`\``,
      keywords: `${func.name},function,${file.fileName},${file.language},${func.params.split(/[,\s]+/).filter(Boolean).join(',')}`,
      category,
      priority: 7,
    });
  }

  // Generate entries from components
  for (const comp of parsed.components) {
    entries.push({
      question: `What is the ${comp.name} component?`,
      answer: `**${comp.name}** React Component (${file.fileName})\n\n${comp.description}\n\nProps: ${comp.props}`,
      keywords: `${comp.name},component,react,${file.fileName},${comp.props}`,
      category,
      priority: 7,
    });
  }

  // Generate entries from classes
  for (const cls of parsed.classes) {
    entries.push({
      question: `What is the ${cls.name} class?`,
      answer: `**${cls.name}** Class (${file.fileName})\n\n${cls.description}\n\nMethods: ${cls.methods.join(', ') || 'none'}`,
      keywords: `${cls.name},class,${file.fileName},${cls.methods.map(m => m.split('(')[0]).join(',')}`,
      category,
      priority: 7,
    });
  }

  // Generate a summary entry
  if (parsed.summary) {
    entries.push({
      question: `What is in ${file.fileName}?`,
      answer: `**${file.fileName}** (${file.language})\n\n${parsed.summary}`,
      keywords: `${file.fileName},${file.language},file,code,project`,
      category,
      priority: 7,
    });
  }

  // Delete old entries for this file and category
  const oldEntries = await db.knowledgeEntry.findMany({
    where: { category, answer: { contains: file.fileName } },
  });
  if (oldEntries.length > 0) {
    await db.knowledgeEntry.deleteMany({
      where: { id: { in: oldEntries.map(e => e.id) } },
    });
  }

  // Create new entries
  for (const entry of entries) {
    await db.knowledgeEntry.create({ data: entry });
  }

  return entries.length;
}

// ─── Code Search ─────────────────────────────────────────────────────────────

function tokenizeForSearch(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2);
}

export async function searchCode(query: string, projectId?: string): Promise<CodeSearchResult[]> {
  const queryTokens = tokenizeForSearch(query);

  const where: Record<string, unknown> = projectId ? { projectId } : {};
  const files = await db.codeFile.findMany({
    where,
    include: { project: true },
  });

  const results: CodeSearchResult[] = [];

  // Helper: check if any query token matches (exact or partial stem)
  const matchesAny = (token: string, corpus: string[]): boolean => {
    if (corpus.includes(token)) return true;
    // Check partial matches (stem-like): e.g., "functions" matches "function"
    const stems = corpus.map(t => t.replace(/s$/, '').replace(/ing$/, '').replace(/ed$/, '').replace(/tion$/, ''));
    const tokenStem = token.replace(/s$/, '').replace(/ing$/, '').replace(/ed$/, '').replace(/tion$/, '');
    return stems.some(s => s === tokenStem || tokenStem.startsWith(s) || s.startsWith(tokenStem));
  };

  for (const file of files) {
    const allFileText = file.fileName + ' ' + file.project.name + ' ' + file.language + ' ' + file.content.substring(0, 5000);
    const allTokens = tokenizeForSearch(allFileText);
    const fileNameTokens = tokenizeForSearch(file.fileName + ' ' + file.project.name + ' ' + file.language);
    const contentTokens = allTokens;

    // Match against file name (exact)
    let score = 0;
    const fileNameMatches = queryTokens.filter(t => fileNameTokens.includes(t)).length;
    score += fileNameMatches * 3;

    // Match against content (with partial matching)
    const contentMatches = queryTokens.filter(t => matchesAny(t, contentTokens)).length;
    score += contentMatches * 1;

    // If query contains code-related terms and there are files, give a minimum score
    const codeTerms = ['code', 'function', 'functions', 'component', 'class', 'file', 'files', 'project', 'html', 'css', 'javascript', 'python', 'script', 'element', 'variable', 'route', 'api'];
    const hasCodeQuery = queryTokens.some(t => codeTerms.some(ct => ct.startsWith(t) || t.startsWith(ct)));
    if (hasCodeQuery && files.length > 0 && score === 0) {
      score = 0.5; // Minimum relevance for code-related queries
    }

    // If we have a match, find the best snippet
    if (score > 0) {
      const lowerContent = file.content.toLowerCase();
      const lowerQuery = query.toLowerCase();
      let snippet = '';
      let matchedItem = '';

      // Find the most relevant section
      const searchTerms = queryTokens.slice(0, 3);
      let bestIdx = -1;
      for (const term of searchTerms) {
        const idx = lowerContent.indexOf(term);
        if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
          bestIdx = idx;
          matchedItem = term;
        }
      }

      if (bestIdx !== -1) {
        const start = Math.max(0, bestIdx - 100);
        const end = Math.min(file.content.length, bestIdx + 200);
        snippet = (start > 0 ? '...' : '') + file.content.substring(start, end) + (end < file.content.length ? '...' : '');
      } else {
        snippet = file.content.substring(0, 300) + (file.content.length > 300 ? '...' : '');
        matchedItem = queryTokens[0] || '';
      }

      results.push({
        fileId: file.id,
        fileName: file.fileName,
        projectName: file.project.name,
        language: file.language,
        relevance: score,
        snippet,
        matchedItem,
      });
    }
  }

  results.sort((a, b) => b.relevance - a.relevance);
  return results.slice(0, 10);
}

// ─── Code Answer Generation ──────────────────────────────────────────────────

export async function generateCodeAnswer(query: string, projectId?: string): Promise<string | null> {
  const searchResults = await searchCode(query, projectId);

  if (searchResults.length === 0) {
    // Check if there are any code files at all
    const totalFiles = await db.codeFile.count(projectId ? { where: { projectId } } : undefined);
    if (totalFiles === 0) return null;
    return null;
  }

  const topResults = searchResults.slice(0, 3);

  // Build a comprehensive answer
  const parts: string[] = [];

  // Check for specific question types
  const lowerQuery = query.toLowerCase();

  if (/\b(function|functions)\b/.test(lowerQuery) && /\b(my|the|all|what|which)\b/.test(lowerQuery)) {
    // User wants to know about functions
    parts.push("Here are the functions I found in your code:\n");

    for (const result of topResults) {
      const file = await db.codeFile.findUnique({
        where: { id: result.fileId },
      });
      if (!file) continue;

      const parsed = await parseCodeFile(file.content, file.fileName);
      if (parsed.functions.length > 0) {
        parts.push(`\n**${file.fileName}** (${result.projectName}):\n`);
        for (const func of parsed.functions) {
          parts.push(`- **${func.name}**(${func.params}) — ${func.description}`);
          if (func.code) {
            parts.push(`  \`\`\`${file.language}\n  ${func.code.split('\n').slice(0, 5).join('\n  ')}\n  \`\`\``);
          }
        }
      }
    }
  } else if (/\b(component|components)\b/.test(lowerQuery)) {
    parts.push("Here are the components I found in your code:\n");
    for (const result of topResults) {
      const file = await db.codeFile.findUnique({ where: { id: result.fileId } });
      if (!file) continue;
      const parsed = await parseCodeFile(file.content, file.fileName);
      if (parsed.components.length > 0) {
        parts.push(`\n**${file.fileName}**:\n`);
        for (const comp of parsed.components) {
          parts.push(`- **${comp.name}** — Props: ${comp.props}`);
        }
      }
    }
  } else if (/\b(class|classes)\b/.test(lowerQuery)) {
    parts.push("Here are the classes I found in your code:\n");
    for (const result of topResults) {
      const file = await db.codeFile.findUnique({ where: { id: result.fileId } });
      if (!file) continue;
      const parsed = await parseCodeFile(file.content, file.fileName);
      if (parsed.classes.length > 0) {
        parts.push(`\n**${file.fileName}**:\n`);
        for (const cls of parsed.classes) {
          parts.push(`- **${cls.name}** — ${cls.description}`);
          if (cls.methods.length > 0) {
            parts.push(`  Methods: ${cls.methods.join(', ')}`);
          }
        }
      }
    }
  } else if (/\b(structure|project|overview|files)\b/.test(lowerQuery)) {
    parts.push("Here's an overview of your project structure:\n");
    const allFiles = await db.codeFile.findMany({
      where: projectId ? { projectId } : undefined,
      include: { project: true },
    });
    const projectGroups = new Map<string, typeof allFiles>();
    for (const f of allFiles) {
      const group = projectGroups.get(f.project.name) || [];
      group.push(f);
      projectGroups.set(f.project.name, group);
    }
    for (const [projectName, files] of projectGroups) {
      parts.push(`\n📁 **${projectName}** (${files.length} file${files.length !== 1 ? 's' : ''}):\n`);
      for (const f of files) {
        const parsed = await parseCodeFile(f.content, f.fileName);
        const items: string[] = [];
        if (parsed.functions.length > 0) items.push(`${parsed.functions.length} function(s)`);
        if (parsed.components.length > 0) items.push(`${parsed.components.length} component(s)`);
        if (parsed.classes.length > 0) items.push(`${parsed.classes.length} class(es)`);
        parts.push(`- \`${f.fileName}\` (${f.language}) — ${items.length > 0 ? items.join(', ') : f.fileSize + ' bytes'}`);
      }
    }
  } else if (/\b(html|element|elements|tag|tags)\b/.test(lowerQuery)) {
    parts.push("Here's what I found regarding HTML elements in your code:\n");
    for (const result of topResults) {
      const file = await db.codeFile.findUnique({ where: { id: result.fileId } });
      if (!file) continue;
      const parsed = await parseCodeFile(file.content, file.fileName);
      if (parsed.htmlElements.length > 0) {
        parts.push(`\n**${file.fileName}**:\n`);
        for (const el of parsed.htmlElements.slice(0, 15)) {
          const details = el.id ? ` id="${el.id}"` : (el.classes ? ` class="${el.classes}"` : '');
          parts.push(`- \`<${el.tag}${details}>\``);
        }
      }
    }
  } else if (/\b(css|style|styles|class|classes)\b/.test(lowerQuery) && !/\b(class|classes)\s+(in|what|are)\s*(my|the)\s*code/.test(lowerQuery)) {
    parts.push("Here's what I found regarding CSS in your code:\n");
    for (const result of topResults) {
      const file = await db.codeFile.findUnique({ where: { id: result.fileId } });
      if (!file) continue;
      const parsed = await parseCodeFile(file.content, file.fileName);
      if (parsed.cssClasses.length > 0) {
        parts.push(`\n**${file.fileName}**:\n`);
        for (const cls of parsed.cssClasses.slice(0, 15)) {
          parts.push(`- **${cls.name}** — ${parsed.cssClasses[0]?.description || `${cls.properties} properties`}`);
        }
      }
    }
  } else if (/\b(route|routes|api|endpoint)\b/.test(lowerQuery)) {
    parts.push("Here are the routes/API endpoints I found:\n");
    for (const result of topResults) {
      const file = await db.codeFile.findUnique({ where: { id: result.fileId } });
      if (!file) continue;
      const parsed = await parseCodeFile(file.content, file.fileName);
      if (parsed.routes.length > 0) {
        parts.push(`\n**${file.fileName}**:\n`);
        for (const route of parsed.routes) {
          parts.push(`- **${route.method}** \`${route.path}\` → ${route.handler}`);
        }
      }
    }
  } else {
    // General code question — show matched snippets
    parts.push(`I found relevant code matching "${query}":\n`);
    for (const result of topResults) {
      parts.push(`\n📄 **${result.fileName}** (${result.projectName}, ${result.language}):\n`);
      parts.push(`\`\`\`${result.language}\n${result.snippet}\n\`\`\``);
    }
  }

  if (parts.length <= 1) {
    return null;
  }

  return parts.join('\n');
}
