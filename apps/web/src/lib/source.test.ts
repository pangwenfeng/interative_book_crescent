import { describe, expect, it } from "vitest";
import { findSourceQuote, joinPdfText } from "./source";

describe("source quotation matching", () => {
  it("joins adjacent Chinese PDF items without inserting artificial spaces", () => {
    expect(joinPdfText(["太阳", "围绕", "中心", "运行。"])).toBe("太阳围绕中心运行。");
    expect(joinPdfText(["Earth", "orbits", "the", "Sun."])).toBe("Earth orbits the Sun.");
  });

  it("returns the exact original source span when model whitespace differs", () => {
    const source = "第一句。水 蒸 发 形 成 水 汽。第二句。";
    expect(findSourceQuote(source, "水蒸发形成水汽。")).toBe("水 蒸 发 形 成 水 汽。");
    expect(findSourceQuote("水蒸发形成水汽。", "水 蒸 发 形 成 水 汽。")).toBe("水蒸发形成水汽。");
    expect(findSourceQuote("😀 水  汽。", "水 汽。")).toBe("水  汽。");
  });

  it("does not substitute punctuation, words or missing content", () => {
    expect(findSourceQuote("水蒸发形成水汽。", "水蒸发形成水汽！")).toBeUndefined();
    expect(findSourceQuote("水蒸发形成水汽。", "水变成水汽。")).toBeUndefined();
    expect(findSourceQuote("水蒸发形成水汽。", "水蒸发 形成水滴。")).toBeUndefined();
  });
});
