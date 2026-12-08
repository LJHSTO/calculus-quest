'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { tmpdir } = require('node:os');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function withStudyServer(channel, test) {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), 'cq-r47-study-')));
  const admin = randomUUID();
  let child;
  try {
    const rehearsal = path.join(directory, 'data/rehearsal');
    const dbFolder = path.join(rehearsal, 'team-test/r47');
    fs.mkdirSync(dbFolder, { recursive: true });
    for (const name of ['admin', 'app', 'assets', 'lib', 'ops', 'resources']) {
      fs.symlinkSync(path.join(root, name), path.join(directory, name), 'junction');
    }
    const entryFiles = fs.readdirSync(root).filter(name => name.endsWith('.html'));
    for (const name of [...entryFiles, 'styles.css', 'package.json', 'favicon.ico', 'server.js', 'db.js']) {
      fs.copyFileSync(path.join(root, name), path.join(directory, name));
    }
    for (const name of ['multi-scene-learning-route.json', 'knowledge-graph.json', 'functions-limits-courseware-contracts.json', 'proactive-courseware-contracts.json']) {
      fs.copyFileSync(path.join(root, 'data', name), path.join(directory, 'data', name));
    }
    const listener = net.createServer().listen(0, '127.0.0.1');
    await once(listener, 'listening');
    const { port } = listener.address();
    await new Promise(resolve => listener.close(resolve));
    const base = `http://127.0.0.1:${port}`;
    const env = Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'LANG'].filter(key => process.env[key]).map(key => [key, process.env[key]]));
    child = spawn(process.execPath, [path.join(root, 'server.js'), String(port)], { cwd: directory,
      stdio: ['ignore', 'ignore', 'inherit'], env: { ...env, NODE_ENV: 'test', HOST: '127.0.0.1', BASE_PATH: '',
        TEAM_TEST_CHANNEL: channel, TEAM_TEST_LOCAL_VERSION: 'r47', LOCAL_REVIEW_MODE: String(channel === 'jump'),
        DB_PATH: path.join(dbFolder, `${channel}-r47.db`), ADMIN_TOKEN: admin, LOCAL_ADMIN_AUTH_BYPASS: 'false',
        LLM_PROVIDER: 'mock', GRADING_LLM_PROVIDER: 'mock', ASSESSMENT_LLM_ENABLED: 'false',
        PROACTIVE_POLICY_MODE: 'active', PROACTIVE_PARTICIPATION_MODE: 'implicit-pilot',
        PROACTIVE_ASSIGNMENT_SALT: 'isolated-browser-fixture',
        PROACTIVE_EXPERIMENT_CHAPTER_ID: 'V14-C1', PROACTIVE_EXPERIMENT_ARMS: 'treatment_full',
        PROACTIVE_DISPLAY_ARMS: 'treatment_full', PROACTIVE_ADAPTER_VERSION: 'functions-limits-adapter-r37',
        PROACTIVE_OUTCOME_INSTRUMENT_VERSION: 'functions-limits-retention-r4', RESEARCH_CONTROLS_ENABLED: 'true',
        RESEARCH_CONTROLS_DEMO: 'true', RATE_LIMIT_MAX: '10000' } });
    for (let attempt = 0; attempt < 150; attempt++) {
      if (await fetch(base + '/api/health').then(res => res.ok).catch(() => false)) {
        const api = async (route, { token = admin, arm = 'assigned', body, status = 200 } = {}) => {
          const response = await fetch(`${base}/api/${route}`, { method: body ? 'POST' : 'GET',
            headers: { Authorization: `Bearer ${token}`, 'X-Study-Arm': arm, 'Content-Type': 'application/json' },
            body: body && JSON.stringify(body) });
          const json = await response.json();
          assert.equal(response.status, status, `${route} ${json.code || ''} ${json.message || ''}`);
          return json.data ?? json;
        };
        return await test({ base, api });
      }
      assert.equal(child.exitCode, null, 'Test server stopped before it became ready');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Test server did not become ready');
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit');
      child.kill();
      await closed;
    }
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

async function registerTeamLearner(page) {
  const password = randomUUID();
  await page.locator('#register-password').fill(password);
  await page.locator('#register-password-confirm').fill(password);
  const [response] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/auth/register') && response.request().method() === 'POST'),
    page.locator('#login-submit').click()
  ]);
  assert.equal(response.status(), 200);
  const { token } = await response.json();
  await page.locator('#auth-gate').waitFor({ state: 'hidden' });
  const enter = button(page, '确认并继续');
  if (!await enter.isVisible()) await page.locator('[data-view="learn"]').first().click();
  const [enrollment] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/study/enroll') && response.request().method() === 'POST'),
    enter.click()
  ]);
  assert.equal(enrollment.status(), 200);
  return token;
}

async function openRehearsal(page, base, arm = 'B') {
  const [response] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/api/rehearsal/start') && response.request().method() === 'POST'),
    page.goto(`${base}/?study=${arm}`)
  ]);
  assert.equal(response.status(), 200);
  await page.locator('#app-loader.hidden').waitFor({ state: 'attached' });
  return response.json();
}

module.exports = { withStudyServer, button, registerTeamLearner, openRehearsal };
