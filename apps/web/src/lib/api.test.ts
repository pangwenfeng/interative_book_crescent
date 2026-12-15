import { describe, expect, it, vi } from "vitest";
import { GET as getBook } from "../app/api/books/[shareId]/route";
import { POST as createBook } from "../app/api/books/route";

vi.mock("server-only", () => ({}));

describe("book API prototype", () => {
  it("creates a short public preview without returning the full source", async () => {
    const text = `天体观测帮助研究者了解宇宙变化。${"通过长期测量进行比较。".repeat(12)}`;
    const form = new FormData();
    form.set("title", "观测短体验");
    form.set("text", text);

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
  });

  it("rejects requests that provide both text and a file", async () => {
    const form = new FormData();
    form.set("text", "一些文本");
    form.set("file", new File(["%PDF-1.7"], "sample.pdf", { type: "application/pdf" }));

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

  it("returns not found for malformed or expired share identifiers", async () => {
    const response = await getBook(
      new Request("http://localhost/api/books/not-a-share-id"),
      { params: Promise.resolve({ shareId: "not-a-share-id" }) },
    );
    expect(response.status).toBe(404);
  });
});
