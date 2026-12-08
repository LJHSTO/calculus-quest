'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { withStudyServer, registerTeamLearner } = require('./r47-browser-fixture.cjs');
const { survey, quiz } = require('./test-three-arm-browser.js');
const bank = require('../lib/assessments/functions-limits-registry').forVersion();

withStudyServer('sequence', async ({ base, api }) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const arm of ['random', 'A', 'B', 'C']) {
      const page = await browser.newPage({ viewport: { width: arm === 'random' ? 390 : 1440, height: 900 } });
      try {
        await page.goto(`${base}/team-test/`);
        const sequence = page.locator('form[action="/api/team-test/start"]');
        assert.deepEqual(await sequence.locator('button[name=arm]').evaluateAll(nodes => nodes.map(node => node.value)), ['random', 'A', 'B', 'C']);
        assert.deepEqual(await page.locator('nav a').evaluateAll(nodes => nodes.map(node => new URL(node.href).searchParams.get('study'))), ['A', 'B', 'C']);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await sequence.locator('button[value=random]').focus();
        assert.notEqual(await sequence.locator('button[value=random]').evaluate(node => getComputedStyle(node).outlineStyle), 'none');
        const [response] = await Promise.all([
          page.waitForResponse(response => response.url().endsWith('/api/team-test/start') && response.request().method() === 'POST'),
          sequence.locator(`button[value=${arm}]`).click()
        ]);
        assert.equal(response.status(), 303);
        await page.waitForURL(/\?study=assigned/);
        const token = await registerTeamLearner(page);
        const before = (await api('study/state', { token })).run;
        assert.equal(before.arm, 'pending');
        assert.equal(before.dataUse, 'team_test');
        assert.deepEqual(before.allowedArms, arm === 'random' ? ['A', 'B', 'C'] : [arm]);
        await survey(page, (await api('study/survey?stage=baseline', { token })).items.length);
        await quiz(page, 'V14-C1-pre', bank.questions('pre', before.assessmentOrder[0]));
        const after = (await api('study/state', { token })).run;
        assert.equal(after.dataUse, 'team_test');
        if (arm === 'random') {
          assert.ok(['A', 'B', 'C'].includes(after.arm));
          assert.equal(after.allocationMode, 'random');
        } else {
          assert.equal(after.arm, arm);
          assert.equal(after.allocationMode, 'directed');
        }
      } finally { await page.close(); }
    }

    for (const [query, type, body, expected] of [
      ['', '', undefined, 303], ['?arm=C', '', undefined, 303],
      ['', 'application/json', '{"arm":"B"}', 303], ['', 'application/x-www-form-urlencoded', 'arm=', 303],
      ['?arm=invalid', '', undefined, 400], ['', 'application/json', '{"arm":["A"]}', 400],
      ['', 'application/x-www-form-urlencoded', 'arm=D', 400]
    ]) {
      const response = await fetch(base + '/api/team-test/start' + query, { method: 'POST', redirect: 'manual',
        headers: type ? { 'Content-Type': type } : {}, body });
      assert.equal(response.status, expected);
      if (expected === 303) assert.match(response.headers.get('location'), /^\/\?study=assigned&registration=[^&]+$/);
    }
    console.log('PASS directed A/B/C allocation, random and empty entry, portal layout, form/JSON/query handling, invalid arms and jump links');
  } finally { await browser.close(); }
}).catch(error => { console.error(error); process.exitCode = 1; });
