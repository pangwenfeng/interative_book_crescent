"use client";

import Link from "next/link";
import Image from "next/image";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Book, Chapter, Scene, bookSchema } from "@/lib/book";
import { getGameProgress, getWorldNodes, restoreGameProgress, SPAWN, type Position } from "@/lib/world";
import { getAdventure, getAdventureCopy, getClue, getSceneAccess } from "@/lib/adventure";
import { MatchingGame, BookChat } from "./reader-interactions";
import { ExplorationMap, sceneLabel } from "./exploration-map";
import { SequenceGame } from "./sequence-game";
import { PixelAvatar } from "@/app/pixel-art";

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
  const [quizStates, setQuizStates] = useState<Record<string, QuizState>>({});
  const [copyMessage, setCopyMessage] = useState("");
  const [progressReady, setProgressReady] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<Position>(SPAWN);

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
            setCompletedIds(restoreGameProgress(progress, parsed.data.chapters[0].scenes));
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
  const progress = useMemo(() => getGameProgress(chapter?.scenes ?? [], completedIds), [chapter, completedIds]);

  function markComplete(sceneId: string) {
    setCompletedIds((current) =>
      current.includes(sceneId) ? current : [...current, sceneId],
    );
  }

  function selectScene(index: number, focus = false) {
    const scene = chapter?.scenes[index];
    if (!scene) return;
    setActiveIndex(index);
    if (focus) {
      const node = getWorldNodes(chapter?.scenes.length ?? 0)[index];
      if (node) setPosition(node);
      window.requestAnimationFrame(() => document.getElementById(`${scene.id}-title`)?.focus());
    }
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
        <PixelAvatar className="loading-avatar" />
        <p className="eyebrow">CRESCENT · SHORT EXPERIENCE</p>
        <h1>正在打开这次探索…</h1>
      </main>
    );
  }

  if (error || !book || !chapter) {
    return (
      <main className="reader-error">
        <PixelAvatar className="loading-avatar" />
        <p className="eyebrow">CRESCENT</p>
        <h1>暂时找不到这本互动书</h1>
        <p>{error || "本地临时数据可能已过期，请重新创建短体验。"}</p>
        <Link href="/">返回首页</Link>
      </main>
    );
  }

  const concepts = new Map(chapter.concepts.map((concept) => [concept.id, concept]));
  const chapterComplete = isComplete(chapter.scenes, completedIds);
  const activeScene = chapter.scenes[activeIndex] ?? chapter.scenes[0];
  const adventure = getAdventure(chapter, completedIds);
  const adventureCopy = getAdventureCopy(chapter);
  const mapScenes = chapter.scenes.map((scene) => ({
    id: scene.id, type: scene.type,
    locked: getSceneAccess(scene, adventure).locked,
    label: scene.type === "knowledge_card" ? concepts.get(scene.concept_id)?.name : scene.type === "step_animation" || scene.type === "matching_game" ? scene.title : scene.type === "quiz" ? scene.question : undefined,
  }));

  return (
    <main className="reader-shell">
      <header className="reader-header">
        <Link className="wordmark" href="/" aria-label="返回 Crescent 首页">
          <PixelAvatar className="wordmark-mark" />
          <span>
            CRESCENT <span className="wordmark-cn">像素知识冒险</span>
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
        <p className="eyebrow">QUEST 01 · 知识冒险</p>
        <h1 className="reader-title">{book.title}</h1>
        <p className="reader-summary">{chapter.summary}</p>

        {book.schema_version === 2 && (
          <figure className="book-cover">
            {coverFailed ? <p role="status">封面暂时无法显示。{book.cover_alt}</p> :
              <Image src={`/api/books/${encodeURIComponent(shareId)}/image`} alt={book.cover_alt} width={1024} height={1024} unoptimized onError={() => setCoverFailed(true)} />}
            <figcaption>AI 生成示意图，不作为事实证据。</figcaption>
          </figure>
        )}
        <aside className="demo-banner">
          <span aria-hidden="true">✳</span>
          <div>
            <strong>{book.schema_version === 1 ? "本地演示内容" : "AI 生成内容，请核对原文"}</strong>
            来源片段与输入匹配不代表解释或图片已通过事实核查。
            本地分享链接会在服务进程重启或四小时后失效。
          </div>
        </aside>

        <section className="progress-card" aria-label="探索进度">
          <div className="progress-heading">
            <span>{chapterComplete ? "★ 全部关卡已完成！" : "探索进度 · 完成关卡收集知识"}</span>
            <span>{chapter.scenes.filter((scene) => completedIds.includes(scene.id)).length} / {chapter.scenes.length} · {progress}%</span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-label="本章探索进度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="progress-value" style={{ width: `${progress}%` }} />
          </div>
        </section>

        <section className="mission-panel" aria-labelledby="mission-title">
          <div><p className="eyebrow">当前任务 / {adventure.phase === "complete" ? "COMPLETE" : "IN PROGRESS"}</p><h2 id="mission-title">{adventureCopy.mission}</h2><p>{adventureCopy.briefing}</p></div>
          <div className="mission-objective"><strong>{adventure.objective}</strong>{adventure.next && <button type="button" className="submit-answer" onClick={() => selectScene(chapter.scenes.indexOf(adventure.next!), true)}>前往当前目标 →</button>}</div>
          {adventure.gateDone && adventure.gate?.type === "quiz" && <p className="mission-reward" role="status">结论已解锁：{adventure.gate.correct_feedback}</p>}
        </section>

        <ExplorationMap scenes={mapScenes} completedIds={completedIds} activeIndex={activeIndex} position={position} onMove={setPosition} onSelect={selectScene} />

        <section className="clue-journal" aria-labelledby="journal-title">
          <h2 id="journal-title">线索手册 <span>{adventure.collected.length} / {adventure.clues.length}</span></h2>
          {adventure.clues.length === 0 ? <p>本章没有独立线索卡；可直接探索现有挑战。</p> : <div className="journal-list">{adventure.clues.map((scene) => {
            const clue = getClue(chapter, scene);
            if (!clue) return null;
            const found = completedIds.includes(scene.id);
            return <button type="button" key={scene.id} className={found ? "found" : ""} onClick={() => selectScene(chapter.scenes.indexOf(scene), true)}><span aria-hidden="true">{found ? "✓" : "◇"}</span><span><strong>{clue.name}</strong><small>{found ? clue.explanation : "尚未收集 · 进入对应地点查看来源"}</small></span></button>;
          })}</div>}
        </section>

        <nav className="quest-nav" aria-label="关卡导航">
          {chapter.scenes.map((scene, index) => (
            <button type="button" key={scene.id} aria-current={index === activeIndex ? "step" : undefined} className={completedIds.includes(scene.id) ? "complete" : ""} onClick={() => selectScene(index, true)}>
              <span aria-hidden="true">{completedIds.includes(scene.id) ? "✓" : getSceneAccess(scene, adventure).locked ? "🔒" : String(index + 1).padStart(2, "0")}</span> {sceneLabel(scene.type)}{scene.type === "knowledge_card" && concepts.get(scene.concept_id) ? ` · ${concepts.get(scene.concept_id)?.name}` : ""}
            </button>
          ))}
        </nav>

        <h2 className="reader-section-title">{chapter.title} <span>当前关卡：{activeIndex + 1} / {chapter.scenes.length}</span></h2>
        {chapter.scenes.map((scene, index) => (
          <div key={scene.id} hidden={scene.id !== activeScene.id}>
          {getSceneAccess(scene, adventure).locked ? <section className="reader-scene locked-scene" aria-labelledby={`${scene.id}-title`}><p className="scene-kicker">LOCKED / {String(index + 1).padStart(2, "0")}</p><h3 id={`${scene.id}-title`} tabIndex={-1}>{scene.type === "quiz" ? "终点谜题" : "事件重组机关"}</h3><p className="scene-explanation">{getSceneAccess(scene, adventure).reason}</p>{adventure.next && <button type="button" className="submit-answer" onClick={() => selectScene(chapter.scenes.indexOf(adventure.next!), true)}>前往下一条线索 →</button>}</section> :
          <SceneView
            scene={scene}
            index={index}
            concept={scene.type === "knowledge_card" ? concepts.get(scene.concept_id) : undefined}
            completed={completedIds.includes(scene.id)}
            quizState={quizStates[scene.id] ?? { selected: null, submitted: false }}
            onMarkComplete={() => markComplete(scene.id)}
            onQuizChange={(next) => {
              setQuizStates((current) => ({ ...current, [scene.id]: next }));
              if (scene.type === "quiz" && next.submitted && next.selected === scene.answer_index) markComplete(scene.id);
            }}
            gatePrompt={adventureCopy.gate}
          />
          }
          </div>
        ))}

        <div className="quest-actions">
          <button type="button" className="step-button" disabled={activeIndex === 0} onClick={() => selectScene(activeIndex - 1, true)}>← 上一个关卡</button>
          <button type="button" className="step-button" disabled={activeIndex === chapter.scenes.length - 1} onClick={() => selectScene(activeIndex + 1, true)}>下一个关卡 →</button>
        </div>

        {book.schema_version === 2 && <BookChat shareId={shareId} />}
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
  quizState,
  onMarkComplete,
  onQuizChange,
  gatePrompt,
}: {
  scene: Scene;
  index: number;
  concept: Chapter["concepts"][number] | undefined;
  completed: boolean;
  quizState: QuizState;
  onMarkComplete: () => void;
  onQuizChange: (next: QuizState) => void;
  gatePrompt: string;
}) {
  if (scene.type === "knowledge_card") {
    if (!concept) return null;
    return (
      <section className="reader-scene" aria-labelledby={`${scene.id}-title`}>
        <p className="scene-kicker">CLUE / 线索 · {String(index + 1).padStart(2, "0")}</p>
        <h3 id={`${scene.id}-title`} tabIndex={-1}>{concept.name}</h3>
        <p className="scene-explanation">{concept.explanation}</p>
        {concept.sources.map((source) => (
          <blockquote className="source-quote" key={`${source.paragraph_id}:${source.quote}`}>
            <span className="source-label">来源 · {source.location.label}</span>
            {source.quote}
          </blockquote>
        ))}
        <div className="scene-progress">
          <span>核对这条原文后，收集线索以解锁机关。</span>
          <button
            className="quiet-button"
            type="button"
            aria-pressed={completed}
            onClick={onMarkComplete}
          >
            {completed ? "已收集线索" : "收集这条线索"}
          </button>
        </div>
      </section>
    );
  }

  if (scene.type === "step_animation") {
    return <SequenceGame scene={scene} index={index} completed={completed} onComplete={onMarkComplete} />;
  }

  if (scene.type === "matching_game") {
    return <MatchingGame scene={scene} completed={completed} onComplete={onMarkComplete} />;
  }

  return (
    <section className="reader-scene" aria-labelledby={`${scene.id}-title`}>
      <p className="scene-kicker">FINAL GATE / 终点谜题 · {String(index + 1).padStart(2, "0")}</p>
      <h3 id={`${scene.id}-title`} tabIndex={-1}>{scene.question}</h3>
      <p className="scene-explanation">{gatePrompt}</p>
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
