import { Plus } from "@phosphor-icons/react";
import { useState } from "react";

import type { AvatarOutfit, Task, TaskLane } from "@mainline/contracts";

import { FeedbackBanner } from "../../components/FeedbackBanner";
import { GameIcon } from "../../components/GameIcon";
import { useTilt3D } from "../../components/use-tilt-3d";
import { InterruptionComposer } from "../ai-proposals/InterruptionComposer";
import { Avatar, type AvatarPose } from "../avatar/Avatar";
import { DailySection } from "../daily/DailySection";
import { DailyTemplateManager } from "../daily/DailyTemplateManager";
import { SleepPanel } from "../daily/SleepPanel";
import { NextStepFromReview } from "../reviews/NextStepFromReview";
import { ReviewPanel } from "../reviews/ReviewPanel";
import { DateSwitcher } from "./components/DateSwitcher";
import { TaskCard } from "./components/TaskCard";
import { useTodayScreen } from "./hooks/use-today-screen";
import { IncompleteComposer } from "./IncompleteComposer";
import { ResultComposer } from "./ResultComposer";
import { TaskCarryoverPanel } from "./TaskCarryoverPanel";
import { TaskComposer } from "./TaskComposer";
import { TaskInterruptionComposer } from "./TaskInterruptionComposer";
import "./today-design.css";

interface TodayScreenProps {
  avatarOutfit: AvatarOutfit;
  isComposerOpen: boolean;
  onAvatarPoseChange(pose: AvatarPose): void;
  onComposerOpenChange(isOpen: boolean): void;
}

export function TodayScreen({
  avatarOutfit,
  isComposerOpen,
  onAvatarPoseChange,
  onComposerOpenChange,
}: TodayScreenProps) {
  const today = useTodayScreen(onAvatarPoseChange);
  const heroTilt = useTilt3D(2.2);
  const [isSleepOpen, setIsSleepOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>();
  const [draft, setDraft] = useState<{ lane?: TaskLane; title?: string; reviewDate?: string }>({});
  const [plannedReviewDate, setPlannedReviewDate] = useState<string>();
  const [isInterruptionOpen, setIsInterruptionOpen] = useState(false);
  const [resultTask, setResultTask] = useState<Task | undefined>();
  const [incompleteTask, setIncompleteTask] = useState<Task | undefined>();
  const [carryoverKey, setCarryoverKey] = useState(0);
  const [interruptionTask, setInterruptionTask] = useState<Task | undefined>();

  function closeComposer() {
    setEditingTask(undefined);
    setDraft({});
    onComposerOpenChange(false);
  }

  function openComposer(lane: TaskLane, title?: string, reviewDate?: string) {
    setEditingTask(undefined);
    setDraft({ lane, title, reviewDate });
    onComposerOpenChange(true);
  }

  const activeDayState = today.isActiveDay ? today.dayState : null;

  const sharedCardHandlers = {
    actionTaskId: today.actionTaskId,
    onClaimReward: today.handleClaimReward,
    onConfirmResult: today.handleConfirmResult,
    onDelete: today.handleDelete,
    onEdit: setEditingTask,
    onFulfillPenalty: today.handleFulfillPenalty,
    onInterrupt: setInterruptionTask,
    onMarkIncomplete: setIncompleteTask,
    onPause: today.handlePause,
    onResume: today.handleResume,
    onStart: today.handleStart,
    onSubmitResult: setResultTask,
  };

  return (
    <section aria-labelledby="today-heading" className="today-view">
      <div className="tilt-stage-3d">
        <div
          className="today-opening tilt-plane-3d"
          onMouseLeave={heroTilt.onMouseLeave}
          onMouseMove={heroTilt.onMouseMove}
          style={heroTilt.style}
        >
        <div className="today-log">
          <DateSwitcher onChange={today.setSelectedDate} selectedDate={today.selectedDate} />
          <div className="today-log__copy">
            <h1 aria-label={today.isArchiveDate ? undefined : "今天，只留一条主线。"} id="today-heading">
              {today.isArchiveDate ? "行动记录" : <><span>今天，只留</span><span>一条主线。</span></>}
            </h1>
            {today.dailyTotal > 0 ? (
              <div className="today-log__summary">
                <p><span>日常进度</span><strong>{today.dailyCompleted} / {today.dailyTotal}</strong></p>
                <div aria-hidden="true" className="today-log__meter">
                  <span style={{ width: `${today.dailyPercent}%` }} />
                </div>
                {activeDayState && !activeDayState.closed && today.requiredPending > 0 ? (
                  <small>还有 {today.requiredPending} 项必做</small>
                ) : null}
              </div>
            ) : null}
            {today.isArchiveDate && today.dayState ? (
              <button className="today-log__return" onClick={() => today.setSelectedDate(today.dayState!.date)} type="button">
                返回今天
              </button>
            ) : null}
          </div>
          <div className="today-log__stage">
            {today.isActiveDay ? (
              <Avatar outfit={avatarOutfit} pose={today.avatarPose} />
            ) : today.isArchiveDate ? (
              <GameIcon name="calendar" size={44} tone="cyan" />
            ) : null}
          </div>
        </div>

        <section aria-labelledby="main-task-heading" className="today-mission">
          <h2 className="today-mission__heading" id="main-task-heading">
            <GameIcon name="target-prize" size={20} tone="gold" />
            {today.isArchiveDate ? "当日主线" : "今日主线"}
          </h2>
          {today.loadingState === "loading" ? (
            <p className="task-state" role="status">正在读取今天的安排…</p>
          ) : today.loadingState === "error" ? (
            <button className="text-button" onClick={() => void today.loadTasks(today.selectedDate)} type="button">
              重新读取
            </button>
          ) : today.mainTask ? (
            <>
              <TaskCard
                {...sharedCardHandlers}
                onComplete={today.handleCompleteMain}
                task={today.mainTask}
              />
              <button className="reality-link" onClick={() => setIsInterruptionOpen(true)} type="button">
                现实有变？调整一下
              </button>
            </>
          ) : (
            <div className="empty-main-task">
              <h3>还没有主线</h3>
              <p>选一件值得优先推进的事。</p>
              <button className="primary-button" onClick={() => openComposer("main")} type="button">
                <Plus aria-hidden="true" size={16} weight="bold" />
                安排一条主线
              </button>
            </div>
          )}
        </section>
        </div>
      </div>

      <FeedbackBanner message={today.message} />

      {today.loadingState === "ready" ? (
        <>
          {activeDayState && !activeDayState.closed ? (
            <div className="today-review-strip">
              <NextStepFromReview
                date={today.selectedDate}
                onPlan={(title, reviewDate) => openComposer(today.openMainTask ? "side" : "main", title, reviewDate)}
                plannedReviewDate={plannedReviewDate}
              />
            </div>
          ) : null}

          <div className="today-board">
            <div className="today-board__routine">
              <DailySection
                dayState={today.dayState}
                isActiveDay={today.isActiveDay}
                isBusy={today.actionTaskId !== null}
                onComplete={(task) => void today.handleCompleteDaily(task)}
                onOpenSleep={() => setIsSleepOpen(true)}
                onOpenTemplates={() => setIsTemplatesOpen(true)}
                onUndo={() => void today.handleUndoDay()}
                tasks={today.dailyTasks}
              />
              {activeDayState && activeDayState.closed ? <ReviewPanel date={activeDayState.date} /> : null}
            </div>

            <div className="today-board__side-stack">
              {activeDayState && !activeDayState.closed ? (
                <TaskCarryoverPanel
                  date={today.selectedDate}
                  hasTodayMain={Boolean(today.openMainTask)}
                  key={`${today.selectedDate}-${carryoverKey}`}
                  onMarkIncomplete={setIncompleteTask}
                  onMoved={today.refreshWithMessage}
                />
              ) : null}

              <section aria-labelledby="other-tasks-heading" className="task-section today-board__other">
                <div className="section-heading">
                  <h2 id="other-tasks-heading">
                    <GameIcon name="crossed-swords" size={18} tone="gold" />
                    其他安排
                  </h2>
                  <span className="board-count-pill">{today.otherTasks.length} 件</span>
                </div>
                {today.otherTasks.length ? (
                  <div className="task-list">
                    {today.otherTasks.map((task) => (
                      <TaskCard
                        {...sharedCardHandlers}
                        key={task.id}
                        onComplete={today.handleCompleteOther}
                        task={task}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="task-state">没有其他安排。</p>
                )}
              </section>
            </div>
          </div>
        </>
      ) : null}

      {isComposerOpen || editingTask ? (
        <TaskComposer
          defaultLane={draft.lane}
          initialTitle={draft.title}
          onClose={closeComposer}
          onReviewAlreadyPlanned={setPlannedReviewDate}
          onSaved={(task) => {
            if (!editingTask && draft.reviewDate) {
              setPlannedReviewDate(draft.reviewDate);
            }
            closeComposer();
            void today.refreshWithMessage(`已安排：${task.title}`);
          }}
          reviewDate={editingTask ? undefined : draft.reviewDate}
          scheduledDate={today.selectedDate}
          task={editingTask}
        />
      ) : null}

      {isInterruptionOpen ? (
        <InterruptionComposer
          onClose={() => setIsInterruptionOpen(false)}
          onResolved={(nextMessage, options) => {
            if (options?.taskUpdated) {
              void today.refreshWithMessage(nextMessage);
            } else {
              today.setMessage(nextMessage);
            }
          }}
          task={today.mainTask}
        />
      ) : null}

      {resultTask ? (
        <ResultComposer
          onClose={() => setResultTask(undefined)}
          onSaved={(task) => {
            setResultTask(undefined);
            void today.refreshWithMessage(`已提交成果：${task.title}。确认后才会算完成。`);
          }}
          task={resultTask}
        />
      ) : null}

      {incompleteTask ? (
        <IncompleteComposer
          onClose={() => setIncompleteTask(undefined)}
          onSaved={(task) => {
            setIncompleteTask(undefined);
            setCarryoverKey((version) => version + 1);
            void today.refreshWithMessage(
              task.penaltyStatus === "pending"
                ? "已结算未完成，请在 24 小时内兑现承诺。"
                : "已结算为未完成。奖励和经验不会获得。",
            );
          }}
          task={incompleteTask}
        />
      ) : null}

      {interruptionTask ? (
        <TaskInterruptionComposer
          onClose={() => setInterruptionTask(undefined)}
          onSaved={(task) => {
            setInterruptionTask(undefined);
            void today.refreshWithMessage(`已记录中断：${task.title}。可以稍后再继续。`);
          }}
          task={interruptionTask}
        />
      ) : null}

      {isSleepOpen && today.dayState && !today.dayState.closed && today.dayState.date === today.selectedDate ? (
        <SleepPanel
          activityTasks={today.dayTasks}
          onChanged={today.refreshDay}
          onClose={() => setIsSleepOpen(false)}
          onMessage={today.setMessage}
          state={today.dayState}
          tasks={today.dailyTasks}
        />
      ) : null}

      {isTemplatesOpen ? (
        <DailyTemplateManager onChanged={today.refreshDay} onClose={() => setIsTemplatesOpen(false)} />
      ) : null}
    </section>
  );
}
