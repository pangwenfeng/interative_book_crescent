"use client";

import { FormEvent, useState } from "react";
import type { Scene } from "@/lib/book";

export function MatchingGame({ scene, completed, onComplete }: {
  scene: Extract<Scene, { type: "matching_game" }>;
  completed: boolean;
  onComplete: () => void;
}) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState("");
  const descriptions = scene.pairs.map((pair) => pair.description);
  const options = [...descriptions.slice(1), descriptions[0]];
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (scene.pairs.some((_, index) => !answers[index])) {
      setFeedback("请为每个概念选择一个解释。");
    } else if (scene.pairs.every((pair, index) => answers[index] === pair.description)) {
      setFeedback("支线完成！你把本章的概念和解释正确对应起来。");
      onComplete();
    } else {
      const correct = scene.pairs.filter((pair, index) => answers[index] === pair.description).length;
      setFeedback(`已对 ${correct} / ${scene.pairs.length} 组；请对照线索手册中的解释，再试一次。`);
    }
  }
  return (
    <section className="reader-scene" aria-labelledby={`${scene.id}-title`}>
      <p className="scene-kicker">SIDE QUEST / 支线：概念配对</p>
      <h3 id={`${scene.id}-title`} tabIndex={-1}>{scene.title}</h3>
      <p className="scene-explanation">把本章的概念与解释配对。支线不阻挡主线，但会计入探索总进度。</p>
      <form onSubmit={submit}>
        {scene.pairs.map((pair, index) => (
          <label className="match-row" key={pair.term}>
            <span>{pair.term}</span>
            <select value={answers[index] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [index]: event.target.value }))}>
              <option value="">选择解释</option>
              {options.map((description) => <option value={description} key={description}>{description}</option>)}
            </select>
          </label>
        ))}
        <button className="submit-answer" type="submit">检查配对</button>
        {feedback && <p className="quiz-feedback" role="status">{feedback}</p>}
        {completed && !feedback && <p className="scene-explanation">已完成</p>}
      </form>
    </section>
  );
}

export function BookChat({ shareId }: { shareId: string }) {
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<{ question: string; answer: string }[]>([]);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim() || !consent) { setError("请输入问题并同意发送至阿里百炼。"); return; }
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/books/${encodeURIComponent(shareId)}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, consent: true }),
      });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== "object" || !("answer" in result) || typeof result.answer !== "string") {
        const message = result && typeof result === "object" && "error" in result && result.error && typeof result.error === "object" && "message" in result.error && typeof result.error.message === "string" ? result.error.message : "问答暂不可用，请稍后重试。";
        setError(message);
      } else {
        const answer = result.answer;
        setMessages((current) => [...current, { question, answer }]);
        setQuestion("");
      }
    } catch { setError("无法连接本地服务，请稍后重试。"); }
    finally { setPending(false); }
  }
  return (
    <section className="reader-scene" aria-labelledby="book-chat-title">
      <p className="scene-kicker">ASK THE BOOK</p>
      <h3 id="book-chat-title">向书提问</h3>
      <p className="scene-explanation">仅依据本章公开内容和来源片段回答；每次提问独立处理，不保留上下文。问题和章节内容将发送至阿里百炼，可能产生费用。</p>
      <div aria-live="polite">
        {messages.map((message, index) => <div className="chat-message" key={index}><strong>你：{message.question}</strong><p>书：{message.answer}</p></div>)}
      </div>
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="book-question">你的问题</label>
        <textarea id="book-question" className="source-textarea chat-input" value={question} maxLength={500} onChange={(event) => setQuestion(event.target.value)} />
        <label className="consent-option"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>同意将问题和本章公开内容发送至阿里百炼。</span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="submit-answer" type="submit" disabled={pending}>{pending ? "正在回答…" : "提问"}</button>
      </form>
    </section>
  );
}
