import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StepVisual } from "./step-visual";

describe("step visualization", () => {
  it("renders topic labels as escaped text in a fixed template", () => {
    const html = renderToStaticMarkup(<StepVisual index={0} step={{
      text: "观察", visual_description: "观察天体", visual_type: "orbit", visual_labels: ["太阳", "<script>"],
    }} />);
    expect(html).toContain("<svg");
    expect(html).toContain("ellipse");
    expect(html).toContain("太阳");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("renders a directional path for a flow and an accessible description", () => {
    const html = renderToStaticMarkup(<StepVisual index={1} step={{
      text: "变化", visual_description: "先后变化", visual_type: "flow", visual_labels: ["起点", "终点"],
    }} />);
    expect(html).toContain("marker-end");
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="先后变化"');
  });
});
