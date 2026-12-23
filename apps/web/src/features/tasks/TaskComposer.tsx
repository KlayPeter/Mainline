import { X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import type {
  Task,
  TaskCompletionMode,
  TaskCreateInput,
  TaskForm,
  GoalMapResponse,
  TaskLane,
  TaskPenaltyKind,
  TaskTimeBlock,
  TaskUpdateInput,
} from "@mainline/contracts";

import { createTask, TaskApiError, updateTask } from "./api";
import {
  getCompletionModeLabel,
  getFormLabel,
  getLaneLabel,
  getPenaltyKindLabel,
  getTimeBlockLabel,
} from "./task-presentation";
import { TaskPlanSuggestion } from "../ai-proposals/TaskPlanSuggestion";
import { useDialogFocus } from "../daily/use-dialog-focus";
import { fetchGoalMap } from "../goals/api";
import { createTaskFromReview, ReviewApiError } from "../reviews/api";

interface TaskComposerProps {
  defaultLane?: TaskLane;
  initialTitle?: string;
  reviewDate?: string;
  task?: Task;
  scheduledDate: string;
  onClose(): void;
  onSaved(task: Task): void;
  onReviewAlreadyPlanned?(reviewDate: string): void;
}

interface ComposerForm {
  title: string;
  details: string;
  goalId: string;
  lane: TaskLane;
  form: TaskForm;
  scheduledDate: string;
  timeBlock: TaskTimeBlock;
  completionMode: TaskCompletionMode;
  experienceReward: number;
  rewardTitle: string;
  penaltyKind: TaskPenaltyKind;
  penaltyDetail: string;
  penaltyAmount: string;
}

const laneOptions: TaskLane[] = ["main", "side", "growth", "routine"];
const formOptions: TaskForm[] = ["one_off", "routine", "challenge", "event"];
const timeBlockOptions: TaskTimeBlock[] = ["anytime", "morning", "afternoon", "evening"];
const completionModeOptions: TaskCompletionMode[] = ["direct", "result_report"];
const penaltyKindOptions: TaskPenaltyKind[] = ["none", "money", "physical", "custom"];

function getInitialForm(
  task: Task | undefined,
  scheduledDate: string,
  defaultLane: TaskLane | undefined,
  initialTitle: string,
): ComposerForm {
  return {
    title: task?.title ?? initialTitle,
    details: task?.details ?? "",
    goalId: task?.goalId ?? "",
    lane: task?.lane ?? defaultLane ?? "side",
    form: task?.form ?? "one_off",
    scheduledDate: task?.scheduledDate ?? scheduledDate,
    timeBlock: task?.timeBlock ?? "anytime",
    completionMode: task?.completionMode ?? "direct",
    experienceReward: task?.experienceReward ?? 10,
    rewardTitle: task?.rewardTitle ?? "",
    penaltyKind: task?.penaltyKind ?? "none",
    penaltyDetail: task?.penaltyDetail ?? "",
    penaltyAmount: task?.penaltyAmount ? String(task.penaltyAmount) : "",
  };
}

export function TaskComposer({
  defaultLane, initialTitle = "", reviewDate, task, scheduledDate, onClose, onSaved, onReviewAlreadyPlanned,
}: TaskComposerProps) {
  const [form, setForm] = useState<ComposerForm>(() => getInitialForm(task, scheduledDate, defaultLane, initialTitle));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [goalMap, setGoalMap] = useState<GoalMapResponse | null>(null);
  const dialogRef = useDialogFocus<HTMLElement>();

  useEffect(() => {
    setForm(getInitialForm(task, scheduledDate, defaultLane, initialTitle));
    setError(null);
  }, [defaultLane, initialTitle, scheduledDate, task]);

  useEffect(() => {
    const controller = new AbortController();

    void fetchGoalMap(controller.signal)
      .then(setGoalMap)
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  function updateField<Key extends keyof ComposerForm>(key: Key, value: ComposerForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    setError(null);
    setIsSaving(true);

    const taskFields = {
      title: form.title,
      details: form.details,
      lane: form.lane,
      form: form.form,
      scheduledDate: form.scheduledDate,
      timeBlock: form.timeBlock,
    };
    const taskInput: TaskUpdateInput = { ...taskFields, goalId: form.goalId || null };
    const input: TaskCreateInput = {
      ...taskFields,
      completionMode: form.completionMode,
      experienceReward: form.experienceReward,
      rewardTitle: form.rewardTitle,
      penaltyKind: form.penaltyKind,
      penaltyDetail: form.penaltyDetail,
      ...(form.goalId ? { goalId: form.goalId } : {}),
      ...(form.penaltyKind === "money" && form.penaltyAmount
        ? { penaltyAmount: Number(form.penaltyAmount) }
        : {}),
    };

    try {
      let saved: Task;
      if (task) {
        saved = await updateTask(task.id, taskInput);
      } else if (reviewDate) {
        saved = await createTaskFromReview(reviewDate, input);
      } else {
        saved = await createTask(input);
      }
      onSaved(saved);
    } catch (caughtError) {
      if (reviewDate && caughtError instanceof ReviewApiError && caughtError.code === "REVIEW_NEXT_STEP_ALREADY_PLANNED") {
        onReviewAlreadyPlanned?.(reviewDate);
      }
      setError(
        caughtError instanceof TaskApiError || caughtError instanceof ReviewApiError
          ? caughtError.message : "任务没有保存成功，请稍后再试。",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="composer-backdrop" role="presentation">
      <section
        aria-labelledby="task-composer-heading"
        aria-modal="true"
        className="task-composer"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !isSaving) {
            event.stopPropagation();
            onClose();
          }
        }}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="composer-header">
          <div>
            <p className="section-kicker">{task ? "编辑任务" : "安排任务"}</p>
            <h2 id="task-composer-heading">{task ? "调整这一件事" : "把事情放到具体一天"}</h2>
          </div>
          <button aria-label="关闭任务面板" className="icon-button" onClick={onClose} type="button">
            <X size={20} />
          </button>
        </header>

        <form className="task-form" onSubmit={handleSubmit}>
          <label className="form-field">
            <span>任务标题</span>
            <input
              maxLength={120}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="例如：完成 Agent 课程第一节"
              required
              value={form.title}
            />
          </label>

          <label className="form-field">
            <span>具体内容</span>
            <textarea
              maxLength={1000}
              onChange={(event) => updateField("details", event.target.value)}
              placeholder="写下今天真正要推进的内容。"
              rows={3}
              value={form.details}
            />
          </label>

          <label className="form-field">
            <span>关联目标（可选）</span>
            <select onChange={(event) => updateField("goalId", event.target.value)} value={form.goalId}>
              <option value="">暂不关联具体目标</option>
              {goalMap?.chapters
                .filter((chapter) => chapter.status === "active" || chapter.goals.some((goal) => goal.id === task?.goalId))
                .map((chapter) => {
                  const availableGoals = chapter.goals.filter((goal) =>
                    (chapter.status === "active" && goal.status === "active" && !goal.archivedAt) || goal.id === task?.goalId,
                  );

                  return availableGoals.length ? (
                    <optgroup key={chapter.id} label={chapter.title}>
                      {availableGoals.map((goal) => (
                        <option key={goal.id} value={goal.id}>{goal.title}{goal.archivedAt ? "（已归档）" : ""}</option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
            </select>
          </label>

          {!task ? (
            <TaskPlanSuggestion
              details={form.details}
              onApply={(suggestion) => {
                setForm((current) => ({ ...current, ...suggestion }));
              }}
              scheduledDate={form.scheduledDate}
              title={form.title}
            />
          ) : null}

          {!task ? (
            <div className="form-grid">
              <label className="form-field">
                <span>完成方式</span>
                <select
                  onChange={(event) => updateField("completionMode", event.target.value as TaskCompletionMode)}
                  value={form.completionMode}
                >
                  {completionModeOptions.map((option) => (
                    <option key={option} value={option}>{getCompletionModeLabel(option)}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>完成经验</span>
                <input
                  max={100}
                  min={1}
                  onChange={(event) => updateField("experienceReward", Number(event.target.value))}
                  required
                  type="number"
                  value={form.experienceReward}
                />
              </label>
            </div>
          ) : null}

          <div className="form-grid">
            <label className="form-field">
              <span>安排日期</span>
              <input
                onChange={(event) => updateField("scheduledDate", event.target.value)}
                required
                type="date"
                value={form.scheduledDate}
              />
            </label>
            <label className="form-field">
              <span>时间段</span>
              <select
                onChange={(event) => updateField("timeBlock", event.target.value as TaskTimeBlock)}
                value={form.timeBlock}
              >
                {timeBlockOptions.map((option) => (
                  <option key={option} value={option}>
                    {getTimeBlockLabel(option)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!task ? (
            <details className="commitment-settings">
              <summary>给自己一点回报和约束（可选）</summary>
              <div className="commitment-settings__content">
                <label className="form-field">
                  <span>额外奖励</span>
                  <input
                    maxLength={120}
                    onChange={(event) => updateField("rewardTitle", event.target.value)}
                    placeholder="例如：批准玩游戏 2 小时"
                    value={form.rewardTitle}
                  />
                </label>
                <label className="form-field">
                  <span>未完成时</span>
                  <select
                    onChange={(event) => updateField("penaltyKind", event.target.value as TaskPenaltyKind)}
                    value={form.penaltyKind}
                  >
                    {penaltyKindOptions.map((option) => (
                      <option key={option} value={option}>{getPenaltyKindLabel(option)}</option>
                    ))}
                  </select>
                </label>
                {form.penaltyKind !== "none" ? (
                  <>
                    <label className="form-field">
                      <span>兑现方式</span>
                      <input
                        maxLength={300}
                        onChange={(event) => updateField("penaltyDetail", event.target.value)}
                        placeholder={form.penaltyKind === "money" ? "例如：转给爸妈或朋友" : "例如：完成 30 个俯卧撑"}
                        required
                        value={form.penaltyDetail}
                      />
                    </label>
                    {form.penaltyKind === "money" ? (
                      <label className="form-field">
                        <span>金额（元）</span>
                        <input
                          max={100000}
                          min={1}
                          onChange={(event) => updateField("penaltyAmount", event.target.value)}
                          required
                          type="number"
                          value={form.penaltyAmount}
                        />
                      </label>
                    ) : null}
                    <p className="commitment-settings__notice">若你主动结算为未完成，系统会记录一条 24 小时内待兑现的承诺。</p>
                  </>
                ) : null}
              </div>
            </details>
          ) : null}

          <div className="form-grid">
            <label className="form-field">
              <span>任务归属</span>
              <select onChange={(event) => updateField("lane", event.target.value as TaskLane)} value={form.lane}>
                {laneOptions.map((option) => (
                  <option key={option} value={option}>
                    {getLaneLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>任务形式</span>
              <select onChange={(event) => updateField("form", event.target.value as TaskForm)} value={form.form}>
                {formOptions.map((option) => (
                  <option key={option} value={option}>
                    {getFormLabel(option)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error ? <p className="form-error" role="alert">{error}</p> : null}

          <footer className="composer-actions">
            <button className="text-button" disabled={isSaving} onClick={onClose} type="button">
              取消
            </button>
            <button className="primary-button" disabled={isSaving} type="submit">
              {isSaving ? "正在保存" : task ? "保存调整" : "安排任务"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
