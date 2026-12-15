import { z } from "zod";

const sourceSchema = z
  .object({
    paragraph_id: z.string().min(1).max(80),
    quote: z.string().min(1).max(240),
    location: z.object({ label: z.string().min(1).max(120) }).strict(),
  })
  .strict();

const conceptSchema = z
  .object({
    id: z.string().min(1).max(80),
    name: z.string().min(1).max(100),
    explanation: z.string().min(1).max(500),
    sources: z.array(sourceSchema).min(1).max(4),
  })
  .strict();

const stepSchema = z
  .object({
    text: z.string().min(1).max(500),
    visual_description: z.string().min(1).max(200),
  })
  .strict();

const sceneSchema = z.discriminatedUnion("type", [
  z
    .object({
      id: z.string().min(1).max(80),
      type: z.literal("knowledge_card"),
      concept_id: z.string().min(1).max(80),
    })
    .strict(),
  z
    .object({
      id: z.string().min(1).max(80),
      type: z.literal("step_animation"),
      title: z.string().min(1).max(120),
      steps: z.array(stepSchema).min(2).max(8),
    })
    .strict(),
  z
    .object({
      id: z.string().min(1).max(80),
      type: z.literal("quiz"),
      question: z.string().min(1).max(300),
      options: z.array(z.string().min(1).max(240)).min(2).max(4),
      answer_index: z.number().int().min(0).max(3),
      correct_feedback: z.string().min(1).max(300),
      incorrect_feedback: z.string().min(1).max(300),
    })
    .strict(),
]);

const chapterSchema = z
  .object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(120),
    summary: z.string().min(1).max(500),
    concepts: z.array(conceptSchema).min(1).max(5),
    scenes: z.array(sceneSchema).min(1).max(12),
  })
  .strict();

export const bookSchema = z
  .object({
    schema_version: z.literal(1),
    title: z.string().min(1).max(120),
    chapters: z.array(chapterSchema).length(1),
  })
  .strict();

export type Book = z.infer<typeof bookSchema>;
export type Chapter = Book["chapters"][number];
export type Scene = Chapter["scenes"][number];

export type SourceSegment = {
  id: string;
  text: string;
  label: string;
};

export class BookValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookValidationError";
  }
}

export function createLocalDemoBook(
  title: string,
  sourceSegments: SourceSegment[],
): Book {
  const selectedSegments = sourceSegments
    .filter((segment) => segment.text.trim().length > 0)
    .slice(0, 3);

  if (selectedSegments.length === 0) {
    throw new BookValidationError("没有可展示的来源片段。");
  }

  const concepts = selectedSegments.map((segment, index) => {
    const characters = Array.from(segment.text);
    const quoteLength = Math.min(180, Math.max(1, characters.length - 1));
    const quote = characters.slice(0, quoteLength).join("").trim();
    return {
      id: `concept-${index + 1}`,
      name: `来源片段 ${index + 1}`,
      explanation:
        "这是本地演示占位说明，不是模型总结。请结合下方原文自行核对。",
      sources: [
        {
          paragraph_id: segment.id,
          quote,
          location: { label: segment.label },
        },
      ],
    };
  });

  const firstQuote = concepts[0].sources[0].quote;
  const book: Book = {
    schema_version: 1,
    title: title.trim() || "科普短体验",
    chapters: [
      {
        id: "chapter-1",
        title: "短体验",
        summary:
          "本地演示仅展示输入中的可追溯片段；尚未接入模型总结或事实核查。",
        concepts,
        scenes: [
          ...concepts.map((concept, index) => ({
            id: `card-${index + 1}`,
            type: "knowledge_card" as const,
            concept_id: concept.id,
          })),
          {
            id: "steps-1",
            type: "step_animation" as const,
            title: "阅读与核对",
            steps: [
              {
                text: "先阅读卡片中的来源片段，留意原文如何表达。",
                visual_description: "以固定文本卡片展示输入片段。",
              },
              {
                text: "再回到来源位置核对。片段匹配不等于解释已经过事实验证。",
                visual_description: "显示来源位置和核对提示。",
              },
            ],
          },
          {
            id: "quiz-1",
            type: "quiz" as const,
            question: "哪一项是本页展示的原文片段？",
            options: [firstQuote, "这是演示用干扰项，不来自输入内容。"],
            answer_index: 0,
            correct_feedback: "该选项与页面展示的来源片段一致。",
            incorrect_feedback: "请对照知识卡片中的来源片段再试一次。",
          },
        ],
      },
    ],
  };

  const parsed = bookSchema.safeParse(book);
  if (!parsed.success) {
    throw new BookValidationError("本地演示内容未通过结构校验。");
  }

  validateBookSources(book, sourceSegments);
  return parsed.data;
}

export function validateBookSources(
  book: Book,
  sourceSegments: SourceSegment[],
): void {
  const segmentById = new Map(
    sourceSegments.map((segment) => [segment.id, segment.text]),
  );
  const chapter = book.chapters[0];
  const conceptIds = new Set(chapter.concepts.map((concept) => concept.id));
  const sceneIds = chapter.scenes.map((scene) => scene.id);

  if (conceptIds.size !== chapter.concepts.length) {
    throw new BookValidationError("概念 ID 重复。");
  }
  if (new Set(sceneIds).size !== sceneIds.length) {
    throw new BookValidationError("互动场景 ID 重复。");
  }

  for (const scene of chapter.scenes) {
    if (
      scene.type === "knowledge_card" &&
      !conceptIds.has(scene.concept_id)
    ) {
      throw new BookValidationError("知识卡片引用了不存在的概念。");
    }

    if (
      scene.type === "quiz" &&
      scene.answer_index >= scene.options.length
    ) {
      throw new BookValidationError("互动题的答案索引无效。");
    }
  }

  for (const concept of chapter.concepts) {
    for (const source of concept.sources) {
      const originalText = segmentById.get(source.paragraph_id);
      if (!originalText || !originalText.includes(source.quote)) {
        throw new BookValidationError("来源片段与输入内容不匹配。");
      }
    }
  }
}
