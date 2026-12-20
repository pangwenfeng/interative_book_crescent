"use client";

import { useState } from "react";
import type { Scene } from "@/lib/book";
import { getStepOrder } from "@/lib/adventure";
import { StepVisual } from "./step-visual";

export function SequenceGame({ scene, index, completed, onComplete }: {
  scene: Extract<Scene, { type: "step_animation" }>;
  index: number;
  completed: boolean;
  onComplete: () => void;
}) {
  const [order, setOrder] = useState<number[]>([]);
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(false);
  const [shown, setShown] = useState(0);
  const [solved, setSolved] = useState(false);
  const options = getStepOrder(scene.steps.length);
  const finished = completed || solved;

  function choose(choice: number) {
    if (finished || order.includes(choice)) return;
    if (choice !== order.length) {
      setFeedback("这一步还不能发生。对照已收集的线索，想想前面缺少什么，再试一次。");
      return;
    }
    const next = [...order, choice];
    setOrder(next);
    setShown(choice);
    setFeedback("顺序正确，机关继续运转。");
    if (next.length === scene.steps.length) {
      setSolved(true);
      setFeedback("机关打开了！你已重组本章的事件顺序。");
      onComplete();
    }
  }

  return (
    <section className="reader-scene sequence-scene" aria-labelledby={`${scene.id}-title`}>
      <p className="scene-kicker">PUZZLE · {String(index + 1).padStart(2, "0")}</p>
      <h3 id={`${scene.id}-title`} tabIndex={-1}>{scene.title}</h3>
      <p className="scene-explanation">机关被打乱了：按本章材料的因果或时间顺序，依次选择下方事件。选错不会扣除线索。</p>
      <div className="sequence-slots" aria-label="事件重组槽位">
        {scene.steps.map((step, slot) => <div key={slot} className={order.includes(slot) || finished ? "filled" : ""}><span>{slot + 1}</span>{order.includes(slot) || finished ? step.text : "待还原"}</div>)}
      </div>
      <div className="sequence-options" aria-label="可选择的事件">
        {options.map((choice) => <button key={choice} type="button" disabled={finished || order.includes(choice)} aria-pressed={order.includes(choice) || finished} onClick={() => choose(choice)}><span aria-hidden="true">{order.includes(choice) || finished ? "✓" : "◇"}</span>{scene.steps[choice].text}</button>)}
      </div>
      <div className="scene-progress"><span>{finished ? "机关已解锁" : `已还原 ${order.length} / ${scene.steps.length}`}</span><button type="button" className="quiet-button" aria-expanded={hint} onClick={() => setHint((value) => !value)}>{hint ? "收起提示" : "查看线索提示"}</button></div>
      {hint && <p className="quiz-feedback">下一步线索：{scene.steps[Math.min(order.length, scene.steps.length - 1)].text}</p>}
      {feedback && <p className="quiz-feedback" role="status">{feedback}</p>}
      <details className="sequence-replay"><summary>查看事件图示 / 回顾步骤</summary><StepVisual step={scene.steps[shown]} index={shown} /><p className="scene-explanation">{scene.steps[shown].visual_description}</p><div className="step-controls"><button type="button" className="step-button" disabled={shown <= 0} onClick={() => setShown((value) => value - 1)}>上一步</button><span className="step-counter" aria-live="polite">{shown + 1} / {scene.steps.length}</span><button type="button" className="step-button" disabled={shown >= scene.steps.length - 1} onClick={() => setShown((value) => value + 1)}>下一步</button></div></details>
    </section>
  );
}
