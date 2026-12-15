"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";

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

    const body = new FormData();
    body.set("title", title);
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
          <span className="wordmark-mark" aria-hidden="true">C</span>
          <span>
            CRESCENT <span className="wordmark-cn">互动科普书</span>
          </span>
        </Link>
        <span className="topbar-note">本地体验版 · 不会调用外部模型</span>
      </header>

      <section className="hero">
        <p className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          从一段文字，开始一次发现
        </p>
        <h1>
          让知识，变成
          <br />
          <span>可以亲自探索的故事。</span>
        </h1>
        <p className="hero-copy">
          粘贴科普文章，或导入可复制文字的 PDF。体验版会生成带来源的互动阅读样例。
        </p>
      </section>

      <section className="workflow" aria-label="制作流程">
        <div className="workflow-item active">
          <span className="workflow-number">01</span>
          <span>提供内容</span>
        </div>
        <span className="workflow-line" aria-hidden="true" />
        <div className="workflow-item">
          <span className="workflow-number">02</span>
          <span>生成短体验</span>
        </div>
        <span className="workflow-line" aria-hidden="true" />
        <div className="workflow-item">
          <span className="workflow-number">03</span>
          <span>阅读与分享</span>
        </div>
      </section>

      <section className="input-card" aria-labelledby="input-heading">
        <div className="card-heading">
          <div>
            <p className="eyebrow">YOUR SOURCE</p>
            <h2 id="input-heading">从哪里开始探索？</h2>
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

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? (
              <>
                <span className="button-spinner" aria-hidden="true" />
                正在整理内容…
              </>
            ) : (
              <>生成一个短体验 <span aria-hidden="true">↗</span></>
            )}
          </button>
        </form>

        <div className="card-footnote">
          <span aria-hidden="true">✳</span>
          <p>
            仅处理你有权使用的内容。当前为本地演示生成器，只展示可追溯片段，不会生成 AI 总结。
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
