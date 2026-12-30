import {
  DEFAULT_TARGET,
  estimateDifficulty,
  formatDate,
  progressScore,
  rank,
  timeLeft,
  workThrough,
  type Assignment,
  type RankedAssignment,
} from '../core/ranking.js';
import { sampleAssignments, samplePerformance } from '../core/sample.js';
import { problem, readState, type EditedAssignment, type State } from './saved.js';

const find = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;

const goal = find<HTMLFormElement>('#goal');
const editor = find('#editor');
const progressInput = find<HTMLInputElement>('[name=progress]');
const targetInput = find<HTMLInputElement>('[name=target]');
const STORAGE_KEY = 'newton-page';

let assignments: EditedAssignment[] = [];
let undoTo: { state: State; mine: boolean } | null = null;
let mine = false; // false while the page shows the untouched sample
let top: RankedAssignment[] = [];

function make(tag: string, text: string, className = ''): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

/* Saving */

const currentState = (): State => ({
  assignments: assignments.map((assignment) => ({ ...assignment })),
  progress: progressInput.value,
  target: targetInput.value,
});

/** Storage can be blocked. The page still works then, and says that it will forget. */
function save(): void {
  let saved = true;
  try {
    if (mine) localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState()));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    saved = false;
  }
  find('#own').textContent = mine ? 'Edit my assignments' : 'Put in my own assignments';
  find('#saved').textContent = !mine
    ? 'The assignments here are made up. What you type stays in this browser.'
    : saved
      ? 'Your changes are saved in this browser only.'
      : 'This browser does not allow saving, so your changes are lost when you close the page.';
}

function changed(): void {
  mine = true;
  hideUndo();
  save();
  showOrder(true);
}

function load(state: State): void {
  assignments = state.assignments;
  progressInput.value = state.progress;
  targetInput.value = state.target;
  showProblems(goal);
  editor.replaceChildren();
  assignments.forEach(addRow);
}

function sample(): State {
  return {
    assignments: sampleAssignments(Date.now()).map((assignment) => ({
      ...assignment,
      weight: assignment.weight!,
      difficulty: estimateDifficulty(assignment.questions),
    })),
    progress: String(progressScore(samplePerformance)),
    target: String(DEFAULT_TARGET),
  };
}

/* Undo */

function offerUndo(text: string, before: { state: State; mine: boolean }): void {
  undoTo = before;
  find('#undo-text').textContent = text;
  find('#undo').hidden = false;
  find('#undo-bar').classList.add('show');
}

function hideUndo(): void {
  undoTo = null;
  find('#undo-text').textContent = '';
  find('#undo').hidden = true;
  find('#undo-bar').classList.remove('show');
}

/** Ignores the second half of a double-click, which can land on whatever moved under the mouse. */
function onPress(button: Element, action: () => void): void {
  button.addEventListener('click', (event) => {
    if ((event as MouseEvent).detail < 2) action();
  });
}

/* Editing */

function showProblems(root: ParentNode): void {
  root.querySelectorAll('input').forEach((input) => {
    const text = problem(input);
    const shown = input.nextElementSibling;
    if (text === (shown?.textContent ?? '')) return;
    shown?.remove();
    input.toggleAttribute('aria-invalid', text !== '');
    if (text) input.after(make('span', text, 'problem'));
  });
}

function localInputValue(date: string): string {
  const local = new Date(date);
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
  return local.toISOString().slice(0, 16);
}

function addRow(assignment: EditedAssignment): HTMLInputElement {
  const row = find<HTMLTemplateElement>('#row').content.cloneNode(true) as DocumentFragment;
  const fieldset = find<HTMLFieldSetElement>('fieldset', row);
  const input = (name: string) => find<HTMLInputElement>(`[name=${name}]`, fieldset);
  const legend = find('legend', fieldset);

  input('title').value = legend.textContent = assignment.title;
  input('due').value = assignment.due ? localInputValue(assignment.due) : '';
  input('weight').value = String(assignment.weight);
  input('difficulty').value = String(assignment.difficulty);
  input('done').checked = assignment.done ?? false;

  fieldset.addEventListener('input', () => {
    assignment.title = legend.textContent = input('title').value.trim() || 'Untitled assignment';
    if (input('due').validity.valid) {
      const due = input('due').value;
      assignment.due = due ? new Date(due).toISOString() : null;
    }
    if (input('weight').validity.valid) assignment.weight = input('weight').valueAsNumber;
    if (input('difficulty').validity.valid) {
      assignment.difficulty = input('difficulty').valueAsNumber;
    }
    assignment.done = input('done').checked;
    showProblems(fieldset);
    changed();
  });
  onPress(find('button', fieldset), () => {
    const before = { state: currentState(), mine };
    assignments = assignments.filter((other) => other !== assignment);
    fieldset.remove();
    changed();
    offerUndo(`Removed “${assignment.title}”.`, before);
    find('#undo').focus({ preventScroll: true });
  });

  editor.append(row);
  return input('title');
}

function addNew(): void {
  const assignment: EditedAssignment = {
    id: crypto.randomUUID?.() ?? String(Date.now()),
    title: `Assignment ${assignments.length + 1}`,
    subject: '',
    due: new Date(Date.now() + 3 * 86_400_000 + 300_000).toISOString(), // reads as "3 days"
    questions: null,
    url: null,
    weight: 10,
    difficulty: 5,
  };
  assignments.push(assignment);
  const title = addRow(assignment);
  changed();
  title.select();
  title.closest('fieldset')!.scrollIntoView({ block: 'center' });
}

/* Why this order */

function hoursText(hours: number): string {
  const [amount, unit] =
    hours < 48 ? [Math.max(1, Math.round(hours)), 'hour'] : [Math.round(hours / 24), 'day'];
  return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

function showSums(): void {
  const part = (value: string, name: string) => {
    const element = make('span', '', 'part');
    element.append(make('b', value), make('span', name));
    return element;
  };
  find('#sums').replaceChildren(
    ...top.slice(0, 2).map((task) => {
      const row = make('div', '', 'sum');
      row.append(
        make('strong', task.title),
        part(`${task.weight}%`, 'counts for'),
        make('span', '÷'),
        part(String(task.difficulty), 'difficulty'),
        make('span', '÷'),
        part(String(Number(task.daysLeft.toFixed(1))), 'days left'),
        make('span', '≈'),
        part(task.score.toFixed(2), 'score')
      );
      return row;
    })
  );
}

/** Plays the work through twice: in Newton's order, and with the picked assignment first. */
function showCompare(now: number): void {
  const select = find<HTMLSelectElement>('#instead');
  const others = top.slice(1);
  find('#compare').hidden = !others.length;
  if (!others.length) return;

  const options = others.map(({ id, title }) => new Option(title, id));
  const names = (list: HTMLOptionElement[]) => JSON.stringify(list.map((o) => [o.value, o.text]));
  // Only touched when it changed, so an open list does not close every minute.
  if (names([...select.options]) !== names(options)) {
    const heaviest = others.reduce((best, task) => (task.weight > best.weight ? task : best));
    const picked = others.some(({ id }) => id === select.value) ? select.value : heaviest.id;
    select.replaceChildren(...options);
    select.value = picked;
  }

  const other = others.find(({ id }) => id === select.value)!;
  const newton = workThrough(top, now);
  const changedOrder = workThrough([other, ...top.filter((task) => task !== other)], now);
  const end = newton.steps.at(-1)!.until;

  const show = (name: string, { steps, lost }: typeof newton) => {
    const lostText = find(`#${name}-lost`);
    lostText.textContent = lost
      ? `${lost}% lost`
      : steps.some((step) => step.late)
        ? 'Late, but it costs nothing'
        : 'Everything on time';
    lostText.classList.toggle('late', lost > 0);
    find(`#${name}-steps`).replaceChildren(
      ...steps.map(({ task, from, until, due, late }) => {
        const item = make('li', '', late ? 'late' : '');
        const track = make('span', '', 'track');
        const block = make('span', '', 'block');
        block.style.left = `${(from / end) * 100}%`;
        block.style.width = `${((until - from) / end) * 100}%`;
        track.append(block);
        if (due !== null && due < end) {
          const mark = make('span', '', 'due-mark');
          mark.style.left = `${(due / end) * 100}%`;
          track.append(mark);
        }
        const when = task.due ? `due in ${timeLeft(task.due, now)}` : 'no due date';
        item.append(
          make('strong', task.title),
          track,
          make(
            'span',
            late
              ? `Done after ${hoursText(until)}, but ${when}${task.weight ? `: ${task.weight}% lost` : ''}`
              : `Done after ${hoursText(until)}, ${when}`
          )
        );
        return item;
      })
    );
  };
  show('plan', newton);
  show('other', changedOrder);
  find('#other-title').textContent = `${other.title} first`;

  const difference = Number((changedOrder.lost - newton.lost).toFixed(2));
  find('#verdict').textContent =
    difference > 0
      ? `Starting with ${other.title} costs you ${difference}%.`
      : difference < 0
        ? `Here, starting with ${other.title} would save ${-difference}%. The score is a rule of thumb, so trust your own judgement when time is this short.`
        : newton.lost
          ? 'Both ways lose the same, because there is not enough time for everything.'
          : newton.steps.some((step) => step.late)
            ? 'Both ways cost nothing, because these assignments are worth 0%.'
            : 'Both ways finish on time here, so you are free to choose. The order matters when time gets short.';
}

/* Showing */

function showOrder(byUser = false): void {
  const now = Date.now();
  const { ranked, small, overdue } = rank(assignments, {
    progress:
      progressInput.value && progressInput.validity.valid ? progressInput.valueAsNumber : null,
    target: targetInput.validity.valid ? targetInput.valueAsNumber : DEFAULT_TARGET,
    now,
  });

  const [first] = ranked;
  const isNew = first?.id !== top[0]?.id;
  if (!first) {
    find('#answer').textContent = 'Nothing to start right now. Add an assignment below.';
    find('#why').textContent = '';
  } else {
    if (find('#answer strong')?.textContent !== first.title) {
      find('#answer').replaceChildren('Start with ', make('strong', first.title));
    }
    find('#why').textContent =
      (first.due ? `Due in ${timeLeft(first.due, now)}` : 'No due date') +
      `, counts for ${first.weight}%, difficulty ${first.difficulty} out of 10.`;
  }

  find('#ranked').replaceChildren(
    ...ranked.map((task, index) => {
      const item = document.createElement('li');
      const details = document.createElement('div');
      details.append(
        make('strong', task.title),
        make(
          'span',
          task.due
            ? `Due in ${timeLeft(task.due, now)}, ${formatDate(task.due)}`
            : 'No due date, counted as 30 days'
        ),
        make(
          'span',
          `Score: ${task.weight} ÷ ${task.difficulty} ÷ ${Number(task.daysLeft.toFixed(1))} days ≈ ${task.score.toFixed(2)}`
        )
      );
      item.append(make('span', String(index + 1), 'place'), details);
      return item;
    })
  );

  const names = (list: Assignment[]) => list.map(({ title }) => title).join(', ');
  const notes: HTMLElement[] = [];
  if (small.length) {
    notes.push(make('p', `Left out because you reached your target: ${names(small)}`));
  }
  if (overdue.length) notes.push(make('p', `Past the due date, so not ranked: ${names(overdue)}`));
  find('#left-out').replaceChildren(...notes);

  top = ranked;
  find('#reason').hidden = !first;
  if (first) find('#reason-title').textContent = `Why ${first.title} comes first`;
  showSums();
  showCompare(now);
  drawTree();
  if (byUser && first && isNew) dropApple();
}

const APPLE = 'M0-10c-3-3-12-2-12 8 0 7 5 12 8 12 2 0 2-1 4-1s2 1 4 1c3 0 8-5 8-12 0-10-9-11-12-8z';

/** Draws the branch over the full width, and every apple except the first, which Newton has. */
function drawTree(): void {
  const tree = find('#tree');
  const { width, height, left } = tree.getBoundingClientRect();
  if (!width) return;
  const newton = find('#newton').getBoundingClientRect();
  const content = find('.columns').getBoundingClientRect();
  const wide = width >= 700;
  const thick = wide ? 1 : 0.6;
  const branchY = (x: number) =>
    height * 0.26 + Math.sin(x / (wide ? 190 : 90)) * 9 * thick - (x / width) * 14 * thick;

  const steps = Array.from({ length: 41 }, (_, i) => (i / 40) * (width + 20) - 10);
  const half = (x: number) => thick * (21 - (x / width) * 13);
  const edge = (side: number) => (x: number) =>
    `${x.toFixed(1)} ${(branchY(x) + side * half(x)).toFixed(1)}`;
  const branch = `M${steps.map(edge(-1)).join('L')}L${steps.reverse().map(edge(1)).join('L')}Z`;

  const leaves: string[] = [];
  const gap = 22 * thick + 6;
  for (let x = gap / 2, i = 0; x < width + gap; x += gap, i++) {
    const up = i % 3 !== 1;
    const turn = (up ? -90 : 90) + ((i * 47) % 100) - 50;
    const size = thick * (0.6 + ((i * 31) % 10) / 25);
    const y = branchY(x) + (up ? -1 : 1) * half(x) * 0.7;
    leaves.push(
      `<path class="leaf${i % 4 ? '' : ' light'}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn}) scale(${size.toFixed(2)})" d="M0 0C10-20 38-20 54 0 38 14 12 14 0 0z" />`
    );
  }

  const newtonX = newton.left + newton.width / 2 - left;
  const start = newton.right - left;
  const others = top.slice(1, wide ? 7 : 5);
  const step = Math.min(210, (content.right - left - start) / Math.max(others.length, 1));
  const apples = others.map((task, index) => {
    const x = start + step * (index + 0.5);
    const size = thick * (17 + Math.sqrt(task.weight) * 1.9);
    const pull = others[0].score > 0 ? Math.sqrt(task.score / others[0].score) : 1;
    const y = height * (0.46 + pull * 0.24);
    const label =
      step >= 110
        ? `<foreignObject x="${x - step / 2 + 6}" y="${y + size + 4}" width="${step - 12}" height="46"><p xmlns="http://www.w3.org/1999/xhtml" class="label"></p></foreignObject>`
        : '';
    return `<path class="stem" d="M${x} ${branchY(x)}V${y - size * 0.8}" />
      <path class="apple" transform="translate(${x} ${y}) scale(${size / 11})" d="${APPLE}" />
      <text class="number" x="${x}" y="${y + 1}" font-size="${size}">${index + 2}</text>${label}`;
  });
  const stub = `<path class="stem" d="M${newtonX} ${branchY(newtonX)}v${half(newtonX) + 12 * thick}" />`;

  tree.innerHTML = `<svg width="${width}" height="${height}">
    ${stub}<path class="branch" d="${branch}" />${leaves.join('')}${apples.join('')}</svg>`;
  tree.querySelectorAll('.label').forEach((label, index) => {
    label.textContent = others[index].title;
  });
  find<SVGGElement>('#fallen').style.display = top.length ? '' : 'none';
}

/** Lets the red apple fall from the branch onto Newton, after a change made another task first. */
function dropApple(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const newton = find('#newton').getBoundingClientRect();
  const tree = find('#tree').getBoundingClientRect();
  const scale = 300 / newton.height;
  const from = -Math.max(40, (newton.top - tree.top - tree.height * 0.3) * scale);
  find('#fallen').animate(
    [
      { transform: `translateY(${from}px)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: 'none', offset: 0.55, easing: 'ease-out' },
      { transform: 'translateY(-22px)', offset: 0.75, easing: 'ease-in' },
      { transform: 'none' },
    ],
    800
  );
  find('#head').animate(
    [{ transform: 'none' }, { transform: 'translateY(7px)' }, { transform: 'none' }],
    { duration: 260, delay: 430, easing: 'ease-out' }
  );
}

/* Start */

// Another tab saved: show what it wrote, so this one does not overwrite it with old work.
addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  const saved = readState(event.newValue);
  mine = saved !== null;
  load(saved ?? sample());
  hideUndo();
  save();
  showOrder();
});

goal.addEventListener('input', () => {
  showProblems(goal);
  changed();
});
goal.addEventListener('submit', (event) => event.preventDefault());
find('#instead').addEventListener('change', () => showCompare(Date.now()));
onPress(find('#add'), addNew);
onPress(find('#own'), () => {
  if (mine) {
    find('#edit-title').scrollIntoView();
    find('#edit-title').focus({ preventScroll: true });
    return;
  }
  const before = { state: currentState(), mine };
  load({ ...sample(), assignments: [], progress: '' });
  addNew();
  offerUndo('The sample is gone. Type your first assignment.', before);
});
onPress(find('#reset'), () => {
  const before = { state: currentState(), mine };
  load(sample());
  mine = false;
  save();
  showOrder(true);
  if (before.mine) offerUndo('The sample is back.', before);
});
onPress(find('#undo'), () => {
  if (!undoTo) return;
  load(undoTo.state);
  mine = undoTo.mine;
  hideUndo();
  save();
  showOrder(true);
  find('#edit-title').focus({ preventScroll: true });
});

let stored: string | null = null;
try {
  stored = localStorage.getItem(STORAGE_KEY);
} catch {
  // storage is blocked, so the sample is shown
}
const saved = readState(stored);
mine = saved !== null;
load(saved ?? sample());
save();
showOrder();
setInterval(showOrder, 60_000);
new ResizeObserver(drawTree).observe(find('.hero'));
