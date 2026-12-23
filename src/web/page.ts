import {
  DEFAULT_TARGET,
  estimateDifficulty,
  formatDate,
  progressScore,
  rank,
  timeLeft,
  type Assignment,
  type RankedAssignment,
} from '../core/ranking.js';
import { sampleAssignments, samplePerformance } from '../core/sample.js';

const find = <T extends Element>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!;

const goal = find<HTMLFormElement>('#goal');
const editor = find<HTMLElement>('#editor');
const progressInput = find<HTMLInputElement>('[name=progress]');
const targetInput = find<HTMLInputElement>('[name=target]');

let assignments: Assignment[] = [];
let added = 0;

function make(tag: string, text: string, className = ''): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function localInputValue(date: string): string {
  const local = new Date(date);
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
  return local.toISOString().slice(0, 16);
}

function addRow(assignment: Assignment): HTMLInputElement {
  const row = find<HTMLTemplateElement>('#row').content.cloneNode(true) as DocumentFragment;
  const fieldset = find<HTMLFieldSetElement>('fieldset', row);
  const input = (name: string) => find<HTMLInputElement>(`[name=${name}]`, fieldset);
  const legend = find<HTMLElement>('legend', fieldset);

  input('title').value = legend.textContent = assignment.title;
  input('due').value = assignment.due ? localInputValue(assignment.due) : '';
  input('weight').value = String(assignment.weight);
  input('difficulty').value = String(assignment.difficulty);

  fieldset.addEventListener('input', () => {
    assignment.title = legend.textContent = input('title').value.trim() || 'Untitled assignment';
    const due = input('due').valueAsNumber;
    assignment.due = Number.isNaN(due) ? null : new Date(input('due').value).toISOString();
    if (input('weight').validity.valid) assignment.weight = input('weight').valueAsNumber;
    if (input('difficulty').validity.valid) {
      assignment.difficulty = input('difficulty').valueAsNumber;
    }
    assignment.done = input('done').checked;
    showOrder();
  });
  find<HTMLButtonElement>('button', fieldset).addEventListener('click', () => {
    assignments = assignments.filter((other) => other !== assignment);
    fieldset.remove();
    showOrder();
    find<HTMLButtonElement>('#add').focus();
  });

  editor.append(row);
  return input('title');
}

function loadSample(): void {
  assignments = sampleAssignments(Date.now()).map((assignment) => ({
    ...assignment,
    difficulty: estimateDifficulty(assignment.questions),
  }));
  progressInput.value = String(progressScore(samplePerformance));
  targetInput.value = String(DEFAULT_TARGET);
  editor.replaceChildren();
  assignments.forEach(addRow);
  showOrder();
}

function showOrder(): void {
  const now = Date.now();
  const { ranked, small, overdue } = rank(assignments, {
    progress: progressInput.validity.valid ? progressInput.valueAsNumber : null,
    target: targetInput.validity.valid ? targetInput.valueAsNumber : DEFAULT_TARGET,
    now,
  });

  const answer = ranked[0] ? `Start with “${ranked[0].title}”.` : 'Nothing to rank right now.';
  if (find('#answer').textContent !== answer) find('#answer').textContent = answer;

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
          `${task.weight} ÷ ${task.difficulty} ÷ ${Number(task.daysLeft.toFixed(1))} days = ${task.score.toFixed(2)}`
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
  if (overdue.length) notes.push(make('p', `Past the due date: ${names(overdue)}`));
  find('#left-out').replaceChildren(...notes);

  drawTree(ranked);
}

function drawTree(ranked: RankedAssignment[]): void {
  const top = ranked.slice(0, 8);
  find<HTMLElement>('#tree-figure').hidden = top.length === 0;
  if (top.length === 0) return;

  const step = 560 / top.length;
  const apples = top
    .map((task, index) => ({ task, place: index + 1 }))
    .sort((a, b) => a.task.daysLeft - b.task.daysLeft)
    .map(({ task, place }, index) => {
      const x = 20 + step * (index + 0.5);
      const size = 17 + Math.sqrt(task.weight) * 1.7;
      const pull = top[0].score > 0 ? Math.sqrt(task.score / top[0].score) : 1;
      const y = 80 + pull * 150;
      return `<g class="${place === 1 ? 'first' : ''}">
        <line class="stem" x1="${x}" y1="32" x2="${x}" y2="${y}" />
        <path class="apple" transform="translate(${x} ${y}) scale(${size / 11})" d="M0-10c-3-3-12-2-12 8 0 7 5 12 8 12 2 0 2-1 4-1s2 1 4 1c3 0 8-5 8-12 0-10-9-11-12-8z" />
        <text class="apple-number" x="${x}" y="${y}" font-size="${size}">${place}</text>
      </g>`;
    });
  find('#tree').innerHTML = `
    <path class="branch" d="M8 40 Q150 14 300 32 T592 24" />
    <path class="leaf" d="M70 28 q8 -28 40 -26 q-6 26 -40 26z M430 34 q-34 -4 -36 -32 q32 2 36 32z M560 26 q4 -24 32 -24 q-4 24 -32 24z" />
    ${apples.join('')}`;
}

goal.addEventListener('input', showOrder);
goal.addEventListener('submit', (event) => event.preventDefault());
find('#reset').addEventListener('click', loadSample);
find('#add').addEventListener('click', () => {
  const assignment: Assignment = {
    id: `added-${++added}`,
    title: `New assignment ${added}`,
    subject: '',
    due: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    questions: null,
    url: null,
    weight: 10,
    difficulty: 5,
  };
  assignments.push(assignment);
  const title = addRow(assignment);
  showOrder();
  title.select();
});

loadSample();
setInterval(showOrder, 60_000);
