const assert = require("node:assert/strict");
const { createCircuitBreaker } = require("../lib/model-circuit-breaker");

const originalFetch = global.fetch;
const originalEnv = {
  LLM_PROVIDER: process.env.LLM_PROVIDER,
  OPENAI_COMPATIBLE_API_KEY: process.env.OPENAI_COMPATIBLE_API_KEY,
  OPENAI_COMPATIBLE_BASE_URL: process.env.OPENAI_COMPATIBLE_BASE_URL,
  OPENAI_COMPATIBLE_MODEL: process.env.OPENAI_COMPATIBLE_MODEL,
  OPENAI_COMPATIBLE_WIRE_API: process.env.OPENAI_COMPATIBLE_WIRE_API,
  OPENAI_COMPATIBLE_ENABLE_THINKING: process.env.OPENAI_COMPATIBLE_ENABLE_THINKING,
  GRADING_ENABLE_THINKING: process.env.GRADING_ENABLE_THINKING
};

process.env.LLM_PROVIDER = "openai-compatible";
process.env.OPENAI_COMPATIBLE_API_KEY = "test-key";
process.env.OPENAI_COMPATIBLE_BASE_URL = "https://api.siliconflow.cn/v1";
process.env.OPENAI_COMPATIBLE_MODEL = "Qwen/Qwen3.5-35B-A3B";
process.env.OPENAI_COMPATIBLE_WIRE_API = "chat-completions";
process.env.OPENAI_COMPATIBLE_ENABLE_THINKING = "";

const requests = [];
global.fetch = async (_url, options = {}) => {
  requests.push(JSON.parse(options.body || "{}"));
  if (requests.length === 1) {
    return {
      ok: false,
      status: 400,
      text: async () => JSON.stringify({
        code: 20024,
        message: "Json mode is not supported for this model."
      })
    };
  }
  return {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ message: { content: '{"action":"stay_silent","confidence":0.8}' } }]
    })
  };
};

(async () => {
  try {
    delete require.cache[require.resolve("../lib/llm")];
    const llm = require("../lib/llm");
    const result = await llm.completeChat({
      system: "Return JSON.",
      user: "Stay silent.",
      jsonHint: true,
      maxTokens: 80
    });

    assert.equal(requests.length, 2, "unsupported JSON mode should retry exactly once");
    assert.deepEqual(requests[0].response_format, { type: "json_object" });
    assert.equal(requests[0].enable_thinking, false, "structured Qwen grading must reserve tokens for the JSON answer");
    assert.equal(requests[1].response_format, undefined);
    assert.equal(requests[1].enable_thinking, false);
    assert.equal(result.text, '{"action":"stay_silent","confidence":0.8}');
    const deepseek = llm._internals.completionRequest({wireApi:'chat-completions',model:'DeepSeek-V4-Flash',system:'Return JSON.',user:'Synthetic request',jsonHint:true,maxTokens:600});
    assert.deepEqual(deepseek.thinking,{type:'disabled'},'Bounded DeepSeek V4 JSON requests must disable the default thinking mode');
    assert.equal(deepseek.enable_thinking,undefined,'Use the documented DeepSeek parameter, not the Qwen extension');
    assert.equal(llm._internals.completionRequest({model:'DeepSeek-V4-Flash',jsonHint:false}).thinking,undefined,'Ordinary conversation remains unchanged');
    assert.equal(llm._internals.completionRequest({model:'unrelated-model',jsonHint:true}).thinking,undefined,'Do not send provider-specific parameters to unrelated models');

    process.env.OPENAI_COMPATIBLE_ENABLE_THINKING = "false";
    const flashRequest = { model: "deepseek-flash", jsonHint: false };
    const flashBody = llm._internals.completionRequest(flashRequest);
    assert.deepEqual(flashBody.thinking, { type: "disabled" });
    assert.equal(flashBody.enable_thinking, undefined);

    process.env.OPENAI_COMPATIBLE_ENABLE_THINKING = "true";
    assert.deepEqual(llm._internals.completionRequest(flashRequest).thinking, { type: "enabled" });
    assert.throws(
      () => llm._internals.completionRequest({ ...flashRequest, enableThinking: "sometimes" }),
      { code: "LLM_CONFIG_INVALID" }
    );

    const flashRequests = [];
    let cancelled = false;
    global.fetch = async (_url, options) => {
      flashRequests.push(JSON.parse(options.body));
      if (flashRequests.length === 1) {
        return {
          status: 429,
          headers: new Headers({ "Retry-After": "1" }),
          body: { cancel: async () => { cancelled = true; } }
        };
      }
      const content = flashRequests.length === 2 ? "Completed after rate limit." : JSON.stringify({
        score: 1, isCorrect: true, confidence: 1, errorType: "none",
        weakConcepts: [], rubricScores: [], feedback: "Checked.", reasoning: "Synthetic result."
      });
      return Response.json({
        model: "deepseek-v4.1-flash-20261201",
        choices: [{ message: { content } }]
      });
    };
    const flash = await llm.completeChat({
      ...flashRequest,
      baseUrl: "https://api.deepseek.com/v1",
      enableThinking: "false",
      user: "Synthetic request",
      retryTransientHttp: true,
      requireModelIdentity: true
    });
    assert.equal(flash.text, "Completed after rate limit.");
    assert.equal(flash.modelInfo.identityMatch, "dated_snapshot");
    assert.equal(flash.modelInfo.transport.attempts, 2);
    assert.equal(flash.modelInfo.transport.httpRetryStatus, 429);
    assert.equal(cancelled, true);
    assert.equal(flashRequests.length, 2);
    assert.deepEqual(flashRequests[1], flashRequests[0]);
    assert.deepEqual(flashRequests[0].thinking, { type: "disabled" });
    assert.equal(flashRequests[0].enable_thinking, undefined);

    const grading = require("../lib/agents/grading");
    const gradingRequestEnv = {
      GRADING_LLM_PROVIDER: "openai-compatible",
      GRADING_API_KEY: "test-key",
      GRADING_BASE_URL: "https://api.deepseek.com/v1",
      GRADING_MODEL: "deepseek-flash",
      GRADING_WIRE_API: "chat-completions"
    };
    for (const [key, value] of Object.entries(gradingRequestEnv)) {
      originalEnv[key] = process.env[key];
      process.env[key] = value;
    }
    process.env.GRADING_ENABLE_THINKING = "false";
    assert.equal(grading.gradingRuntimeInfo().enableThinking, false);
    const graded = await grading.gradeOne({ questionId: "synthetic", points: 1, response: "Synthetic answer" });
    assert.equal(graded.score, 1);
    assert.equal(flashRequests.length, 3);
    assert.deepEqual(flashRequests[2].thinking, { type: "disabled" });
    assert.equal(flashRequests[2].enable_thinking, undefined);

    const now = 10_000;
    const breaker = createCircuitBreaker({ threshold: 3, clock: () => now });
    for (const [retryAfterMs, cooldown] of [[1_000, 3_000], [500_000, 300_000]]) {
      const key = `flash-${retryAfterMs}`;
      const error = Object.assign(new Error("Rate limit"), { code: "MODEL_HTTP_ERROR", status: 429, retryAfterMs });
      for (let failures = 1; failures <= 3; failures++) {
        breaker.finish(breaker.begin(key), error);
        assert.equal(breaker.snapshot(key).failures, failures);
        assert.equal(breaker.snapshot(key).openUntil, failures < 3 ? 0 : now + cooldown);
      }
      assert.throws(() => breaker.begin(key), { code: "MODEL_SERVICE_UNAVAILABLE", retryAfterMs: cooldown });
    }
    console.log("LLM JSON mode, DeepSeek thinking and identity, HTTP retry, and circuit-breaker tests passed");
  } finally {
    global.fetch = originalFetch;
    Object.entries(originalEnv).forEach(([key, value]) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
