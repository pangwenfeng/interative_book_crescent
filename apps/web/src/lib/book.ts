import { z } from "zod";
import { findSourceQuote } from "./source";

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
    visual_type: z.enum(["orbit", "flow", "compare", "reveal"]).optional(),
    visual_labels: z.array(z.string().min(1).max(18)).min(1).max(3).optional(),
  })
  .strict();

const matchingSceneSchema = z
  .object({
    id: z.string().min(1).max(80),
    type: z.literal("matching_game"),
    title: z.string().min(1).max(120),
    pairs: z.array(
      z.object({
        term: z.string().min(1).max(80),
        description: z.string().min(1).max(200),
      }).strict(),
    ).min(2).max(4),
  })
  .strict();

const gameSchema = z.object({
  mission: z.string().min(1).max(100),
  briefing: z.string().min(1).max(240),
  gate_prompt: z.string().min(1).max(120),
}).strict();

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
  matchingSceneSchema,
]);

const chapterSchema = z
  .object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(120),
    summary: z.string().min(1).max(500),
    concepts: z.array(conceptSchema).min(1).max(5),
    scenes: z.array(sceneSchema).min(1).max(12),
    game: gameSchema.optional(),
  })
  .strict();

const bookBody = z
  .object({
    title: z.string().min(1).max(120),
    chapters: z.array(chapterSchema).length(1),
  })
  .strict();

export const bookSchema = z.discriminatedUnion("schema_version", [
  bookBody.extend({ schema_version: z.literal(1) }),
  bookBody.extend({
    schema_version: z.literal(2),
    cover_alt: z.string().min(1).max(200),
  }),
]);

export const generatedDraftSchema = z.object({
  title: z.string().min(1).max(120),
  chapter_title: z.string().min(1).max(120),
  summary: z.string().min(1).max(500),
  concepts: z.array(z.object({
    name: z.string().min(1).max(100),
    explanation: z.string().min(1).max(500),
    paragraph_id: z.string().min(1).max(80),
    quote: z.string().min(1).max(240),
  }).strict()).min(2).max(4),
  steps: z.array(stepSchema).min(2).max(5),
  quiz: z.object({
    question: z.string().min(1).max(300),
    options: z.array(z.string().min(1).max(240)).min(2).max(4),
    answer_index: z.number().int().min(0).max(3),
    correct_feedback: z.string().min(1).max(300),
    incorrect_feedback: z.string().min(1).max(300),
  }).strict(),
  pairs: z.array(z.object({
    term: z.string().min(1).max(80),
    description: z.string().min(1).max(200),
  }).strict()).min(2).max(4),
  image_prompt: z.string().min(1).max(400),
  cover_alt: z.string().min(1).max(200),
  game: gameSchema.optional(),
}).strict();

export type GeneratedDraft = z.infer<typeof generatedDraftSchema>;
export type Book = z.infer<typeof bookSchema>;
export type Chapter = Book["chapters"][number];
export type Scene = Chapter["scenes"][number];
export type Step = z.infer<typeof stepSchema>;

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

export function createGeneratedBook(
  draft: GeneratedDraft,
  sourceSegments: SourceSegment[],
  requestedTitle = "",
): Book {
  if (new Set(draft.concepts.map((concept) => concept.name)).size !== draft.concepts.length) {
    throw new BookValidationError("知识点名称重复。");
  }
  if (new Set(draft.quiz.options).size !== draft.quiz.options.length) {
    throw new BookValidationError("选择题的选项不能重复。");
  }
  if (draft.quiz.correct_feedback.trim() === draft.quiz.incorrect_feedback.trim()) {
    throw new BookValidationError("选择题的正误反馈必须不同。");
  }
  if (new Set(draft.steps.map((step) => step.text.trim())).size !== draft.steps.length) {
    throw new BookValidationError("事件机关的步骤不能重复。");
  }
  const conceptNames = new Set(draft.concepts.map((concept) => concept.name));
  if (draft.pairs.some((pair) => !conceptNames.has(pair.term))) {
    throw new BookValidationError("配对题须使用本章知识点。");
  }
  const sources = new Map<string, SourceSegment[]>();
  for (const segment of sourceSegments) {
    const matches = sources.get(segment.id) ?? [];
    matches.push(segment);
    sources.set(segment.id, matches);
  }
  const concepts = draft.concepts.map((concept, index) => {
    const match = sources.get(concept.paragraph_id)?.map((segment) => ({
      segment, quote: findSourceQuote(segment.text, concept.quote),
    })).find((candidate) => candidate.quote !== undefined);
    const source = match?.segment;
    const quote = match?.quote;
    if (!source || quote === undefined) {
      throw new BookValidationError("模型引用的来源片段与输入内容不匹配。");
    }
    return {
      id: `concept-${index + 1}`,
      name: concept.name,
      explanation: concept.explanation,
      sources: [{
        paragraph_id: source.id,
        quote,
        location: { label: source.label },
      }],
    };
  });
  const candidate = {
    schema_version: 2 as const,
    title: requestedTitle.trim() || draft.title,
    cover_alt: draft.cover_alt,
    chapters: [{
      id: "chapter-1",
      title: draft.chapter_title,
      summary: draft.summary,
      concepts,
      ...(draft.game ? { game: draft.game } : {}),
      scenes: [
        ...concepts.map((concept, index) => ({
          id: `card-${index + 1}`,
          type: "knowledge_card" as const,
          concept_id: concept.id,
        })),
        {
          id: "steps-1",
          type: "step_animation" as const,
          title: "分步探索",
          steps: draft.steps,
        },
        { id: "quiz-1", type: "quiz" as const, ...draft.quiz },
        {
          id: "match-1",
          type: "matching_game" as const,
          title: "概念配对",
          pairs: draft.pairs,
        },
      ],
    }],
  };
  const parsed = bookSchema.safeParse(candidate);
  if (!parsed.success) throw new BookValidationError("模型内容未通过结构校验。");
  validateBookSources(parsed.data, sourceSegments);
  return parsed.data;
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
  const segmentById = new Map<string, string[]>();
  for (const segment of sourceSegments) {
    const texts = segmentById.get(segment.id) ?? [];
    texts.push(segment.text);
    segmentById.set(segment.id, texts);
  }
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
    if (scene.type === "matching_game" &&
        (new Set(scene.pairs.map((pair) => pair.term)).size !== scene.pairs.length ||
         new Set(scene.pairs.map((pair) => pair.description)).size !== scene.pairs.length)) {
      throw new BookValidationError("配对游戏的选项不能重复。");
    }
  }

  for (const concept of chapter.concepts) {
    for (const source of concept.sources) {
      const originalText = segmentById.get(source.paragraph_id);
      if (!originalText?.some((text) => text.includes(source.quote))) {
        throw new BookValidationError("来源片段与输入内容不匹配。");
      }
    }
  }
}
