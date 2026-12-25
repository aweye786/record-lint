/** The page: reads the textarea, runs the library's `lint` and draws the result. */
import { lint, type Diagnostic } from '../src/index.js';
import { RULES } from '../src/rules/index.js';
import { VERSION } from '../src/version.js';
import { EXAMPLE, segments, summaryLine } from './model.js';

/** How long typing must pause before the record is checked. */
const DELAY_MS = 300;

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Missing element: ${id}`);
  return found;
}

/** Everything from the record reaches the page through `textContent`, never as markup. */
function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text: string,
  className = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

const record = element('record', HTMLTextAreaElement);
const names = element('names', HTMLInputElement);
const summary = element('summary', HTMLParagraphElement);
const results = element('results', HTMLDivElement);
const copy = element('copy', HTMLDivElement);
const list = element('findings', HTMLOListElement);

/** The text the findings on screen belong to. */
let checked = '';
let timer: number | undefined;

/** The record again, with each finding underlined and numbered. */
function markedCopy(text: string, diagnostics: readonly Diagnostic[]): Node[] {
  const ranges = diagnostics.map((diagnostic) => diagnostic.range);
  return segments(text, ranges).flatMap(({ text: piece, covering, ending }) => {
    const isError = covering.some((index) => diagnostics[index]?.severity === 'error');
    let node: Node;
    if (covering.length === 0) {
      node = document.createTextNode(piece);
    } else {
      const mark = make('mark', piece, isError ? 'error' : 'warning');
      mark.dataset['findings'] = covering.join(' ');
      node = mark;
    }
    const numbers = ending.map((index) => String(index + 1)).join(', ');
    return numbers === '' ? [node] : [node, make('sup', numbers)];
  });
}

function select(index: number, { range }: Diagnostic): void {
  // Offsets are stale if the text changed during the delay.
  if (record.value !== checked) {
    update();
    return;
  }
  record.setSelectionRange(range.offset, range.offset + range.length);
  record.focus();
  // Focusing alone does not always bring the box back on screen.
  record.scrollIntoView({ block: 'nearest' });

  // A textarea does not scroll to a selection made by script. The marked copy
  // holds the same text in the same font, so take the position from there.
  const mark = copy.querySelector<HTMLElement>(`mark[data-findings~="${String(index)}"]`);
  if (mark === null) return;
  const fraction = (mark.offsetTop - copy.offsetTop) / copy.offsetHeight;
  record.scrollTop = fraction * record.scrollHeight - record.clientHeight / 2;
}

function findingItem(diagnostic: Diagnostic, index: number): HTMLLIElement {
  const { severity, ruleId, message, suggestion, excerpt, range } = diagnostic;
  const item = make('li', '', severity);
  const heading = make('p', '');
  heading.append(make('strong', severity === 'error' ? 'Error' : 'Warning'), ' ', make('code', ruleId));
  item.append(heading, make('p', message), make('p', suggestion, 'suggestion'));

  if (range.length === 0) {
    item.append(make('p', 'This is about the whole record.'));
  } else {
    const button = make('button', `Select “${excerpt}” on line ${String(range.line)}`);
    button.type = 'button';
    button.addEventListener('click', () => {
      select(index, diagnostic);
    });
    item.append(button);
  }
  return item;
}

function update(): void {
  window.clearTimeout(timer);
  checked = record.value;
  const blank = checked.trim() === '';
  const rules = { 'possible-name': names.checked ? 'warning' : 'off' } as const;
  const diagnostics = blank ? [] : lint(checked, { rules });

  // A live region: writing to it only on a change keeps screen readers quiet while typing.
  const line = blank ? 'Nothing to check yet' : summaryLine(diagnostics);
  if (summary.textContent !== line) summary.textContent = line;

  results.hidden = blank;
  copy.replaceChildren(...markedCopy(checked, diagnostics));
  list.replaceChildren(...diagnostics.map(findingItem));
}

/** Replaces the record, asking first if that would lose something typed. */
function replaceRecord(text: string, question: string): void {
  const typed = record.value.trim() !== '' && record.value !== EXAMPLE;
  if (typed && !window.confirm(question)) return;
  record.value = text;
  update();
}

record.addEventListener('input', () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(update, DELAY_MS);
});
names.addEventListener('change', update);
element('example', HTMLButtonElement).addEventListener('click', () => {
  replaceRecord(EXAMPLE, 'Replace what you have typed with the example?');
});
element('clear', HTMLButtonElement).addEventListener('click', () => {
  replaceRecord('', 'Clear what you have typed?');
  record.focus();
});

// The list of rules comes from the library, so the page cannot fall out of step with it.
for (const rule of RULES) {
  // The box above offers the rules that are off by default.
  if (rule.defaultSetting !== 'off') element('rules', HTMLUListElement).append(make('li', rule.summary));
}
element('version', HTMLSpanElement).textContent = VERSION;

update();

// Last, so that the notice stays if anything above fails.
element('unavailable', HTMLParagraphElement).remove();
