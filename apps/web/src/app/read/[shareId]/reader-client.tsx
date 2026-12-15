"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Book, Chapter, Scene, bookSchema } from "@/lib/book";

type QuizState = {
  selected: number | null;
  submitted: boolean;
};

function isComplete(scenes: Scene[], completedIds: string[]): boolean {
  return scenes.length > 0 && scenes.every((scene) => completedIds.includes(scene.id));
}

export default function ReadPage({ shareId }: { shareId: string }) {
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [stepIndexes, setStepIndexes] = useState<Record<string, number>>({});
  const [quizStates, setQuizStates] = useState<Record<string, QuizState>>({});
  const [copyMessage, setCopyMessage] = useState("");
  const [progressReady, setProgressReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBook() {
      try {
        const response = await fetch(`/api/books/${encodeURIComponent(shareId)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        const parsed = bookSchema.safeParse(result);
        if (!response.ok || !parsed.success) {
          setError("这本互动书不存在，或本地体验数据已过期。");
          return;
        }

        setBook(parsed.data);
        try {
          const saved = window.localStorage.getItem(`crescent-progress:${shareId}`);
          if (saved) {
            const progress: unknown = JSON.parse(saved);
            if (
              Array.isArray(progress) &&
              progress.every((item) => typeof item === "string")
            ) {
              setCompletedIds(progress);
            }
          }
        } catch {
          setCompletedIds([]);
        }
        setProgressReady(true);
      } catch {
        if (!controller.signal.aborted) {
          setError("无法连接本地服务，请确认开发服务器正在运行。");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadBook();
    return () => controller.abort();
  }, [shareId]);

  useEffect(() => {
    if (!progressReady) return;
    try {
      window.localStorage.setItem(
        `crescent-progress:${shareId}`,
        JSON.stringify(completedIds),
      );
    } catch {
      // Reading remains available if browser storage is disabled.
    }
  }, [completedIds, progressReady, shareId]);

  const chapter = book?.chapters[0];
  const progress = useMemo(() => {
    if (!chapter || chapter.scenes.length === 0) return 0;
    return Math.round(
      (chapter.scenes.filter((scene) => completedIds.includes(scene.id)).length /
        chapter.scenes.length) *
        100,
    );
  }, [chapter, completedIds]);

  function markComplete(sceneId: string) {
    setCompletedIds((current) =>
      current.includes(sceneId) ? current : [...current, sceneId],
    );
  }

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyMessage("已复制链接；获得链接的人都可以阅读和转发。");
    } catch {
      setCopyMessage("复制失败，请从浏览器地址栏手动复制此链接。");
    }
    window.setTimeout(() => setCopyMessage(""), 3500);
  }

  if (loading) {
    return (
      <main className="reader-loading" aria-live="polite">
        <p className="eyebrow">CRESCENT · SHORT EXPERIENCE</p>
        <h1>正在打开这次探索…</h1>
      </main>
    );
  }

  if (error || !book || !chapter) {
    return (
      <main className="reader-error">
        <p className="eyebrow">CRESCENT</p>
        <h1>暂时找不到这本互动书</h1>
        <p>{error || "本地临时数据可能已过期，请重新创建短体验。"}</p>
        <Link href="/">返回首页</Link>
      </main>
    );
  }

  const concepts = new Map(chapter.concepts.map((concept) => [concept.id, concept]));
  const chapterComplete = isComplete(chapter.scenes, completedIds);

  return (
    <main className="reader-shell">
      <header className="reader-header">
        <Link className="wordmark" href="/" aria-label="返回 Crescent 首页">
          <span className="wordmark-mark" aria-hidden="true">C</span>
          <span>
            CRESCENT <span className="wordmark-cn">互动科普书</span>
          </span>
        </Link>
        <div className="reader-actions">
          <button className="share-button" type="button" onClick={copyShareLink}>
            分享链接
          </button>
          <Link className="reader-link" href="/">制作新体验</Link>
        </div>
      </header>

      <article className="reader-main">
        <p className="eyebrow">SHORT EXPERIENCE · CHAPTER 01</p>
        <h1 className="reader-title">{book.title}</h1>
        <p className="reader-summary">{chapter.summary}</p>

        <aside className="demo-banner">
          <span aria-hidden="true">✳</span>
          <div>
            <strong>本地演示内容，不是 AI 生成的知识总结</strong>
            卡片展示来自输入的短片段，互动题仅用于验证阅读流程。来源对应不代表内容已通过事实核查。
            本地分享链接会在服务进程重启或四小时后失效。
          </div>
        </aside>

        <section className="progress-card" aria-label="阅读进度">
          <div className="progress-heading">
            <span>本章进度 {chapterComplete ? "· 已完成" : ""}</span>
            <span>{progress}%</span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-label="本章阅读进度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="progress-value" style={{ width: `${progress}%` }} />
          </div>
        </section>

        <h2 className="reader-section-title">{chapter.title}</h2>
        {chapter.scenes.map((scene, index) => (
          <SceneView
            key={scene.id}
            scene={scene}
            index={index}
            concept={scene.type === "knowledge_card" ? concepts.get(scene.concept_id) : undefined}
            completed={completedIds.includes(scene.id)}
            stepIndex={stepIndexes[scene.id] ?? 0}
            quizState={quizStates[scene.id] ?? { selected: null, submitted: false }}
            onMarkComplete={() => markComplete(scene.id)}
            onStepChange={(next) =>
              setStepIndexes((current) => ({ ...current, [scene.id]: next }))
            }
            onQuizChange={(next) => {
              setQuizStates((current) => ({ ...current, [scene.id]: next }));
              if (next.submitted && next.selected !== null) markComplete(scene.id);
            }}
          />
        ))}

        <p className="reader-disclaimer">
          分享说明：此原型中的链接可被转发；内容只暂存于当前服务进程，不适用于公开部署。
        </p>
        {copyMessage && <p className="copy-status" role="status">{copyMessage}</p>}
      </article>
    </main>
  );
}

function SceneView({
  scene,
  index,
  concept,
  completed,
  stepIndex,
  quizState,
  onMarkComplete,
  onStepChange,
  onQuizChange,
}: {
  scene: Scene;
  index: number;
  concept: Chapter["concepts"][number] | undefined;
  completed: boolean;
  stepIndex: number;
  quizState: QuizState;
  onMarkComplete: () => void;
  onStepChange: (next: number) => void;
  onQuizChange: (next: QuizState) => void;
}) {
  if (scene.type === "knowledge_card") {
    if (!concept) return null;
    return (
      <section className="reader-scene" aria-labelledby={`${scene.id}-title`}>
        <p className="scene-kicker">KNOWLEDGE CARD · {String(index + 1).padStart(2, "0")}</p>
        <h3 id={`${scene.id}-title`}>{concept.name}</h3>
        <p className="scene-explanation">{concept.explanation}</p>
        {concept.sources.map((source) => (
          <blockquote className="source-quote" key={`${source.paragraph_id}:${source.quote}`}>
            <span className="source-label">来源 · {source.location.label}</span>
            {source.quote}
          </blockquote>
        ))}
        <div className="scene-progress">
          <span>来源片段请回到原文核对</span>
          <button
            className="quiet-button"
            type="button"
            aria-pressed={completed}
            onClick={onMarkComplete}
          >
            {completed ? "已标记阅读" : "标记为已读"}
          </button>
        </div>
      </section>
    );
  }

  if (scene.type === "step_animation") {
    const currentStep = scene.steps[stepIndex] ?? scene.steps[0];
    return (
      <section className="reader-scene" aria-labelledby={`${scene.id}-title`}>
        <p className="scene-kicker">GUIDED READING · {String(index + 1).padStart(2, "0")}</p>
        <h3 id={`${scene.id}-title`}>{scene.title}</h3>
        <p className="step-counter" aria-live="polite">
          第 {stepIndex + 1} 步 / 共 {scene.steps.length} 步
        </p>
        <p className="step-copy">{currentStep.text}</p>
        <p className="scene-progress">{currentStep.visual_description}</p>
        <div className="scene-progress">
          <span>{completed ? "已完成" : "使用按钮逐步阅读"}</span>
          <div className="step-controls">
            <button
              className="step-button"
              type="button"
              disabled={stepIndex <= 0}
              onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
            >
              上一步
            </button>
            <button
              className="step-button"
              type="button"
              onClick={() => {
                const next = Math.min(scene.steps.length - 1, stepIndex + 1);
                onStepChange(next);
                if (next === scene.steps.length - 1) onMarkComplete();
              }}
            >
              {stepIndex === scene.steps.length - 1 ? "完成" : "下一步"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="reader-scene" aria-labelledby={`${scene.id}-title`}>
      <p className="scene-kicker">QUICK CHECK · {String(index + 1).padStart(2, "0")}</p>
      <h3 id={`${scene.id}-title`}>{scene.question}</h3>
      <form
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onQuizChange({ ...quizState, submitted: true });
        }}
      >
        <div className="quiz-options">
          {scene.options.map((option, optionIndex) => (
            <label className="quiz-option" key={`${scene.id}-option-${optionIndex}`}>
              <input
                type="radio"
                name={scene.id}
                value={optionIndex}
                checked={quizState.selected === optionIndex}
                onChange={() =>
                  onQuizChange({ selected: optionIndex, submitted: false })
                }
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        <button className="submit-answer" type="submit">提交答案</button>
        {quizState.submitted && quizState.selected === null && (
          <p className="quiz-feedback" role="alert">请选择一个选项再提交。</p>
        )}
        {quizState.submitted && quizState.selected !== null && (
          <p
            className={`quiz-feedback${quizState.selected === scene.answer_index ? " correct" : ""}`}
            role="status"
          >
            {quizState.selected === scene.answer_index
              ? scene.correct_feedback
              : scene.incorrect_feedback}
          </p>
        )}
      </form>
    </section>
  );
}
