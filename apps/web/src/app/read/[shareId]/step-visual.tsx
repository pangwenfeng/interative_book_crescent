import type { Step } from "@/lib/book";
import { useId } from "react";

export function StepVisual({ step, index }: { step: Step; index: number }) {
  const marker = `arrow-${useId().replace(/:/gu, "")}`;
  const labels = step.visual_labels ?? ["观察", "变化"];
  const kind = step.visual_type ?? "reveal";
  const positions = labels.length === 1 ? [[150, 72]] : labels.length === 2 ? [[75, 72], [225, 72]] : [[55, 72], [150, 72], [245, 72]];
  return (
    <svg key={index} className={`step-visual visual-${kind}`} viewBox="0 0 300 145" role="img" aria-label={step.visual_description}>
      <defs>
        <marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
      </defs>
      {kind === "orbit" && <ellipse className="visual-path" cx="150" cy="72" rx="116" ry="49" />}
      {kind === "flow" && positions.slice(1).map((position, i) => (
        <path key={i} className="visual-path" d={`M${positions[i][0] + 32} 72 H${position[0] - 32}`} markerEnd={`url(#${marker})`} />
      ))}
      {kind === "compare" && <path className="visual-path" d="M150 15 V125" />}
      {kind === "reveal" && <path className="visual-path" d="M15 122 H285" />}
      {positions.map(([x, y], i) => (
        <g key={i} className="visual-node" style={{ animationDelay: `${i * 120}ms` }}>
          <circle cx={x} cy={y} r={kind === "orbit" && i === 0 ? 25 : 28} />
          <text x={x} y={y + 4} textAnchor="middle">{labels[i]}</text>
        </g>
      ))}
    </svg>
  );
}
