const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const requiredFiles = [
  "flow-test.html",
  "app/flow-test/flow-test.css",
  "app/flow-test/flow-test.js"
];
requiredFiles.forEach((file) => assert.ok(fs.existsSync(path.join(root, file)), `Missing ${file}`));

const html = fs.readFileSync(path.join(root, "flow-test.html"), "utf8");
const css = fs.readFileSync(path.join(root, "app", "flow-test", "flow-test.css"), "utf8");
const js = fs.readFileSync(path.join(root, "app", "flow-test", "flow-test.js"), "utf8");
const core = fs.readFileSync(path.join(root, "app", "main", "core.js"), "utf8");
const coursewareContext = fs.readFileSync(path.join(root, "app", "main", "courseware-context.js"), "utf8");
const coursewareBridge = fs.readFileSync(path.join(root, "app", "main", "courseware-bridge.js"), "utf8");
const learningRenderer = fs.readFileSync(path.join(root, "app", "main", "render-learning.js"), "utf8");
const agenticPath = fs.readFileSync(path.join(root, "app", "main", "agentic-path.js"), "utf8");
const bootstrap = fs.readFileSync(path.join(root, "app", "main", "bootstrap.js"), "utf8");
const navigation = fs.readFileSync(path.join(root, "app", "main", "navigation.js"), "utf8");
const mainHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const mainCss = fs.readFileSync(path.join(root, "styles.css"), "utf8");
const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert.equal(packageJson.scripts?.["flow:static"], undefined);
assert.equal(fs.existsSync(path.join(root, "ops", "build-flow-test-static.js")), false);
assert.match(html, /app\/flow-test\/flow-test\.css/);
assert.match(html, /app\/flow-test\/flow-test\.js/);
for (const id of ['review-nav','content','review-access','reviewer','arm','search','sign-form','review-history']) {
  assert.ok(html.includes(`id="${id}"`),id);
}
assert.match(html, /name="credential" type="password"/);
assert.match(html, /noindex,nofollow/);
assert.match(html, /lib\/katex\.min\.js/);
assert.match(html, /lib\/katex\.min\.css/);
assert.doesNotMatch(html, /answer-access|answer-token|admin_flow|target="_blank"|open-resource|allowfullscreen|id="audio-(?:player|play|pause|stop|progress)"/);
assert.match(css, /\.review-layout/);
assert.match(css, /minmax\(0,\s*1fr\)/);
assert.match(css, /@media/);
assert.doesNotMatch(css, /\.answer-access-|\.flow-audio-/);
assert.match(js, /course\/flow-test-materials/);
assert.match(js, /api\('teacher-review'/);
assert.match(js, /cache:'no-store'/);
assert.doesNotMatch(js, /openAnswerAccessDialog|unlockAnswers|answerAccess|answerToken|new Audio\(/);
assert.match(core, /COURSEWARE_RESOURCE_VERSION = "functions-limits-exploration-r8-20261106"/);
assert.match(coursewareContext, /const BRIDGE_VERSION = "[^"]+"/);
assert.match(learningRenderer, /CoursewareContextCore\.BRIDGE_VERSION/);
assert.match(learningRenderer, /cqContextBridge=\$\{encodeURIComponent\(version\)\}/);
assert.match(coursewareBridge, /reportInteraction\("interactive_click"/);
assert.match(coursewareBridge, /reportInteraction\("interactive_drag_end"/);
assert.match(coursewareBridge, /eventType:\s*"parameter_change"/);
assert.match(coursewareBridge, /#overlay:has\(\.start-btn\)/);
assert.match(learningRenderer, /function trackCoursewareBridgeInteraction/);
assert.match(learningRenderer, /event\.data\?\.type === "cq:interaction"/);
const flowCssVersion = html.match(/flow-test\.css\?v=([^"]+)/)?.[1];
const flowJsVersion = html.match(/flow-test\.js\?v=([^"]+)/)?.[1];
assert.ok(flowCssVersion);
assert.ok(flowJsVersion);
assert.match(server, /relative === "flow-test\.html"/);
assert.match(server, /publicFlowTestFiles\.has\(relative\)/);
assert.match(server, /"app\/flow-test\/flow-test\.css"/);
assert.match(server, /"app\/flow-test\/flow-test\.js"/);
assert.ok(
  server.indexOf("publicFlowTestFiles.has(relative)") < server.indexOf('url.searchParams.has("v")'),
  "Flow Test no-store policy must run before generic immutable caching"
);
assert.match(server, /relative\.startsWith\("resources\/open-maic\/"\)/);
assert.match(server, /url\?\.searchParams\.has\("cqContextBridge"\)/);
// Slides, fullscreen controls and native bridges live in the learner player.
assert.match(learningRenderer, /function quizResourceAllowedForPhase/);
assert.match(learningRenderer, /new ResizeObserver/);
assert.match(learningRenderer, /data-slide-fit/);
assert.match(js, /function question\(/);
assert.match(js, /function figure\(/);
assert.match(js, /function rubric\(/);
assert.match(js, /QuestionMath\.renderToString/);
assert.match(learningRenderer, /coursewareFrameUrl\(`resources\/\$\{candidate\.root\}\/\$\{candidate\.file\}`\)/);
assert.match(learningRenderer, /knowledgeResourceCandidate\(unit, selectedTypeId\)/);
assert.match(learningRenderer, /const resourceToolbar = isKnowledgeResource \|\| unit\.type === 'quiz'\s*\?\s*""/);
assert.match(learningRenderer, /class="type-pill multi-scene-slide-kind">讲解页<\/span>/);
assert.match(learningRenderer, /data-resource-fullscreen>全屏<\/button>/);
assert.match(learningRenderer, /data-resource-fullscreen-target/);
assert.match(mainCss, /\.multi-scene-slide-heading\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto;/s);
const formalStyleVersion = mainHtml.match(/styles\.css\?v=([^"]+)/)?.[1];
assert.ok(formalStyleVersion);
assert.match(formalStyleVersion, /^\d{8}-/);
const formalCoreScriptVersion = mainHtml.match(/app\/main\/core\.js\?v=([^"]+)/)?.[1];
assert.ok(formalCoreScriptVersion);
assert.match(formalCoreScriptVersion, /^(?:\d{8}-|r\d+$)/);
assert.match(agenticPath, /function agenticRenderKnowledgeTransitionPanel/);
assert.match(agenticPath, /function agenticRenderKnowledgeTransitionPreviewPanel/);
assert.match(agenticPath, /function agenticKnowledgeTransitionPreviewFor/);
assert.match(agenticPath, /node\.innerHTML = agenticRenderKnowledgeTransitionPanel/);
assert.match(agenticPath, /node\.innerHTML = agenticRenderKnowledgeTransitionPreviewPanel/);
assert.match(agenticPath, /function focusKnowledgeTransitionChoice/);
assert.match(agenticPath, /function agenticKnowledgeTransitionCtaFor/);
assert.doesNotMatch(bootstrap, /function renderKnowledgeTransitionChoice/);
assert.match(bootstrap, /dataset\.focusKnowledgeTransition/);
assert.match(navigation, /focusKnowledgeTransitionChoice/);
assert.match(mainHtml, /lib\/quiz-question-order\.js\?v=20260726-quiz-order-v1/);
const formalRenderScriptVersion = mainHtml.match(/app\/main\/render-learning\.js\?v=([^"]+)/)?.[1];
assert.ok(formalRenderScriptVersion);
assert.notEqual(formalRenderScriptVersion, "20260726-courseware-layout-v2");
assert.doesNotMatch(js, /fetchJson\("\/api\//);

const route = JSON.parse(fs.readFileSync(path.join(root, "data", "multi-scene-learning-route.json"), "utf8"));
const resources = [];
(route.chapters || []).forEach((chapter) => {
  (chapter.modules || []).forEach((module) => {
    (module.knowledgePoints || []).forEach((knowledgePoint) => {
      (knowledgePoint.resourceCandidates || []).forEach((candidate) => {
        const file = path.join(root, "resources", candidate.root, candidate.file);
        resources.push(file);
        assert.ok(fs.existsSync(file), `Missing resource for ${knowledgePoint.id}: ${file}`);
        assert.match(candidate.root, /^open-maic\//, `Unexpected resource root: ${candidate.root}`);
      });
    });
  });
});

assert.equal(route.chapters.length, 11);
assert.equal(resources.length, 288);
const resourceKeys = route.chapters.flatMap((chapter) => (chapter.modules || []).flatMap((module) => (
  (module.knowledgePoints || []).flatMap((knowledgePoint) => (
    (knowledgePoint.resourceCandidates || []).map((candidate) => `${candidate.root}/${candidate.file}`)
  ))
)));
assert.equal(new Set(resourceKeys).size, resourceKeys.length, "resource candidates must be unique");
const encodedByFlow = resourceKeys.map((key) => key.split("/").map(encodeURIComponent).join("/"));
const encodedByFormalSite = resourceKeys.map((key) => encodeURI(key));
assert.deepEqual(encodedByFlow, encodedByFormalSite, "Flow Test and formal site must encode resource paths identically");
const audioResources = [];
const audioRoots = new Set(route.chapters.flatMap((chapter) => (chapter.modules || []).map(
  (module) => module.source?.resourceRoot
)).filter(Boolean));
audioRoots.forEach((resourceRoot) => {
  const manifestPath = path.join(root, "resources", resourceRoot, "manifest.json");
  assert.ok(fs.existsSync(manifestPath), `Missing manifest for audio root: ${resourceRoot}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  (manifest.scenes || []).forEach((scene) => {
    (scene.actions || []).forEach((action) => {
      if (!action.audioRef) return;
      const audioPath = path.join(root, "resources", resourceRoot, action.audioRef);
      audioResources.push(audioPath);
      assert.ok(fs.existsSync(audioPath), `Missing audio resource: ${audioPath}`);
    });
  });
});
assert.equal(audioRoots.size, 19);
assert.equal(audioResources.length, 1510);
assert.equal(new Set(audioResources).size, audioResources.length, "audio references must be unique");
const slides = route.chapters.flatMap((chapter) => (chapter.modules || []).flatMap((module) => (
  (module.knowledgePoints || []).filter((knowledgePoint) => knowledgePoint.slide?.canvas)
)));
const chapterQuizzes = route.chapters.reduce((sum, chapter) => sum + ["preQuiz", "postQuiz"].reduce(
  (phaseSum, key) => phaseSum + (chapter.flow?.[key]?.questions || []).length,
  0
), 0);
const knowledgeChecks = route.chapters.reduce((sum, chapter) => sum + (chapter.modules || []).reduce(
  (moduleSum, module) => moduleSum + (module.knowledgePoints || []).reduce(
    (knowledgeSum, knowledgePoint) => knowledgeSum + (knowledgePoint.formativeQuiz?.questions || []).length,
    0
  ),
  0
), 0);
assert.equal(slides.length, 72);
assert.equal(chapterQuizzes, 230);
assert.equal(knowledgeChecks, 150);
assert.ok(slides.every((knowledgePoint) => Array.isArray(knowledgePoint.slide.canvas.elements)));

const gh04SpaceFiles = [
  "06_幂函数求导：空间视角.html",
  "10_和差积商规则：空间视角.html",
  "15_链式法则：空间视角.html",
  "19_常见函数变化速度：空间视角.html"
];
gh04SpaceFiles.forEach((file) => {
  const html = fs.readFileSync(path.join(root, "resources", "open-maic", "GH-04-常用求导规则与函数组合", "interactive", file), "utf8");
  assert.match(html, /id="space-canvas"/);
  assert.match(html, /id="view-fallback"/);
  assert.match(html, /postMessage/);
  assert.doesNotMatch(html, /本地生成的空间视角兜底场景/);
});

const overlayRegression = fs.readFileSync(path.join(
  root,
  "resources",
  "open-maic",
  "GH-02-极限与连续：直觉探索",
  "interactive",
  "10_图像上的左右极限：误解修复挑战.html"
), "utf8");
assert.match(overlayRegression, /#overlay[\s\S]*background:\s*#0a0a2e;/);
assert.match(overlayRegression, /#overlay[\s\S]*isolation:\s*isolate;/);
assert.match(overlayRegression, /#overlay[\s\S]*z-index:\s*2147483647\s*!important;/);
assert.doesNotMatch(overlayRegression, /<div id="overlay" id="startScreen">/);
console.log(JSON.stringify({
  ok: true,
  chapters: route.chapters.length,
  resources: resources.length,
  slides: slides.length,
  quizzes: chapterQuizzes + knowledgeChecks,
  audio: audioResources.length,
  checkableResources: resources.length + slides.length + audioResources.length
}, null, 2));

async function verifyReviewPage() {
  const { chromium } = require('playwright-core');
  const { spawn } = require('node:child_process');
  const net = require('node:net');
  const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'cq-flow-review-'));
  const credential = require('node:crypto').randomUUID();
  const port = await new Promise(resolve => {
    const socket = net.createServer();
    socket.listen(0, '127.0.0.1', () => { const n = socket.address().port; socket.close(() => resolve(n)); });
  });
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server.js', String(port)], {cwd:root, stdio:'ignore',env:{...process.env,
    HOST:'127.0.0.1', BASE_PATH:'', NODE_ENV:'test', TEAM_TEST_CHANNEL:'', LOCAL_REVIEW_MODE:'false',
    LOCAL_ADMIN_AUTH_BYPASS:'false', ADMIN_TOKEN:credential, DB_PATH:path.join(temp,'review.db'), LLM_PROVIDER:'mock', MAIN_LEARNING_PROTOCOL_FILE:''}});
  let browser;
  try {
    for(let n=0;n<100;n++){
      try { if((await fetch(base+'/api/health')).ok)break; } catch {}
      assert.equal(child.exitCode,null,'teacher service exited');
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    for(const url of ['/api/course/flow-test-materials','/api/course/flow-test-route','/api/teacher-review'])assert.equal((await fetch(base+url)).status,403,url);
    browser=await chromium.launch({channel:'chrome'});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/flow-test');
    await page.locator('#review-access').waitFor();
    assert.equal(await page.locator('#content .review-item').count(),0);
    await page.locator('#review-access input').fill(credential);
    const loaded=page.waitForResponse(r=>r.url().endsWith('/api/course/flow-test-materials')&&r.status()===200);
    await page.locator('#review-access button').click();
    const {data}=await (await loaded).json();
    await page.locator('#sync-status').getByText('共享审阅已连接').waitFor();
    for(const section of data.sections){
      const id='section-'+section.id;
      assert.equal(await page.locator(`#review-nav a[href="#${id}"]`).innerText(),section.title);
      const actual=await page.locator(`#${id} .review-item`).evaluateAll(nodes=>nodes.map(n=>n.dataset.key));
      assert.deepEqual(actual,section.items.map(q=>section.id+':'+q.id));
    }
    for(const [id,label] of [['common-introduction:D1','先留一次自查'],['common-introduction:D6','需要时再问'],['regulation:pause_case','先留一次自查']]){
      const item=page.locator(`[data-key="${id}"]`);await item.locator('summary').first().click();await item.locator('.item-body').waitFor();assert((await item.innerText()).includes(label),id+' '+label);await item.locator('summary').first().click();
    }
    const first=page.locator('#section-form-x .review-item').first();await first.locator('summary').click();
    assert.ok((await first.locator('.answer-box').innerText()).trim().length>2);
    await page.locator('#search').fill('连续');
    assert.ok(await page.locator('#content .review-item:visible').count()>0);
    assert.equal(await page.locator('#content .review-item:visible').evaluateAll(nodes=>nodes.every(n=>n.dataset.search.includes('连续'))),true);
    await page.locator('#arm').selectOption('C');
    assert.equal(await page.locator('#content .review-item:visible').evaluateAll(nodes=>nodes.every(n=>n.dataset.group.split(' ').includes('C'))),true);
    for(const width of [1440,1280,390]){await page.setViewportSize({width,height:850});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'review width '+width);}
    assert.deepEqual(errors,[]);
    console.log('教师审阅浏览器通过，逐项核对 '+data.sections.length+' 个目录分区、题目、答案、搜索、组别和匿名访问限制。');
  }finally{
    await browser?.close();if(child.exitCode===null){const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped;}
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
verifyReviewPage().catch(e=>{console.error(e.message);process.exitCode=1;});
