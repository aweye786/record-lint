/** Checks on the built playground. `npm test` builds it first. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { RULE_IDS } from '../src/lint.js';

const root = new URL('../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), 'utf8');
const scripts = (directory: string): string[] =>
  readdirSync(new URL(directory, root), { recursive: true, encoding: 'utf8' })
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => path.endsWith('.js'))
    .sort();

/** Every `import` and `export ... from` specifier in a compiled module. */
const specifiers = (source: string): string[] =>
  [...source.matchAll(/^(?:import|export)\b[^;]*?from '([^']+)';/gm)].map((match) => match[1] ?? '');

describe('the built playground', () => {
  it('serves the library modules that the command line runs, byte for byte', () => {
    const library = scripts('dist/').filter((path) => !path.startsWith('cli/'));
    expect(scripts('site/src/')).toEqual(library);
    for (const path of library) expect(read(`site/src/${path}`), path).toBe(read(`dist/${path}`));
  });

  it('has the same version and rules as the library', async () => {
    const built = new URL('site/src/', root).href;
    const lint = (await import(`${built}lint.js`)) as typeof import('../src/lint.js');
    const version = (await import(`${built}version.js`)) as typeof import('../src/version.js');
    expect(lint.RULE_IDS).toEqual(RULE_IDS);
    expect(version.VERSION).toBe((JSON.parse(read('package.json')) as { version: string }).version);
  });

  it('imports only files that are in the site', () => {
    for (const path of scripts('site/')) {
      for (const specifier of specifiers(read(`site/${path}`))) {
        expect(specifier, path).toMatch(/^\.\.?\//);
        expect(existsSync(new URL(specifier, new URL(`site/${path}`, root))), specifier).toBe(true);
      }
    }
  });

  const html = read('site/index.html');

  it('has a strict content security policy', () => {
    const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1];
    expect(policy?.split('; ')).toEqual([
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self'",
      'img-src data:',
      "connect-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "require-trusted-types-for 'script'",
      "trusted-types 'none'",
    ]);
  });

  it('loads its own files by relative path, with nothing inline', () => {
    // Relative, because the site is served under /record-lint/.
    const loaded = [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
    expect(loaded).toEqual(['data:,', './style.css', './playground/main.js']);
    expect(html).not.toMatch(/<style|<script(?![^>]*\bsrc=)|\sstyle=|\son[a-z]+=/);
    expect(read('site/style.css')).not.toMatch(/url\(|@import/);
  });

  it('keeps the style rules that large text and high zoom need', () => {
    const css = read('site/style.css');
    const rule = (selector: string): string => css.split(`\n${selector} {`)[1]?.split('}')[0] ?? '';
    // The tick box shrank to half its size next to a label on two lines.
    expect(rule('.option input')).toContain('flex: none');
    // As a block, a link on two lines pushed its full stop to the next line.
    expect(rule('footer a')).not.toContain('inline-block');
    // At 400% the question was scrolled out of sight above its answers.
    expect(css).toContain('@media (max-height: 16rem)');
  });

  it('asks the browser not to keep, check or complete the write-up', () => {
    const box = /<textarea[^>]*>/.exec(html)?.[0];
    // Without autocomplete="off" the text was found in the browser's session files on disk.
    for (const attribute of ['autocomplete="off"', 'spellcheck="false"', 'writingsuggestions="false"']) {
      expect(box).toContain(attribute);
    }
  });

  it.each(scripts('site/playground/'))('%s cannot send, store or inject text', (path) => {
    const source = read(`site/playground/${path}`);
    expect(source).not.toMatch(/\b(?:fetch|sendBeacon|XMLHttpRequest|WebSocket|EventSource|import\s*\()/);
    expect(source).not.toMatch(/\b(?:localStorage|sessionStorage|indexedDB|cookie|location|window\.open)\b/);
    expect(source).not.toMatch(
      /\b(?:clipboard|postMessage|new Image|Worker)\b|\.(?:src|href|action|submit)\b/,
    );
    expect(source).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
});
