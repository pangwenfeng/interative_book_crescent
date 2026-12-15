import { describe, expect, it } from "vitest";
import {
  BookValidationError,
  bookSchema,
  createLocalDemoBook,
  validateBookSources,
  type SourceSegment,
} from "./book";

const sourceSegments: SourceSegment[] = [
  {
    id: "p1",
    text: "星体按照不同轨道围绕恒星运动。研究者通过长期观测理解它们的变化。",
    label: "原文段落 1",
  },
  {
    id: "p2",
    text: "测量结果需要与观测条件一起解释，不能脱离证据作出判断。",
    label: "原文段落 2",
  },
];

describe("createLocalDemoBook", () => {
  it("creates a one-chapter book whose source quotes are exact input substrings", () => {
    const book = createLocalDemoBook("天体短体验", sourceSegments);

    expect(book.chapters).toHaveLength(1);
    expect(book.chapters[0].concepts).toHaveLength(2);
    expect(bookSchema.safeParse(book).success).toBe(true);

    for (const concept of book.chapters[0].concepts) {
      const source = concept.sources[0];
      const input = sourceSegments.find(
        (segment) => segment.id === source.paragraph_id,
      );
      expect(input?.text.includes(source.quote)).toBe(true);
    }
  });

  it("rejects a quote that is not present in the input", () => {
    const book = createLocalDemoBook("天体短体验", sourceSegments);
    book.chapters[0].concepts[0].sources[0].quote = "伪造来源";

    expect(() => validateBookSources(book, sourceSegments)).toThrow(
      BookValidationError,
    );
  });

  it("rejects an invalid quiz answer index", () => {
    const book = createLocalDemoBook("天体短体验", sourceSegments);
    const quiz = book.chapters[0].scenes.find((scene) => scene.type === "quiz");
    if (!quiz || quiz.type !== "quiz") throw new Error("quiz missing in test");
    quiz.answer_index = quiz.options.length;

    expect(() => validateBookSources(book, sourceSegments)).toThrow(
      "互动题的答案索引无效",
    );
  });

  it("rejects duplicate concept IDs", () => {
    const book = createLocalDemoBook("天体短体验", sourceSegments);
    book.chapters[0].concepts[1].id = book.chapters[0].concepts[0].id;

    expect(() => validateBookSources(book, sourceSegments)).toThrow(
      "概念 ID 重复",
    );
  });
});
