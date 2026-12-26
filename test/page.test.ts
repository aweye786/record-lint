/**
 * Runs the built page script against a stand-in for the few parts of the DOM it
 * uses, so that its wiring is tested without a browser. `npm test` builds it first.
 */
import { readFileSync } from 'node:fs';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

class FakeElement {
  id = '';
  textContent = '';
  className = '';
  value = '';
  checked = false;
  hidden = false;
  disabled = false;
  readonly dataset: Record<string, string> = {};
  children: unknown[] = [];
  private readonly listeners = new Map<string, () => void>();

  append(...nodes: unknown[]): void {
    this.children.push(...nodes);
  }
  prepend(...nodes: unknown[]): void {
    this.children.unshift(...nodes);
  }
  replaceChildren(...nodes: unknown[]): void {
    this.children = nodes;
  }
  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, listener);
  }
  fire(type: string): void {
    this.listeners.get(type)?.();
  }
  focus(): void {
    // Nothing to do without a screen.
  }
}

const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
/** One stand-in for each element with an id, of the kind its tag calls for. */
const page = new Map<string, FakeElement>();
const tags = new Map<string, string>();
for (const [, tag = '', id = ''] of html.matchAll(/<(\w+)\b[^>]*?\sid="([^"]+)"/g)) tags.set(id, tag);

/** The text of everything under an element. */
const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node;
  const { textContent, children } = node as FakeElement;
  return children.length === 0 ? textContent : children.map(textOf).join(' ');
};
const byId = (id: string): FakeElement => {
  const found = page.get(id);
  if (found === undefined) throw new Error(`No element with id ${id}`);
  return found;
};

beforeAll(async () => {
  const kinds = new Map<string, new () => FakeElement>();
  for (const name of [
    'HTMLTextAreaElement',
    'HTMLInputElement',
    'HTMLParagraphElement',
    'HTMLDivElement',
    'HTMLOListElement',
    'HTMLUListElement',
    'HTMLButtonElement',
    'HTMLSpanElement',
    'HTMLHeadingElement',
    'HTMLDialogElement',
  ]) {
    const kind = class extends FakeElement {};
    kinds.set(name, kind);
    vi.stubGlobal(name, kind);
  }
  const names: Record<string, string> = {
    textarea: 'HTMLTextAreaElement',
    input: 'HTMLInputElement',
    p: 'HTMLParagraphElement',
    div: 'HTMLDivElement',
    ol: 'HTMLOListElement',
    ul: 'HTMLUListElement',
    button: 'HTMLButtonElement',
    span: 'HTMLSpanElement',
    h2: 'HTMLHeadingElement',
    dialog: 'HTMLDialogElement',
  };
  for (const [id, tag] of tags) {
    const Kind = kinds.get(names[tag] ?? '') ?? FakeElement;
    const element = new Kind();
    element.id = id;
    page.set(id, element);
  }
  vi.stubGlobal('document', {
    getElementById: (id: string) => page.get(id) ?? null,
    createElement: () => new FakeElement(),
    createTextNode: (text: string) => text,
    createDocumentFragment: () => new FakeElement(),
    addEventListener: () => undefined,
  });
  vi.stubGlobal('window', { clearTimeout, setTimeout });
  await import(new URL('../site/playground/main.js', import.meta.url).href);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('the page script', () => {
  it('has the possible-name box unticked in the page', () => {
    expect(/<input\b[^>]*\bid="names"[^>]*>/.exec(html)?.[0]).toMatch(/type="checkbox"/);
    expect(/<input\b[^>]*\bid="names"[^>]*>/.exec(html)?.[0]).not.toMatch(/\bchecked\b/);
  });

  it('flags possible names only while the box is ticked', () => {
    const record = byId('record');
    const names = byId('names');
    record.value = 'At 10:15 Jordan Smith left the room.';
    names.fire('change');
    expect(textOf(byId('findings'))).not.toContain('Possible name');

    names.checked = true;
    names.fire('change');
    expect(textOf(byId('findings'))).toContain('Possible name');
    expect(byId('summary').textContent).toBe('1 thing to look at');

    names.checked = false;
    names.fire('change');
    expect(byId('summary').textContent).toBe('Nothing stood out');
  });
});

describe('the notes', () => {
  it('start with their number, for people who move by headings, and use curly marks', () => {
    byId('record').value = 'At 10:15 Pupil A was rude. Pupil A was defiant.';
    byId('names').fire('change');
    const notes = textOf(byId('findings'));
    expect(notes).toMatch(/Note 1: +Opinion word[\s\S]*Note 2: +Opinion word/);
    expect(notes).toContain('“rude”');
    expect(notes).not.toContain('"');
  });
});

describe('the notice for a browser that cannot run the script', () => {
  const notice = /<p\b[^>]*\bid="starting"[^>]*>([\s\S]*?)<\/p>/.exec(html);

  it('is in the page itself and visible, so it shows if no script runs', () => {
    expect(notice?.[0]).not.toMatch(/\shidden\b/);
    expect(notice?.[1]).toContain('16.4');
    expect(notice?.[1]).toContain('JavaScript');
  });

  it('is hidden, and the buttons work, once the script has started', () => {
    expect(byId('starting').hidden).toBe(true);
    for (const id of ['check', 'example', 'clear']) expect(byId(id).disabled, id).toBe(false);
  });

  // A browser too old for the regular expressions fails before any line runs.
  // Hiding the notice last also covers a failure part of the way through.
  it('is hidden by the last thing the script does', () => {
    const script = readFileSync(new URL('../site/playground/main.js', import.meta.url), 'utf8');
    expect(script.trimEnd().split('\n').at(-1)).toContain("'starting'");
  });
});
