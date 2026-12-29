import { Check, Pause, PencilSimple, Play, Trash, Warning } from "@phosphor-icons/react";

import type { Task } from "@mainline/contracts";

import { GameIcon } from "../../../components/GameIcon";
import { formatTaskDateTime, getStatusLabel, getTaskMetadata } from "../task-presentation";
import { FocusDuration } from "./FocusDuration";

export interface TaskCardHandlers {
  onClaimReward(task: Task): void;
  onComplete(task: Task): void;
  onConfirmResult(task: Task): void;
  onDelete(task: Task): void;
  onEdit(task: Task): void;
  onFulfillPenalty(task: Task): void;
  onInterrupt(task: Task): void;
  onMarkIncomplete(task: Task): void;
  onPause(task: Task): void;
  onResume(task: Task): void;
  onStart(task: Task): void;
  onSubmitResult(task: Task): void;
}

interface TaskCardProps extends TaskCardHandlers {
  actionTaskId: string | null;
  task: Task;
}

export function TaskCard({
  actionTaskId,
  onClaimReward,
  onComplete,
  onConfirmResult,
  onDelete,
  onEdit,
  onFulfillPenalty,
  onInterrupt,
  onMarkIncomplete,
  onPause,
  onResume,
  onStart,
  onSubmitResult,
  task,
}: TaskCardProps) {
  const isActing = actionTaskId === task.id;
  const isCompleted = task.status === "completed";
  const canSettleExecution = ["planned", "in_progress", "paused", "interrupted"].includes(task.status);
  const canCompleteDirectly = canSettleExecution && task.completionMode === "direct";
  const canSubmitResult = canSettleExecution && task.completionMode === "result_report";
  const canResolveResult = task.status === "pending_resolution";
  const canStartFocus = ["planned", "paused", "interrupted"].includes(task.status);
  const preferFocus = task.lane === "main" && canStartFocus;
  const focusActionClass = preferFocus ? "small-action small-action--signal" : "small-action";
  const outcomeActionClass = preferFocus ? "small-action" : "small-action small-action--signal";

  return (
    <article className={`task-card task-card--${task.lane} ${isCompleted ? "task-card--completed" : ""}`}>
      <div className="task-card__content">
        <div className="task-card__meta">
          <span>{getTaskMetadata(task)}</span>
          <span>{getStatusLabel(task.status)}</span>
        </div>
        <h3 data-long={task.title.length > 9 || undefined}>{task.title}</h3>
        {task.details ? <p>{task.details}</p> : null}
        {task.status === "pending_resolution" && task.resultSummary ? (
          <p className="task-card__result">已提交：{task.resultSummary}</p>
        ) : null}
      </div>

      {isCompleted ? (
        <div className="task-card__completed task-card__completed--stacked">
          <span><Check size={18} /> 已完成 · +{task.experienceGranted} 经验</span>
          {task.rewardStatus === "available" ? (
            <button className="small-action small-action--signal" disabled={isActing} onClick={() => onClaimReward(task)} type="button">
              <GameIcon name="present" size={16} /> 领取：{task.rewardTitle}
            </button>
          ) : null}
          {task.rewardStatus === "claimed" ? <span className="task-card__minor">已领取：{task.rewardTitle}</span> : null}
        </div>
      ) : task.status === "incomplete" ? (
        <div className="task-card__completed task-card__completed--stacked">
          <span>已按未完成结算</span>
          {task.penaltyStatus === "pending" ? (
            <>
              <span className="task-card__minor">
                待兑现：{task.penaltyDetail}{task.penaltyAmount ? `（${task.penaltyAmount} 元）` : ""}
              </span>
              {task.penaltyDueAt ? <span className="task-card__minor">截止：{formatTaskDateTime(task.penaltyDueAt)}</span> : null}
              <button className="small-action" disabled={isActing} onClick={() => onFulfillPenalty(task)} type="button">
                已兑现惩罚
              </button>
            </>
          ) : null}
          {task.penaltyStatus === "fulfilled" ? <span className="task-card__minor">承诺已兑现</span> : null}
        </div>
      ) : canResolveResult ? (
        <div className="task-card__actions">
          <span className="task-card__minor">已提交成果，等你确认。</span>
          <button className="small-action small-action--signal" disabled={isActing} onClick={() => onConfirmResult(task)} type="button">
            <Check size={18} weight="bold" /> 算完成
          </button>
          <button className="small-action" disabled={isActing} onClick={() => onMarkIncomplete(task)} type="button">
            未完成结算
          </button>
        </div>
      ) : (
        <div className="task-card__actions">
          {task.status !== "planned" ? <FocusDuration task={task} /> : null}
          {task.status === "planned" ? (
            <button className={focusActionClass} disabled={isActing} onClick={() => onStart(task)} type="button">
              <Play size={16} weight="fill" /> 开始专注
            </button>
          ) : null}
          {task.status === "in_progress" ? (
            <>
              <button className="small-action" disabled={isActing} onClick={() => onPause(task)} type="button">
                <Pause size={16} weight="fill" /> 暂停
              </button>
              <button className="small-action" disabled={isActing} onClick={() => onInterrupt(task)} type="button">
                <Warning size={16} /> 记录中断
              </button>
            </>
          ) : null}
          {task.status === "paused" || task.status === "interrupted" ? (
            <button className={focusActionClass} disabled={isActing} onClick={() => onResume(task)} type="button">
              <Play size={16} weight="fill" /> 继续专注
            </button>
          ) : null}
          {canCompleteDirectly ? (
            <button className={outcomeActionClass} disabled={isActing} onClick={() => onComplete(task)} type="button">
              <Check size={18} weight="bold" /> 完成
            </button>
          ) : null}
          {canSubmitResult ? (
            <button className={outcomeActionClass} disabled={isActing} onClick={() => onSubmitResult(task)} type="button">
              提交成果
            </button>
          ) : null}
          {canSettleExecution && (
            <details className="task-card__tools" key={task.id}>
              <summary>更多操作</summary>
              <div>
                {task.status === "planned" && (
                  <>
                    <button aria-label={`编辑：${task.title}`} className="small-action" disabled={isActing} onClick={() => onEdit(task)} type="button">
                      <PencilSimple size={16} /> 编辑
                    </button>
                    <button aria-label={`删除：${task.title}`} className="small-action" disabled={isActing} onClick={() => onDelete(task)} type="button">
                      <Trash size={16} /> 删除
                    </button>
                  </>
                )}
                <button className="small-action" disabled={isActing} onClick={() => onMarkIncomplete(task)} type="button">
                  未完成结算
                </button>
              </div>
            </details>
          )}
        </div>
      )}
    </article>
  );
}
