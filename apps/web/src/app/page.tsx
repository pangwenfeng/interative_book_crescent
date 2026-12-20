"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { PixelAvatar, PixelLandscape } from "./pixel-art";

type InputMode = "text" | "pdf";

type ApiResponse =
  | { share_id: string }
  | { error?: { message?: string } };

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<InputMode>("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (mode === "text" && !text.trim()) {
      setError("请粘贴一段可用于体验的科普文本。");
      return;
    }
    if (mode === "pdf" && !file) {
      setError("请选择一个 PDF 文件。");
      return;
    }
    if (!consent) {
      setError("请先确认同意发送内容至阿里百炼并了解可能产生的费用。");
      return;
    }

    const body = new FormData();
    body.set("title", title);
    body.set("consent", "yes");
    if (mode === "text") {
      body.set("text", text);
    } else if (file) {
      body.set("file", file);
    }

    setLoading(true);
    try {
      const response = await fetch("/api/books", {
        method: "POST",
        body,
      });
      const result = (await response.json()) as ApiResponse;

      if (!response.ok || !("share_id" in result)) {
        setError(
          "error" in result && result.error?.message
            ? result.error.message
            : "暂时无法处理输入，请稍后重试。",
        );
        return;
      }

      router.push(`/read/${result.share_id}`);
    } catch {
      setError("无法连接本地服务，请确认开发服务器正在运行。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="site-shell">
      <header className="topbar">
        <Link className="wordmark" href="/" aria-label="Crescent 首页">
          <PixelAvatar className="wordmark-mark" />
          <span>
            CRESCENT <span className="wordmark-cn">像素知识冒险</span>
          </span>
        </Link>
        <span className="topbar-note"><i /> 本地体验版 · 由阿里百炼生成</span>
      </header>

      <section className="hero">
        <p className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          QUEST 01 · 从一段文字，开始冒险
        </p>
        <h1>
          让知识，变成你的
          <br />
          <span>下一场像素冒险。</span>
        </h1>
        <p className="hero-copy">
          粘贴科普文章或 PDF：在地图中收集本章线索、重组事件机关，再用证据解开终点谜题。每条线索都能回看来源。
        </p>
        <div className="hero-world"><PixelLandscape /><div className="hero-world-label"><span>✦</span> 新的世界，等你探索 <span>✦</span></div></div>
        <a className="hero-start" href="#input-heading">开始冒险 <span aria-hidden="true">→</span></a>
      </section>

      <section className="galaxy-home" aria-labelledby="galaxy-home-title">
        <div>
          <p className="eyebrow">独立项目 / 已制作的冒险</p>
          <h2 id="galaxy-home-title">那颗星星不在星图上</h2>
          <p>进入赫歇耳的观测室、工坊与夜空；用证据回应疑问，查明太阳系认识的疆界如何扩大。</p>
        </div>
        <Link href="/projects/galaxy" className="hero-start">进入 Galaxy <span aria-hidden="true">→</span></Link>
      </section>

      <section className="workflow" aria-label="制作流程">
        <div className="workflow-item active">
          <span className="workflow-number">01</span>
          <span>选择材料</span>
        </div>
        <span className="workflow-line" aria-hidden="true" />
        <div className="workflow-item">
          <span className="workflow-number">02</span>
          <span>生成世界</span>
        </div>
        <span className="workflow-line" aria-hidden="true" />
        <div className="workflow-item">
          <span className="workflow-number">03</span>
          <span>探索与分享</span>
        </div>
      </section>

      <section className="input-card" aria-labelledby="input-heading">
        <div className="card-heading">
          <div>
            <p className="eyebrow">YOUR SOURCE</p>
            <h2 id="input-heading">选择你的冒险材料</h2>
          </div>
          <span className="card-index">01 / 03</span>
        </div>

        <div className="mode-tabs" role="group" aria-label="选择输入方式">
          <button
            type="button"
            aria-pressed={mode === "text"}
            className={`mode-tab${mode === "text" ? " selected" : ""}`}
            onClick={() => setMode("text")}
          >
            <span aria-hidden="true">¶</span> 粘贴文字
          </button>
          <button
            type="button"
            aria-pressed={mode === "pdf"}
            className={`mode-tab${mode === "pdf" ? " selected" : ""}`}
            onClick={() => setMode("pdf")}
          >
            <span aria-hidden="true">↥</span> 上传 PDF
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="book-title">
            体验标题 <span>可选</span>
          </label>
          <input
            id="book-title"
            className="text-input"
            maxLength={120}
            placeholder="例如：一次关于宇宙的漫游"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />

          <fieldset className="scope-picker">
            <legend>生成范围</legend>
            <label className="scope-option selected-scope">
              <input type="radio" name="scope" value="short" defaultChecked />
              <span>
                <strong>短体验</strong>
                <small>从内容中整理一个主题 · 当前版本支持</small>
              </span>
            </label>
            <label className="scope-option unavailable-scope">
              <input type="radio" name="scope" value="full" disabled />
              <span>
                <strong>整本互动书</strong>
                <small>分章生成将在后续版本开放</small>
              </span>
            </label>
          </fieldset>

          {mode === "text" ? (
            <div className="source-field">
              <label className="field-label" htmlFor="source-text">
                科普内容{" "}
                <span>{Array.from(text).length.toLocaleString("zh-CN")} / 20,000 字</span>
              </label>
              <textarea
                id="source-text"
                className="source-textarea"
                maxLength={20_000}
                placeholder="粘贴你有权使用的科普文章或章节内容……"
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={8}
              />
            </div>
          ) : (
            <div className="source-field">
              <label className="field-label" htmlFor="source-pdf">
                PDF 文档 <span>最多 5 MB · 50 页</span>
              </label>
              <label
                className={`upload-box${file ? " has-file" : ""}`}
                htmlFor="source-pdf"
              >
                <span className="upload-icon" aria-hidden="true">
                  {file ? "✓" : "↑"}
                </span>
                <span className="upload-main">
                  {file ? file.name : "选择一个 PDF 文件"}
                </span>
                <span className="upload-sub">
                  扫描版或文字不足的 PDF 暂不支持
                </span>
                <input
                  id="source-pdf"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          )}

          <label className="consent-option">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>我有权使用该内容，并同意将提取文本及图片提示词发送至阿里百炼；长内容将分多次调用模型，可能增加耗时和费用。</span>
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? (
              <>
                <span className="button-spinner" aria-hidden="true" />
                正在整理内容…
              </>
            ) : (
              <>生成我的冒险 <span aria-hidden="true">→</span></>
            )}
          </button>
        </form>

        <div className="card-footnote">
          <span aria-hidden="true">✳</span>
          <p>
            生成结果可能有误，来源片段仅辅助核对。请勿上传敏感内容。
          </p>
        </div>
      </section>

      <section className="trust-row" aria-label="体验版说明">
        <div><span className="trust-icon">⌁</span><span>来源可回看</span></div>
        <div><span className="trust-icon">◌</span><span>不执行生成代码</span></div>
        <div><span className="trust-icon">⌂</span><span>仅本地临时保存</span></div>
      </section>

      <footer className="site-footer">
        <span>让好奇心，继续向前。</span>
        <span>CRESCENT · 早期原型</span>
      </footer>
    </main>
  );
}
