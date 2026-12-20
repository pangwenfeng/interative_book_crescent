import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bailianProvider, chunkSourceSegments, MAX_SOURCE_CHUNK_CHARACTERS } from "./model-provider";
import { createGeneratedBook, generatedDraftSchema, type GeneratedDraft } from "./book";

vi.mock("server-only", () => ({}));

const draft: GeneratedDraft = {
  title: "水循环",
  chapter_title: "蒸发与凝结",
  summary: "水在不同环境中循环。",
  concepts: [
    { name: "蒸发", explanation: "水变成水汽。", paragraph_id: "p1", quote: "水蒸发形成水汽。" },
    { name: "凝结", explanation: "水汽形成水滴。", paragraph_id: "p1", quote: "水汽凝结形成水滴。" },
  ],
  steps: [{ text: "水蒸发。", visual_description: "水汽上升。", visual_type: "flow", visual_labels: ["水", "水汽"] }, { text: "水汽凝结。", visual_description: "形成水滴。", visual_type: "reveal", visual_labels: ["水汽", "水滴"] }],
  quiz: { question: "水汽如何形成？", options: ["蒸发", "凝结"], answer_index: 0, correct_feedback: "正确", incorrect_feedback: "再想想" },
  pairs: [{ term: "蒸发", description: "水变为水汽" }, { term: "凝结", description: "水汽形成水滴" }],
  image_prompt: "水循环示意图", cover_alt: "水循环示意图",
  game: { mission: "弄清水汽从哪里来", briefing: "寻找蒸发与凝结的证据", gate_prompt: "用两种变化判断水汽如何形成" },
};
const segments = [{ id: "p1", text: "水蒸发形成水汽。水汽凝结形成水滴。", label: "第 1 段" }];

beforeEach(() => {
  vi.stubEnv("DASHSCOPE_BASE_URL", "https://dashscope.aliyuncs.com");
  vi.stubEnv("DASHSCOPE_IMAGE_BASE_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Bailian provider", () => {
  it("uses the OpenAI-compatible endpoint and validates generated JSON", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubEnv("DASHSCOPE_BASE_URL", "https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1");
    vi.stubEnv("DASHSCOPE_TEXT_MODEL", "qwen3.8-flash");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "completed",
      output: [
        { type: "reasoning", content: null, summary: [{ text: "not the answer" }] },
        { type: "message", role: "assistant", phase: "commentary", content: [{ type: "output_text", text: "not the final answer" }] },
        { type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(draft) }] },
      ],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await bailianProvider.generateDraft("", segments);
    expect(result.title).toBe("水循环");
    expect(fetchMock.mock.calls[0][0]).toBe("https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/responses");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      model: "qwen3.8-flash",
      input: [{ role: "system" }, { role: "user" }],
      text: { format: { type: "json_object" } },
      max_output_tokens: 32768,
      enable_thinking: true,
    });
    expect(createGeneratedBook(result, segments).schema_version).toBe(2);
    expect(createGeneratedBook(result, segments).chapters[0].game).toEqual(draft.game);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).input[0].content).toContain("game");
  });

  it("preserves an explicit title instead of replacing the requested topic", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(draft) }] }],
    }))));
    const result = await bailianProvider.generateDraft("寻找太阳系的疆界", segments);
    expect(result.title).toBe("寻找太阳系的疆界");
    expect(createGeneratedBook(result, segments, "寻找太阳系的疆界").title).toBe("寻找太阳系的疆界");
  });

  it("finds citations in earlier chunks sharing the same original ID", () => {
    const sources = [
      { id: "page-1", text: "水蒸发形成水汽。", label: "PDF 第 1 页" },
      { id: "page-1", text: "水汽凝结形成水滴。", label: "PDF 第 1 页" },
    ];
    const splitDraft = { ...draft, concepts: draft.concepts.map((concept) => ({ ...concept, paragraph_id: "page-1" })) };
    expect(createGeneratedBook(splitDraft, sources).chapters[0].concepts.map((concept) => concept.sources[0].quote))
      .toEqual(["水蒸发形成水汽。", "水汽凝结形成水滴。"]);
  });

  it("rejects generic interactions that cannot be distinguished", () => {
    expect(() => createGeneratedBook({ ...draft, quiz: { ...draft.quiz, options: ["相同", "相同"] } }, segments))
      .toThrow("选项不能重复");
    expect(() => createGeneratedBook({ ...draft, pairs: [{ term: "无关主题", description: "解释" }, draft.pairs[1]] }, segments))
      .toThrow("本章知识点");
    expect(() => createGeneratedBook({ ...draft, steps: [draft.steps[0], draft.steps[0]] }, segments))
      .toThrow("事件机关的步骤不能重复");
  });

  it("rejects new generated steps without a visualization template", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify({
        ...draft, steps: draft.steps.map(({ text, visual_description }) => ({ text, visual_description })),
      }) }] }],
    }))));
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({
      code: "MODEL_INVALID_OUTPUT", status: 422,
    });
  });

  it("uses the final response for chapter chat without JSON mode", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "请核对原文。" }] }],
    })));
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.answerQuestion(createGeneratedBook(draft, segments), "是什么？")).resolves.toBe("请核对原文。");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.text).toBeUndefined();
    expect(body.max_output_tokens).toBe(4000);
    expect(fetchMock.mock.calls[0][0]).toBe("https://dashscope.aliyuncs.com/compatible-mode/v1/responses");
  });

  it("splits oversized source segments without losing Unicode text or locations", () => {
    const text = `${"甲".repeat(1600)}。${"😀".repeat(2500)}`;
    const chunks = chunkSourceSegments([{ id: "p1", text, label: "第 1 页" }]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.flat().map((segment) => segment.text).join("")).toBe(text);
    expect(chunks.every((chunk) =>
      chunk.reduce((total, segment) => total + Array.from(segment.text).length, 0) <= MAX_SOURCE_CHUNK_CHARACTERS,
    )).toBe(true);
    expect(chunks.flat().every((segment) => segment.id === "p1" && segment.label === "第 1 页")).toBe(true);
  });

  it("limits both the number of characters and source entries per chunk", () => {
    const sources = Array.from({ length: 51 }, (_, index) => ({
      id: `p${index}`, text: "甲", label: "来源",
    }));
    const chunks = chunkSourceSegments(sources);
    expect(chunks.map((chunk) => chunk.length)).toEqual([50, 1]);
    expect(chunks.flat()).toEqual(sources);
    expect(chunkSourceSegments([{ id: "p", text: "甲".repeat(3000), label: "来源" }])).toHaveLength(1);
    expect(chunkSourceSegments([{ id: "p", text: "甲".repeat(3001), label: "来源" }])).toHaveLength(2);
  });

  it("rejects excessive chunk counts before making any model request", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const sources = Array.from({ length: 801 }, (_, index) => ({
      id: `p${index}`, text: "甲", label: "来源",
    }));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateDraft("", sources)).rejects.toMatchObject({
      code: "MODEL_INVALID_OUTPUT", status: 422,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("summarizes each chunk and generates one draft using verified excerpts", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const sources = [
      { id: "p1", text: `水蒸发形成水汽。${"甲".repeat(1700)}`, label: "第 1 页" },
      { id: "p2", text: `水汽凝结形成水滴。${"乙".repeat(1700)}`, label: "第 2 页" },
    ];
    const resultDraft = {
      ...draft,
      concepts: [draft.concepts[0], { ...draft.concepts[1], paragraph_id: "p2" }],
    };
    const completion = (data: unknown) => new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(data) }] }],
    }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(completion({ points: [{ summary: "水蒸发", paragraph_id: "p1", quote: "水蒸发形成水汽。" }] }))
      .mockResolvedValueOnce(completion({ points: [{ summary: "水汽凝结", paragraph_id: "p2", quote: "水汽凝结形成水滴。" }] }))
      .mockResolvedValueOnce(completion(resultDraft));
    vi.stubGlobal("fetch", fetchMock);
    const result = await bailianProvider.generateDraft("", sources);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const requests = fetchMock.mock.calls.map((call) => JSON.parse(call[1].body));
    expect(requests.every((request) => request.max_output_tokens === 32768)).toBe(true);
    const first = JSON.parse(requests[0].input[1].content);
    const second = JSON.parse(requests[1].input[1].content);
    const final = JSON.parse(requests[2].input[1].content);
    expect(first.source_segments).toEqual([{ id: "p1", text: sources[0].text }]);
    expect(second.source_segments).toEqual([{ id: "p2", text: sources[1].text }]);
    expect(final.source_segments).toEqual([
      { id: "p1", text: "水蒸发形成水汽。" },
      { id: "p2", text: "水汽凝结形成水滴。" },
    ]);
    expect(createGeneratedBook(result, sources).chapters[0].concepts).toHaveLength(2);
  });

  it("stops before final generation if a chunk cites text from another chunk", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const sources = [
      { id: "p1", text: "甲".repeat(3000), label: "第 1 页" },
      { id: "p1", text: "乙".repeat(100), label: "第 1 页" },
    ];
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{
        type: "output_text", text: JSON.stringify({ points: [{ summary: "摘要", paragraph_id: "p1", quote: "乙乙" }] }),
      }] }],
    }))));
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateDraft("", sources)).rejects.toMatchObject({
      code: "MODEL_INVALID_OUTPUT", status: 422, diagnostic: "CHUNK_QUOTE_INVALID",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("repairs chunk citations once without changing the cited source text", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const sources = [
      { id: "p1", text: `水 蒸 发 形 成 水 汽。${"甲".repeat(1700)}`, label: "第 1 页" },
      { id: "p2", text: `水汽凝结形成水滴。${"乙".repeat(1700)}`, label: "第 2 页" },
    ];
    const completion = (data: unknown) => new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(data) }] }],
    }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(completion({ points: [{ summary: "蒸发", paragraph_id: "wrong", quote: "水蒸发形成水汽。" }] }))
      .mockResolvedValueOnce(completion({ points: [{ summary: "蒸发", paragraph_id: "p1", quote: "水蒸发形成水汽。" }] }))
      .mockResolvedValueOnce(completion({ points: [{ summary: "凝结", paragraph_id: "p2", quote: "水汽凝结形成水滴。" }] }))
      .mockResolvedValueOnce(completion({ ...draft, concepts: [draft.concepts[0], { ...draft.concepts[1], paragraph_id: "p2" }] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await bailianProvider.generateDraft("", sources);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(createGeneratedBook(result, sources).chapters[0].concepts[0].sources[0].quote).toBe("水 蒸 发 形 成 水 汽。");
  });

  it("rejects final citations not contained in the verified excerpts", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const sources = [
      { id: "p1", text: `水蒸发形成水汽。${"甲".repeat(1700)}`, label: "第 1 页" },
      { id: "p2", text: `水汽凝结形成水滴。${"乙".repeat(1700)}`, label: "第 2 页" },
    ];
    const completion = (data: unknown) => new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(data) }] }],
    }));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(completion({ points: [{ summary: "蒸发", paragraph_id: "p1", quote: "水蒸发形成水汽。" }] }))
      .mockResolvedValueOnce(completion({ points: [{ summary: "凝结", paragraph_id: "p2", quote: "水汽凝结形成水滴。" }] }))
      .mockResolvedValueOnce(completion({
        ...draft,
        concepts: [{ ...draft.concepts[0], quote: "甲甲" }, { ...draft.concepts[1], paragraph_id: "p2" }],
      }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateDraft("", sources)).rejects.toMatchObject({
      code: "MODEL_INVALID_OUTPUT", status: 422,
    });
  });

  it.each([
    { status: "incomplete", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "{}" }] }] },
    { status: "completed", output: [{ type: "reasoning", summary: [{ text: "{}" }] }] },
    { status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "refusal", refusal: "no" }] }] },
  ])("rejects incomplete or missing assistant output", async (response) => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(response))));
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({ code: "MODEL_INVALID_RESPONSE" });
  });

  it("reports an output token limit without using incomplete text", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(draft) }] }],
    }))));
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
      message: expect.stringContaining("长度限制"),
    });
  });

  it("rejects malformed completed assistant messages", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "completed",
      output: [{ type: "message", role: "assistant", content: null }],
    }))));
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
      message: expect.stringContaining("格式无效"),
    });
  });

  it.each([
    "https://cn-beijing.maas.qianwenaiapi.com.evil.example/compatible-mode/v1",
    "https://cn-beijing.maas.qianwenaiapi.com/api/v1",
  ])("rejects untrusted or invalid text endpoint %s", async (base) => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubEnv("DASHSCOPE_BASE_URL", base);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({ code: "MODEL_CONFIG_INVALID" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a separate trusted image endpoint for the Qianwen text endpoint", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubEnv("DASHSCOPE_BASE_URL", "https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      output: { choices: [{ message: { content: [{ image: "https://example.com/image.png" }] } }] },
    })));
    vi.stubGlobal("fetch", fetchMock);
    expect(() => bailianProvider.validateGenerationConfig()).toThrow("请配置图片服务");
    expect(fetchMock).not.toHaveBeenCalled();
    vi.stubEnv("DASHSCOPE_IMAGE_BASE_URL", "https://dashscope.aliyuncs.com");
    expect(() => bailianProvider.validateGenerationConfig()).not.toThrow();
    await expect(bailianProvider.generateImage("插图")).rejects.toMatchObject({ code: "IMAGE_UNTRUSTED_URL" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation");
  });

  it("does not make a request when the key is missing", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({ code: "MODEL_NOT_CONFIGURED" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects malformed output and untrusted image URLs", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "{}" }] }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ output: { choices: [{ message: { content: [{ image: "https://example.com/image.png" }] } }] } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({ code: "MODEL_INVALID_OUTPUT" });
    await expect(bailianProvider.generateImage("插图")).rejects.toMatchObject({ code: "IMAGE_UNTRUSTED_URL" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects fabricated source quotations", () => {
    const parsed = generatedDraftSchema.parse({ ...draft, concepts: [{ ...draft.concepts[0], quote: "伪造内容" }, draft.concepts[1]] });
    expect(() => createGeneratedBook(parsed, segments)).toThrow("来源片段");
  });

  it.each([
    [401, "MODEL_AUTH_FAILED"],
    [429, "MODEL_RATE_LIMITED"],
  ])("reports provider HTTP %i errors", async (status, code) => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status })));
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({ code });
  });

  it("reports network timeouts", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    await expect(bailianProvider.generateDraft("", segments)).rejects.toMatchObject({ code: "MODEL_UNAVAILABLE" });
  });

  it("downloads a bounded PNG from the documented OSS result host", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ output: { choices: [{ message: { content: [{ image: "https://dashscope-result-sh.oss-cn-shanghai.aliyuncs.com/test.png" }] } }] } })))
      .mockResolvedValueOnce(new Response(bytes, { headers: { "content-type": "image/png" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateImage("插图")).resolves.toEqual({ bytes, contentType: "image/png" });
  });

  it("rejects oversized image responses", async () => {
    vi.stubEnv("DASHSCOPE_API_KEY", "test-key");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ output: { choices: [{ message: { content: [{ image: "https://dashscope-result-sh.oss-cn-shanghai.aliyuncs.com/test.png" }] } }] } })))
      .mockResolvedValueOnce(new Response(new Uint8Array(1), { headers: { "content-type": "image/png", "content-length": String(8 * 1024 * 1024 + 1) } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(bailianProvider.generateImage("插图")).rejects.toMatchObject({ code: "IMAGE_TOO_LARGE" });
  });
});
