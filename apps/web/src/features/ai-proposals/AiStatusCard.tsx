import { Sparkle } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { AiStatus } from "@mainline/contracts";

import { fetchAiStatus } from "./api";
import "./ai-status.css";

export function AiStatusCard() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetchAiStatus(controller.signal)
      .then(setStatus)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setFailed(true);
      });

    return () => controller.abort();
  }, []);

  return (
    <section aria-labelledby="ai-status-heading" className="task-section ai-status-card">
      <header className="ai-status-card__header">
        <Sparkle aria-hidden="true" size={20} weight="duotone" />
        <div>
          <h2 id="ai-status-heading">AI 助手连接</h2>
          <p>仅由本地服务读取 <code>.env</code> 中的 DeepSeek 密钥，绝不暴露给浏览器。</p>
        </div>
      </header>
      {status ? (
        <div className="ai-status-card__body">
          <span className={`ai-status-pill ${status.configured ? "ai-status-pill--ready" : "ai-status-pill--missing"}`}>
            {status.configured ? "已配置 DeepSeek" : "尚未配置密钥"}
          </span>
          <dl className="ai-status-card__meta">
            <div><dt>模型</dt><dd>{status.model}</dd></div>
            <div><dt>服务地址</dt><dd>{status.baseUrlHost}</dd></div>
          </dl>
          {!status.configured ? (
            <p className="task-state">
              请在项目根目录创建 <code>.env</code> 并填写 <code>DEEPSEEK_API_KEY</code> 后重启本地服务。
            </p>
          ) : null}
        </div>
      ) : failed ? (
        <p className="task-state">暂时无法读取 AI 配置状态。</p>
      ) : (
        <p className="task-state">正在检查 AI 配置…</p>
      )}
    </section>
  );
}
