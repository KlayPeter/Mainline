import { Check, Sparkle, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type { AiInterruptionApplyInput, AiInterruptionProposal, Task } from "@mainline/contracts";

import { ModalDialog } from "../../components/ModalDialog";
import { shiftDate } from "../tasks/components/DateSwitcher";
import {
  acceptAiProposal,
  AiProposalApiError,
  applyInterruptionProposal,
  dismissAiProposal,
  fetchPendingAiProposals,
  requestInterruptionAdvice,
} from "./api";

const actionLabels = {
  keep: "先保留原安排",
  reduce: "缩小今天的范围",
  reschedule: "改到另一天处理",
  pause: "先暂停，留待决定",
} as const;

interface InterruptionComposerProps {
  task?: Task;
  onClose(): void;
  onResolved(message: string, options?: { taskUpdated?: boolean }): void;
}

export function InterruptionComposer({ task, onClose, onResolved }: InterruptionComposerProps) {
  const [message, setMessage] = useState("");
  const [proposal, setProposal] = useState<AiInterruptionProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [targetDate, setTargetDate] = useState(() => (task ? shiftDate(task.scheduledDate, 1) : ""));
  const [reducedDetails, setReducedDetails] = useState("");

  useEffect(() => {
    let isCurrent = true;

    void fetchPendingAiProposals()
      .then((proposals) => {
        const matchingProposal = proposals.find(
          (item): item is AiInterruptionProposal =>
            item.kind === "interruption" && (!task || item.request.taskId === task.id),
        );

        if (isCurrent && matchingProposal) {
          setProposal(matchingProposal);
          setReducedDetails(matchingProposal.content.suggestedAdjustment);
        }
      })
      .catch(() => undefined);

    return () => {
      isCurrent = false;
    };
  }, [task]);

  const canApplyToTask = Boolean(
    task
    && proposal
    && proposal.request.taskId === task.id
    && ["planned", "in_progress", "paused", "interrupted"].includes(task.status),
  );

  async function handleRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsRequesting(true);

    try {
      const next = await requestInterruptionAdvice({ message, ...(task ? { taskId: task.id } : {}) });
      setProposal(next);
      setReducedDetails(next.content.suggestedAdjustment);
      if (task) {
        setTargetDate(shiftDate(task.scheduledDate, 1));
      }
    } catch (caughtError) {
      setError(caughtError instanceof AiProposalApiError ? caughtError.message : "AI 建议暂时无法生成，请稍后再试。");
    } finally {
      setIsRequesting(false);
    }
  }

  async function resolveProposal(action: "accept" | "dismiss") {
    if (!proposal) {
      return;
    }

    setError(null);
    setIsResolving(true);

    try {
      if (action === "accept") {
        await acceptAiProposal(proposal.id);
        onResolved("已记下这条调整思路。任务尚未改动，请由你决定下一步。");
      } else {
        await dismissAiProposal(proposal.id);
        onResolved("已忽略这条调整建议，原任务未改动。");
      }
      onClose();
    } catch (caughtError) {
      setError(caughtError instanceof AiProposalApiError ? caughtError.message : "建议暂时无法处理，请稍后再试。");
    } finally {
      setIsResolving(false);
    }
  }

  async function applyAction(input: AiInterruptionApplyInput, successMessage: string) {
    if (!proposal) {
      return;
    }

    setError(null);
    setIsResolving(true);

    try {
      await applyInterruptionProposal(proposal.id, input);
      onResolved(successMessage, { taskUpdated: input.action !== "keep" });
      onClose();
    } catch (caughtError) {
      setError(caughtError instanceof AiProposalApiError ? caughtError.message : "建议暂时无法落地到任务，请稍后再试。");
    } finally {
      setIsResolving(false);
    }
  }

  const suggested = proposal?.content.suggestedAction;

  return (
    <ModalDialog
      ariaLabelledBy="interruption-heading"
      busy={isRequesting || isResolving}
      dialogClassName="task-composer interruption-composer"
      onClose={onClose}
    >
      <header className="composer-header">
        <div>
          <p className="section-kicker">现实有变</p>
          <h2 id="interruption-heading">先把真实情况说清楚</h2>
        </div>
        <button aria-label="关闭现实调整面板" className="icon-button" onClick={onClose} type="button">
          <X size={20} />
        </button>
      </header>

      {!proposal ? (
        <form className="task-form" onSubmit={handleRequest}>
          {task ? <p className="interruption-composer__task">正在参考：{task.title}</p> : null}
          <label className="form-field">
            <span>发生了什么</span>
            <textarea
              autoFocus
              maxLength={1000}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="例如：临时加班，健身和学习的时间都被挤掉了。"
              required
              rows={5}
              value={message}
            />
          </label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <footer className="composer-actions">
            <button className="text-button" disabled={isRequesting} onClick={onClose} type="button">取消</button>
            <button className="primary-button" disabled={isRequesting} type="submit">
              {isRequesting ? "正在整理" : "给我调整思路"}
            </button>
          </footer>
        </form>
      ) : (
        <div className="interruption-result">
          <p className="interruption-result__summary">{proposal.content.summary}</p>
          <p className="interruption-result__label">建议：{actionLabels[proposal.content.suggestedAction]}</p>
          <p>{proposal.content.suggestedAdjustment}</p>
          <p className="interruption-result__notice">这只是建议。确认后也不会自动改动任何任务。</p>

          {canApplyToTask && task ? (
            <div className="interruption-apply">
              <p className="interruption-apply__heading">
                <Sparkle aria-hidden="true" size={15} weight="fill" />
                或由你显式确认，直接应用到「{task.title}」
              </p>

              {suggested === "reschedule" ? (
                <div className="interruption-apply__controls">
                  <label className="form-field">
                    <span>改期至</span>
                    <input
                      onChange={(event) => setTargetDate(event.target.value)}
                      type="date"
                      value={targetDate}
                    />
                  </label>
                  <button
                    className="small-action small-action--signal"
                    disabled={isResolving || !targetDate}
                    onClick={() => void applyAction(
                      { action: "reschedule", scheduledDate: targetDate },
                      `已采纳建议并改期到 ${targetDate}：${task.title}。`,
                    )}
                    type="button"
                  >
                    <Check aria-hidden="true" size={16} weight="bold" /> 采纳并改期
                  </button>
                </div>
              ) : null}

              {suggested === "reduce" ? (
                <div className="interruption-apply__controls">
                  <label className="form-field">
                    <span>调整后的任务内容</span>
                    <textarea
                      maxLength={1000}
                      onChange={(event) => setReducedDetails(event.target.value)}
                      rows={3}
                      value={reducedDetails}
                    />
                  </label>
                  <button
                    className="small-action small-action--signal"
                    disabled={isResolving || !reducedDetails.trim()}
                    onClick={() => void applyAction(
                      { action: "reduce", details: reducedDetails },
                      `已采纳建议并缩小任务范围：${task.title}。`,
                    )}
                    type="button"
                  >
                    <Check aria-hidden="true" size={16} weight="bold" /> 采纳并缩小范围
                  </button>
                </div>
              ) : null}

              {suggested === "pause" ? (
                <div className="interruption-apply__controls">
                  <button
                    className="small-action small-action--signal"
                    disabled={isResolving}
                    onClick={() => void applyAction(
                      { action: "pause" },
                      `已采纳建议并暂停记录中断：${task.title}。`,
                    )}
                    type="button"
                  >
                    <Check aria-hidden="true" size={16} weight="bold" /> 采纳并暂停任务
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <footer className="composer-actions">
            <button className="text-button" disabled={isResolving} onClick={() => void resolveProposal("dismiss")} type="button">
              忽略建议
            </button>
            <button className="primary-button" disabled={isResolving} onClick={() => void resolveProposal("accept")} type="button">
              {isResolving ? "正在确认" : "记下这条思路"}
            </button>
          </footer>
        </div>
      )}
    </ModalDialog>
  );
}
