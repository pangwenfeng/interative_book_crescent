import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getBook } from "../app/api/books/[shareId]/route";
import { POST as createBook } from "../app/api/books/route";
import { POST as chat } from "../app/api/books/[shareId]/chat/route";
import { GET as getImage } from "../app/api/books/[shareId]/image/route";
import { bailianProvider, ModelError } from "./model-provider";
import { logEvent } from "./logger";

vi.mock("server-only", () => ({}));
vi.mock("./logger", () => ({ logEvent: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("book API prototype", () => {
  it("creates a short public preview without returning the full source", async () => {
    const text = `天体观测帮助研究者了解宇宙变化。${"通过长期测量进行比较。".repeat(12)}`;
    vi.spyOn(bailianProvider, "validateGenerationConfig").mockImplementation(() => {});
    vi.spyOn(bailianProvider, "generateDraft").mockResolvedValue({
      title: "观测短体验", chapter_title: "观察", summary: "测量与观察。",
      concepts: [
        { name: "观测", explanation: "收集数据", paragraph_id: "text-1", quote: "天体观测帮助研究者了解宇宙变化。" },
        { name: "测量", explanation: "比较数据", paragraph_id: "text-1", quote: "通过长期测量进行比较。" },
      ],
      steps: [{ text: "观察", visual_description: "观察", visual_type: "reveal", visual_labels: ["观察"] }, { text: "比较", visual_description: "比较", visual_type: "compare", visual_labels: ["观测", "比较"] }],
      quiz: { question: "需要什么？", options: ["测量", "猜测"], answer_index: 0, correct_feedback: "正确", incorrect_feedback: "再想想" },
      pairs: [{ term: "观测", description: "收集数据" }, { term: "测量", description: "比较数据" }],
      image_prompt: "绘制宇宙", cover_alt: "宇宙示意图",
    });
    vi.spyOn(bailianProvider, "generateImage").mockResolvedValue({ bytes: new Uint8Array([137,80,78,71,13,10,26,10]), contentType: "image/png" });
    vi.spyOn(bailianProvider, "answerQuestion").mockResolvedValue("本章介绍观测与测量。");
    const form = new FormData();
    form.set("title", "观测短体验");
    form.set("text", text);
    form.set("consent", "yes");

    const response = await createBook(
      new Request("http://localhost/api/books", {
        method: "POST",
        body: form,
      }),
    );
    const result = (await response.json()) as { share_id: string };

    expect(response.status).toBe(201);
    expect(result.share_id).toMatch(/^[A-Za-z0-9_-]{22}$/u);

    const readResponse = await getBook(
      new Request(`http://localhost/api/books/${result.share_id}`),
      { params: Promise.resolve({ shareId: result.share_id }) },
    );
    const book = await readResponse.json();

    expect(readResponse.status).toBe(200);
    expect(book.title).toBe("观测短体验");
    expect(book.chapters).toHaveLength(1);
    expect(JSON.stringify(book)).not.toContain(text);
    expect(book.schema_version).toBe(2);
    const imageResponse = await getImage(new Request("http://localhost/image"), { params: Promise.resolve({ shareId: result.share_id }) });
    expect(imageResponse.headers.get("content-type")).toBe("image/png");
    const chatResponse = await chat(new Request("http://localhost/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "本章讲什么？", consent: true }),
    }), { params: Promise.resolve({ shareId: result.share_id }) });
    expect(await chatResponse.json()).toEqual({ answer: "本章介绍观测与测量。" });
    const answerSpy = vi.spyOn(bailianProvider, "answerQuestion");
    const noConsentResponse = await chat(new Request("http://localhost/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "本章讲什么？", consent: false }),
    }), { params: Promise.resolve({ shareId: result.share_id }) });
    expect(noConsentResponse.status).toBe(400);
    expect(answerSpy).toHaveBeenCalledTimes(1);
    const oversizedResponse = await chat(new Request("http://localhost/chat", {
      method: "POST",
      body: JSON.stringify({ question: "a".repeat(5000), consent: true }),
    }), { params: Promise.resolve({ shareId: result.share_id }) });
    expect(oversizedResponse.status).toBe(413);
    expect(answerSpy).toHaveBeenCalledTimes(1);
  });

  it("rejects requests that provide both text and a file", async () => {
    const form = new FormData();
    form.set("text", "一些文本");
    form.set("file", new File(["%PDF-1.7"], "sample.pdf", { type: "application/pdf" }));
    form.set("consent", "yes");

    const response = await createBook(
      new Request("http://localhost/api/books", {
        method: "POST",
        body: form,
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
  });

  it("does not call a model without consent", async () => {
      const spy = vi.spyOn(bailianProvider, "generateDraft");
      const form = new FormData();
      form.set("text", "测试".repeat(100));
      const response = await createBook(new Request("http://localhost/api/books", { method: "POST", body: form }));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("CONSENT_REQUIRED");
      expect(spy).not.toHaveBeenCalled();
  });

  it("returns provider errors without publishing a book", async () => {
      vi.spyOn(bailianProvider, "validateGenerationConfig").mockImplementation(() => {});
      vi.spyOn(bailianProvider, "generateDraft").mockRejectedValue(new ModelError("MODEL_NOT_CONFIGURED", "请配置密钥。", 503));
      const form = new FormData();
      form.set("text", "测试".repeat(100));
      form.set("consent", "yes");
      const response = await createBook(new Request("http://localhost/api/books", { method: "POST", body: form }));
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe("MODEL_NOT_CONFIGURED");
  });

  it("records the safe model failure category without request contents", async () => {
    vi.spyOn(bailianProvider, "validateGenerationConfig").mockImplementation(() => {});
    vi.spyOn(bailianProvider, "generateDraft").mockRejectedValue(
      new ModelError("MODEL_INVALID_RESPONSE", "安全提示", 502, "OUTPUT_TOKEN_LIMIT"),
    );
    const form = new FormData();
    form.set("text", "测试正文".repeat(30));
    form.set("consent", "yes");
    const response = await createBook(new Request("http://localhost/api/books", { method: "POST", body: form }));
    expect(response.status).toBe(502);
    expect(logEvent).toHaveBeenCalledWith(expect.objectContaining({
      event: "book_failed", code: "MODEL_INVALID_RESPONSE", diagnostic: "OUTPUT_TOKEN_LIMIT",
    }));
    expect(JSON.stringify(vi.mocked(logEvent).mock.calls)).not.toContain("测试正文");
  });

  it("checks image configuration before requesting a draft", async () => {
    vi.spyOn(bailianProvider, "validateGenerationConfig").mockImplementation(() => {
      throw new ModelError("MODEL_CONFIG_INVALID", "请配置图片服务。", 503);
    });
    const generateDraft = vi.spyOn(bailianProvider, "generateDraft");
    const form = new FormData();
    form.set("text", "测试".repeat(100));
    form.set("consent", "yes");
    const response = await createBook(new Request("http://localhost/api/books", { method: "POST", body: form }));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("MODEL_CONFIG_INVALID");
    expect(generateDraft).not.toHaveBeenCalled();
  });

  it("keeps an explicitly requested title in the published book", async () => {
    vi.spyOn(bailianProvider, "validateGenerationConfig").mockImplementation(() => {});
    vi.spyOn(bailianProvider, "generateDraft").mockResolvedValue({
      title: "泛化标题", chapter_title: "观测", summary: "测量与观察。",
      concepts: [
        { name: "观测", explanation: "收集数据", paragraph_id: "text-1", quote: "天体观测" },
        { name: "测量", explanation: "比较数据", paragraph_id: "text-1", quote: "长期测量" },
      ],
      steps: [{ text: "观察", visual_description: "观察" }, { text: "比较", visual_description: "比较" }],
      quiz: { question: "需要什么？", options: ["测量", "猜测"], answer_index: 0, correct_feedback: "正确", incorrect_feedback: "再想想" },
      pairs: [{ term: "观测", description: "收集数据" }, { term: "测量", description: "比较数据" }],
      image_prompt: "绘制宇宙", cover_alt: "宇宙示意图",
    });
    vi.spyOn(bailianProvider, "generateImage").mockResolvedValue({ bytes: new Uint8Array([137,80,78,71,13,10,26,10]), contentType: "image/png" });
    const form = new FormData();
    form.set("text", `天体观测帮助研究者了解宇宙变化。${"通过长期测量进行比较。".repeat(12)}`);
    form.set("title", "寻找太阳系的疆界");
    form.set("consent", "yes");
    const response = await createBook(new Request("http://localhost/api/books", { method: "POST", body: form }));
    const { share_id } = await response.json();
    const published = await getBook(new Request(`http://localhost/api/books/${share_id}`), { params: Promise.resolve({ shareId: share_id }) });
    expect((await published.json()).title).toBe("寻找太阳系的疆界");
  });

  it("returns not found for malformed or expired share identifiers", async () => {
    const response = await getBook(
      new Request("http://localhost/api/books/not-a-share-id"),
      { params: Promise.resolve({ shareId: "not-a-share-id" }) },
    );
    expect(response.status).toBe(404);
    const chatResponse = await chat(new Request("http://localhost/chat", { method: "POST" }), {
      params: Promise.resolve({ shareId: "not-a-share-id" }),
    });
    expect(chatResponse.status).toBe(404);
  });
});
