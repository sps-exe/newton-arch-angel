import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { after, test } from 'node:test';

const home = mkdtempSync(join(tmpdir(), 'newton-'));
after(() => rmSync(home, { recursive: true, force: true }));

const env = {
  ...process.env,
  ANTHROPIC_API_KEY: '',
  PATH: resolve('tests/fake-npx') + delimiter + process.env.PATH,
  HOME: home,
  APPDATA: home,
  LOCALAPPDATA: home,
  XDG_CONFIG_HOME: home,
};

function newton(args: string, extra: Record<string, string> = {}, input = '') {
  return new Promise<{ code: number; out: string; err: string }>((done) => {
    const child = execFile(
      process.execPath,
      [resolve('dist/index.js'), ...args.split(' ').filter(Boolean)],
      { env: { ...env, ...extra }, cwd: home, timeout: 30_000 },
      (error, out, err) => done({ code: error ? Number(error.code) : 0, out, err })
    );
    child.stdin!.end(input);
  });
}

async function withClaude(
  status: number,
  body: unknown,
  action: (
    extra: Record<string, string>,
    requests: { messages: { content: string }[] }[]
  ) => Promise<void>
) {
  const requests: { messages: { content: string }[] }[] = [];
  const server = createServer(async (request, response) => {
    let text = '';
    for await (const chunk of request) text += chunk;
    requests.push(JSON.parse(text));
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    await action({ ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: url }, requests);
  } finally {
    server.close();
  }
}

test('status --demo works without an account or a key', async () => {
  const { code, out, err } = await newton('status --demo');
  assert.equal(code, 0);
  assert.equal(err, '');
  assert.match(out, /Progress: 77%/);
  assert.match(out, /1\. Sorting practice[\s\S]*2\. Library book finder/);
  assert.match(out, /newton auth/);
});

test('--target and --all change the list', async () => {
  const { out } = await newton('status --demo --target 70 --all');
  assert.match(out, /reached your target/);
  assert.match(out, /1 small assignment worth less than 5%/);
  assert.match(out, /4\. /);
});

test('today and hint work with sample data', async () => {
  assert.match((await newton('today --demo')).out, /Sorting practice[\s\S]*hours left/);
  const hint = await newton('hint sample-4 --demo');
  assert.equal(hint.code, 0);
  assert.match(hint.out, /Following pointers in a linked list/);
});

test('wrong input exits with 1 and says what to do', async () => {
  for (const [args, message] of [
    ['hint nope --demo', /newton status --demo/],
    ['status --demo --target 200', /from 0 to 100/],
    ['set hw-1', /Example: newton set hw-1/],
    ['set hw-1 --difficulty 0', /from 1 to 10/],
    ['unknown', /unknown command/],
  ] as const) {
    const { code, err } = await newton(args);
    assert.equal(code, 1, args);
    assert.match(err, message);
  }
});

test('--help and no command both explain the tool', async () => {
  for (const args of ['', '--help']) {
    const { code, out } = await newton(args);
    assert.equal(code, 0);
    assert.match(out, /status --demo/);
  }
});

test('saved weights and finished work change the real list', async () => {
  assert.match((await newton('status')).out, /1\. First[\s\S]*2\. Second/);
  assert.match((await newton('set hw-2 --weight 40')).out, /Saved for "Second"/);
  assert.match((await newton('status')).out, /1\. Second[\s\S]*2\. First/);
  await newton('set hw-2 --done');
  const { out } = await newton('status');
  assert.doesNotMatch(out, /Second/);
  await newton('set hw-2 --no-done');
  assert.match((await newton('status')).out, /1\. Second/);
});

test('problems at Newton School are errors, never an empty list', async () => {
  for (const [mode, message] of [
    ['logged-out', /not logged in[\s\S]*newton auth/],
    ['not-json', /did not answer properly/],
  ] as const) {
    const { code, out, err } = await newton('today', { FAKE_NEWTON: mode });
    assert.equal(code, 1);
    assert.match(err, message);
    assert.doesNotMatch(out, /Nothing is due/);
  }
  const crash = await newton('status', { FAKE_NEWTON: 'crash' });
  assert.equal(crash.code, 1);
  assert.match(crash.err, /connector/);
});

test('an empty course is fine', async () => {
  const { code, out } = await newton('status', { FAKE_NEWTON: 'empty' });
  assert.equal(code, 0);
  assert.match(out, /no numbers for you yet[\s\S]*Nothing to rank/);
});

test('Claude gets the real values and its answer is shown', async () => {
  const body = {
    type: 'message',
    role: 'assistant',
    stop_reason: 'end_turn',
    content: [
      { type: 'thinking', thinking: '', signature: '' },
      { type: 'text', text: 'Begin with sorting.' },
    ],
  };
  await withClaude(200, body, async (extra, requests) => {
    const { out } = await newton('status --demo', extra);
    assert.match(out, /Begin with sorting\./);
    const data = JSON.parse(requests[0].messages[0].content);
    assert.equal(data.progress_percent, 77);
    assert.equal(data.assignments[0].title, 'Sorting practice');
    assert.match((await newton('hint sample-4 --demo', extra)).out, /Begin with sorting\./);
    assert.match(requests[1].messages[0].content, /Draw every node as a box/);
    assert.equal((await newton('status', extra)).code, 0);
  });
});

test('a rejected key does not spoil the ranking', async () => {
  const body = { type: 'error', error: { type: 'authentication_error', message: 'invalid' } };
  await withClaude(401, body, async (extra) => {
    const { code, out, err } = await newton('status --demo', extra);
    assert.equal(code, 0);
    assert.match(out, /Sorting practice/);
    assert.match(err, /did not accept your API key/);
    assert.equal((await newton('hint sample-4 --demo', extra)).code, 1);
  });
});

test('auth saves, never prints and deletes the key', { skip: isMac() }, async () => {
  const saved = await newton('auth', {}, 'secret-test-key\n');
  assert.equal(saved.code, 0);
  assert.match(saved.out, /Key saved/);
  assert.doesNotMatch(saved.out + saved.err, /secret-test-key/);
  assert.doesNotMatch(
    (await newton('hint sample-4 --demo', { ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' })).out,
    /newton auth/
  );
  await newton('auth --forget-key');
  assert.match((await newton('hint sample-4 --demo')).out, /newton auth/);
  assert.match((await newton('auth')).out, /Skipped/);
});

// On a supported Mac this command would start a real login.
function isMac() {
  return process.platform === 'darwin' && process.arch === 'arm64';
}
