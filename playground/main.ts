/** The page: reads the textarea, runs the library's `lint` and draws the result. */
import { lint, type Diagnostic } from '../src/index.js';
import { RULES } from '../src/rules/index.js';
import { VERSION } from '../src/version.js';
import { curly, EXAMPLE, KINDS, mayBeAccount, segments, summaryLine } from './model.js';

/** How long typing must pause before the record is checked. */
const DELAY_MS = 300;
/** How soon after the question a tap on its answer is taken for an accident. */
const DOUBLE_TAP_MS = 600;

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
const summary = element('summary', HTMLHeadingElement);
const announce = element('announce', HTMLParagraphElement);
const note = element('note', HTMLParagraphElement);
const looksFor = element('looks-for', HTMLDivElement);
const results = element('results', HTMLDivElement);
const copy = element('copy', HTMLDivElement);
const list = element('findings', HTMLOListElement);
const check = element('check', HTMLButtonElement);
const example = element('example', HTMLButtonElement);
const clear = element('clear', HTMLButtonElement);
const confirm = element('confirm', HTMLDialogElement);
const yes = element('yes', HTMLButtonElement);

/** The notes that suggest changing words. */
const WORDING: ReadonlySet<string> = new Set(['judgement-word', 'mind-reading', 'absolute-language']);

const NOTE_START = 'Your notes appear here. Paste a write-up, or try the example.';
const NOTE_EMPTY = 'Paste or type your write-up first, or try the example.';
const NOTE_FOUND = 'You decide what to change. If a child told you something, keep it the way they said it.';
const NOTE_CLEAN = 'It has nothing to suggest. That does not mean the record is accurate, fair or complete.';

/** The text the notes on screen belong to. */
let checked = '';
let shown: readonly Diagnostic[] = [];
let timer: number | undefined;
/** Whether a finger or mouse button is down. */
let isPressed = false;
/** What to do if the person agrees to lose what they typed. */
let agreed: (() => void) | undefined;
let askedAt = 0;

/** The record again, with each finding highlighted and numbered. */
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
    if (numbers === '') return [node];
    // So that a screen reader says "defiant, note 2", not "defiant 2".
    const sup = make('sup', numbers);
    sup.prepend(make('span', ending.length === 1 ? ', note ' : ', notes ', 'unseen'));
    return [node, sup];
  });
}

function distance({ range }: Diagnostic, offset: number): number {
  return Math.abs(range.offset - offset);
}

/** Selects the words in the box, ready to be typed over. */
function select(index: number, { range }: Diagnostic): void {
  // Offsets are stale if the text changed during the delay, so find the same note again.
  if (record.value !== checked) {
    const before = shown[index];
    update();
    const again = shown
      .map((diagnostic, at) => ({ diagnostic, at }))
      .filter(
        ({ diagnostic: { ruleId, excerpt } }) => ruleId === before?.ruleId && excerpt === before.excerpt,
      )
      .sort((a, b) => distance(a.diagnostic, range.offset) - distance(b.diagnostic, range.offset))[0];
    if (again !== undefined) select(again.at, again.diagnostic);
    return;
  }
  record.focus({ preventScroll: true });
  record.setSelectionRange(range.offset, range.offset + range.length);
  record.scrollIntoView({ block: 'nearest' });

  // A textarea does not scroll to a selection made by script. Without its note
  // numbers the marked copy wraps like the box, so take the position from there.
  const mark = copy.querySelector<HTMLElement>(`mark[data-findings~="${String(index)}"]`);
  if (mark === null) return;
  copy.classList.add('measuring');
  const top = ((mark.offsetTop - copy.offsetTop) / copy.offsetHeight) * record.scrollHeight;
  copy.classList.remove('measuring');
  record.scrollTop = top - record.clientHeight / 2;

  // On a touch screen the keyboard is about to cover the lower half, so bring the words above it.
  const lowest = window.matchMedia('(pointer: coarse)').matches ? 0.4 : 0.9;
  const onScreen = record.getBoundingClientRect().top + top - record.scrollTop;
  if (onScreen < 0 || onScreen > window.innerHeight * lowest) {
    window.scrollBy(0, onScreen - window.innerHeight * 0.2);
  }
}

function findingItem(diagnostic: Diagnostic, index: number): HTMLLIElement {
  const { severity, ruleId, message, suggestion, excerpt, range } = diagnostic;
  const item = make('li', '', severity);
  const instead = make('p', '', 'instead');
  instead.append(make('strong', 'Try this: '), curly(suggestion));
  // Many notes share a name, so for those who move by headings each one starts with its number.
  const heading = make('h3', '');
  heading.append(make('span', `Note ${String(index + 1)}: `, 'unseen'), KINDS[ruleId].name);
  item.append(heading, make('p', curly(message)), instead);

  // The checks leave most reported speech alone, but not all of it.
  if (WORDING.has(ruleId) && mayBeAccount(checked, range.offset)) {
    item.append(make('p', 'If a child told you this, leave it as they said it.'));
  }

  if (range.length > 0) {
    const button = make('button', `Go to “${excerpt.replaceAll(/\s+/g, ' ')}”`);
    button.type = 'button';
    button.addEventListener('click', () => {
      select(index, diagnostic);
    });
    item.append(button);
  }
  return item;
}

/** One node at a time: passing tens of thousands as arguments overflows the stack. */
function fill(parent: HTMLElement, nodes: readonly Node[]): void {
  const fragment = document.createDocumentFragment();
  for (const node of nodes) fragment.append(node);
  parent.replaceChildren(fragment);
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

function update(): void {
  window.clearTimeout(timer);
  checked = record.value;
  const blank = checked.trim() === '';
  const rules = { 'possible-name': names.checked ? 'warning' : 'off' } as const;
  // Notes about the whole write-up mark no words. They go last, so the first mark is number 1.
  const diagnostics = [...(blank ? [] : lint(checked, { rules }))].sort(
    (a, b) => Number(a.range.length === 0) - Number(b.range.length === 0),
  );

  shown = diagnostics;
  const line = blank ? 'Ready when you are' : summaryLine(diagnostics.length);
  setText(summary, line);
  // A live region: writing to it only on a change keeps screen readers quiet while typing.
  setText(announce, blank ? '' : line);
  setText(note, blank ? NOTE_START : diagnostics.length === 0 ? NOTE_CLEAN : NOTE_FOUND);

  looksFor.hidden = !blank;
  results.hidden = blank;
  clear.hidden = checked === '';
  fill(copy, markedCopy(checked, diagnostics));
  fill(list, diagnostics.map(findingItem));
}

/** Checks now, puts a phone's keyboard away and brings the notes to the top. */
function showNotes(): void {
  update();
  if (checked.trim() === '') {
    setText(summary, 'Nothing to check yet');
    setText(note, NOTE_EMPTY);
    setText(announce, NOTE_EMPTY);
  }
  summary.focus({ preventScroll: true });
  summary.scrollIntoView({ block: 'start' });
}

/** Does it at once, or asks first if that would lose something typed. */
function replacing(question: string, answer: string, action: () => void): void {
  if (record.value.trim() === '' || record.value === EXAMPLE) {
    action();
    return;
  }
  agreed = action;
  element('question', HTMLParagraphElement).textContent = question;
  yes.textContent = answer;
  askedAt = performance.now();
  confirm.showModal();
}

function updateSoon(): void {
  if (isPressed) timer = window.setTimeout(updateSoon, DELAY_MS);
  else update();
}

record.addEventListener('input', () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(updateSoon, DELAY_MS);
});
// Redrawing the notes under a finger that is still down would lose its tap.
document.addEventListener('pointerdown', () => (isPressed = true));
for (const end of ['pointerup', 'pointercancel']) {
  document.addEventListener(end, () => (isPressed = false));
}
names.addEventListener('change', update);
check.addEventListener('click', showNotes);
example.addEventListener('click', () => {
  replacing('Replace your write-up with the example?', 'Use the example', () => {
    record.value = EXAMPLE;
    showNotes();
  });
});
clear.addEventListener('click', () => {
  replacing('Clear your write-up? You cannot get it back.', 'Clear it', () => {
    record.value = '';
    update();
    record.focus();
  });
});
yes.addEventListener('click', () => {
  // The second half of a double tap is not an answer.
  if (performance.now() - askedAt < DOUBLE_TAP_MS) return;
  // Closing puts the focus back on the button that asked, so close before moving it.
  confirm.close();
  agreed?.();
});
element('no', HTMLButtonElement).addEventListener('click', () => {
  confirm.close();
});
// Holding Enter on a button would open and answer the question over and over.
document.addEventListener('keydown', (event) => {
  if (event.repeat && event.key === 'Enter' && document.activeElement !== record) event.preventDefault();
});
// Tapping a marked word goes to its note. Keyboard users meet the notes next, in the same order.
copy.addEventListener('click', ({ target }) => {
  if (!(target instanceof HTMLElement)) return;
  const index = target.dataset['findings']?.split(' ')[0];
  if (index !== undefined) list.children[Number(index)]?.scrollIntoView({ block: 'center' });
});

// The list of kinds comes from the library, so the page cannot fall out of step with it.
for (const { id, defaultSetting } of RULES) {
  if (defaultSetting === 'off') continue;
  const item = make('li', '');
  item.append(make('strong', KINDS[id].name), make('span', KINDS[id].about));
  element('kinds', HTMLUListElement).append(item);
}
element('version', HTMLSpanElement).textContent = VERSION;

update();
for (const button of [check, example, clear]) button.disabled = false;
// Last, so that the notice stays if anything above fails.
element('starting', HTMLParagraphElement).hidden = true;
