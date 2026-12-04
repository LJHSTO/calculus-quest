"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright-core");
const root = path.resolve(__dirname, "..");
async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cq-assistant-scroll-"));
  const port = await new Promise(resolve => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
  const remote = process.env.ASSISTANT_TEST_URL;
  const base = remote || `http://127.0.0.1:${port}`;
  const server = remote ? null : spawn(process.execPath, ["server.js", String(port)], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, DB_PATH: path.join(dir, "test.db"), NODE_ENV: "test",
      HOST: "127.0.0.1", LLM_PROVIDER: "mock", GRADING_LLM_PROVIDER: "mock",
      PROACTIVE_POLICY_MODE: "off", RATE_LIMIT_MAX: "5000" }
  });
  let logs = "", browser;
  server?.stdout.on("data", x => { logs += x; });
  server?.stderr.on("data", x => { logs += x; });
  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(base + "/api/health", { signal: AbortSignal.timeout(10000) })).ok) { ready = true; break; } } catch {}
      if (remote && i >= 2) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, logs);
    const executablePath = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,"C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].filter(Boolean).find(fs.existsSync);
    browser = await chromium.launch({ executablePath, headless: true, args: ["--no-proxy-server"] });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    page.setDefaultTimeout(remote ? 90000 : 30000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator('[data-auth-mode="register"]').click();
    await page.locator("#nickname").fill(`工程验收勿纳入分析${Date.now().toString().slice(-7)}`);
    await page.locator("#register-password").fill("fullscreen-test-password");
    await page.locator("#register-password-confirm").fill("fullscreen-test-password");
    await page.locator("#login-submit").click();
    await page.locator("#auth-gate").waitFor({ state: "hidden" });
    await page.evaluate(() => {
      const unit = getChapter().units.find(item => item.type === "knowledge");
      const route = ensureAgenticPath();
      if (!route.unlocked.includes(unit.id)) route.unlocked.push(unit.id);
      currentUnitId = unit.id; currentChapterId = unit.chapterId;
      switchView("learn"); renderAll(); KnowledgeAssistant.sync();
    });
    await page.locator('[data-openmaic-state="ready"]').waitFor({ timeout: 30000 });
    await page.locator("#zhidi-floating-companion:visible,.knowledge-assistant-launcher:visible").first().click();
    await page.waitForTimeout(400);
    const opening = page.locator("[data-knowledge-quick] button").first();
    const openingText = await opening.textContent();
    await opening.click({ delay: 180 });
    const answered=async question=>{
      await page.waitForFunction(q=>{const s=KnowledgeAssistant.designSpaceSnapshot();return !s.busy&&s.taskMessages.at(-2)?.content===q&&s.taskMessages.at(-1)?.role==='assistant'&&s.taskMessages.at(-1)?.content;},question);
    };
    await answered(openingText);
    await page.locator('[data-knowledge-new-conversation]').click();
    // Exercise the real fullscreen move and its inline floating-position styles.
    await page.locator('[data-classroom-action="fullscreen"]').click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.evaluate(() => window.dispatchEvent(new Event("resize")));
    await page.waitForTimeout(300);
    const fullscreenPanel=page.locator(".knowledge-assistant-panel");
    assert.ok(await fullscreenPanel.evaluate(el=>{
      const r=el.getBoundingClientRect();return document.fullscreenElement.contains(el)&&r.width>100&&r.left>=-1&&r.right<=innerWidth+1;
    }), "全屏知点应位于全屏宿主内，完整显示在视口中");
    const fullscreenQuestion = page.locator("[data-knowledge-quick] button").last();
    const fullscreenQuestionText = await fullscreenQuestion.textContent();
    await fullscreenQuestion.click({ delay: 180 });
    await answered(fullscreenQuestionText);
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.waitForTimeout(300);
    const restored = await page.evaluate(() => {
      const root = document.querySelector("#knowledge-assistant-root");
      const pane = document.querySelector("#workspace-pane-chat");
      const panel = root.querySelector(".knowledge-assistant-panel");
      const box = panel.getBoundingClientRect(), host = pane.getBoundingClientRect();
      return { inSidebar: pane.contains(root), left: box.left, right: box.right,
        hostLeft: host.left, hostRight: host.right, width: box.width };
    });
    assert.ok(restored.inSidebar && restored.width > 100
      && restored.left >= restored.hostLeft - 2 && restored.right <= restored.hostRight + 2,
    `退出全屏后知点必须恢复到侧栏内: ${JSON.stringify(restored)}`);
    // Freeze activity at the top and force repeated legitimate context refreshes.
    let releaseReply;
    const replyGate = new Promise(resolve => { releaseReply = resolve; });
    await page.route("**/api/learning/assistant/ask", async route => {
      await replyGate;
      await route.continue();
    });
    await page.addStyleTag({ content: "[data-knowledge-messages] { min-height: 1400px !important; }" });
    await page.locator("[data-knowledge-input]").fill("请解释函数的输入与输出。");
    await page.locator("[data-knowledge-send]").click();
    const positions = await page.evaluate(async () => {
      const scroll = document.querySelector("[data-knowledge-scroll]");
      scroll.scrollTop = 0;
      const values = [];
      for (let i = 0; i < 8; i++) {
        KnowledgeAssistant.sync();
        await new Promise(resolve => setTimeout(resolve, 100));
        values.push(scroll.scrollTop);
      }
      return values;
    });
    releaseReply();
    assert.ok(positions.every(value => value < 5), `模型回答期间阅读顶部不得被自动拉回底部: ${positions}`);
    await answered("请解释函数的输入与输出。");
    for (const [intent, expected] of [
      ["self_check", "我理解为："],
      ["rephrase", "请换一种方式解释刚才这部分，尽量更直观一些。"],
      ["practice", "请围绕刚才的内容出一道小题，先不要给答案。"]
    ]) {
      const button = page.locator(`[data-assistant-intent="${intent}"]`).last();
      await page.evaluate(expectedIntent=>{
        window.pressedAssistantAction={refreshed:false,clicked:false};
        function refreshDuringPress(event){
          const pressed=event.target.closest('[data-assistant-intent]');
          if(pressed?.dataset.assistantIntent!==expectedIntent)return;
          document.removeEventListener('pointerdown',refreshDuringPress,true);
          pressed.addEventListener('click',()=>{window.pressedAssistantAction.clicked=true;},{once:true});
          queueMicrotask(()=>{
            KnowledgeAssistant.sync();
            window.pressedAssistantAction.refreshed=pressed.isConnected;
          });
        }
        document.addEventListener('pointerdown',refreshDuringPress,true);
      },intent);
      await button.click({delay:180});
      assert.deepEqual(await page.evaluate(()=>window.pressedAssistantAction),{refreshed:true,clicked:true},
        `按住 ${intent} 时同步课程，原按钮应继续接到这次点击`);
      if(intent==='self_check')assert.equal(await page.locator("[data-knowledge-input]").inputValue(),expected);
      else await answered(expected);
      if(intent==='self_check'){
        await page.locator("[data-knowledge-input]").fill("");
        await button.focus();await page.evaluate(()=>KnowledgeAssistant.sync());await page.keyboard.press("Enter");
        assert.equal(await page.locator("[data-knowledge-input]").inputValue(),"我理解为：","键盘焦点必须在刷新后保留");
      }
    }
    await page.locator("[data-knowledge-input]").fill("");
    if (remote) {
      await page.locator('[data-knowledge-provider][data-verification="verified"]').waitFor();
      console.log("公网真实模型回答验证通过。");
    }
    const screenshotDir=process.env.ZHIDI_QA_OUTPUT||path.join(root,"output/playwright/知点回归");
    fs.mkdirSync(screenshotDir,{recursive:true});
    await page.screenshot({path:path.join(screenshotDir,"退出全屏恢复.png")});
    assert.deepEqual(errors, []);
    console.log("示例问题、三种巩固操作、键盘焦点、全屏点击与退出恢复、顶部滚动稳定回归通过。");
  } finally {
    await browser?.close();
    server?.kill();
    if (server && server.exitCode === null) await new Promise(resolve => server.once("exit", resolve));
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
