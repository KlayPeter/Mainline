import { useCallback, useEffect, useState, type KeyboardEvent } from "react";

import type { ProgressPenalty, ProgressSnapshot, TaskEvidence } from "@mainline/contracts";

import { GameIcon, type GameIconName } from "../../components/GameIcon";
import { playGameSfx } from "../../components/game-sfx";
import { emitStatsChanged } from "../shell/hud-events";
import { claimTaskReward, fetchProgress, fetchTaskEvidence, fulfillTaskPenalty, TaskApiError } from "./api";
import { PenaltyEvidenceComposer } from "./PenaltyEvidenceComposer";
import { formatTaskDateTime } from "./task-presentation";
import { StatsPanel } from "../stats/StatsPanel";
import { ReminderPanel } from "../reminders/ReminderPanel";
import { ReviewPanel } from "../reviews/ReviewPanel";
import { ProfilePanel } from "../onboarding/ProfilePanel";
import { AiStatusCard } from "../ai-proposals/AiStatusCard";
import { AvatarProfile, type AvatarPose } from "../avatar/Avatar";
import { BackupPanel } from "../backup/BackupPanel";
import { ShopPanel } from "../shop/ShopPanel";
import { WeeklyReviewPanel } from "../weekly-review/WeeklyReviewPanel";
import "./progress-design.css";

type LoadingState = "loading" | "ready" | "error";

const dossierTabs: readonly { id: "character" | "review" | "archive"; label: string; icon: GameIconName }[] = [
  { id: "character", label: "角色", icon: "laurel-crown" },
  { id: "review", label: "周复盘", icon: "calendar" },
  { id: "archive", label: "存档", icon: "save" },
];

type DossierTab = (typeof dossierTabs)[number]["id"];

export function ProgressScreen({
  activeVisit = 0,
  avatarPose,
  onProfileEdit,
}: {
  activeVisit?: number;
  avatarPose: AvatarPose;
  onProfileEdit?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<DossierTab>("character");
  const [visitedTabs, setVisitedTabs] = useState<Record<DossierTab, boolean>>({
    character: true,
    review: false,
    archive: false,
  });
  const [progress, setProgress] = useState<ProgressSnapshot | null>(null);
  const [loadingState, setLoadingState] = useState<LoadingState>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<TaskEvidence[]>([]);
  const [penaltyForEvidence, setPenaltyForEvidence] = useState<ProgressPenalty | null>(null);
  const [statsRefresh, setStatsRefresh] = useState(0);

  function selectTab(next: DossierTab) {
    setActiveTab(next);
    setVisitedTabs((current) => (current[next] ? current : { ...current, [next]: true }));
  }

  const loadProgress = useCallback(async (signal?: AbortSignal, options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoadingState("loading");
    }

    try {
      const nextProgress = await fetchProgress(signal);
      setProgress(nextProgress);
      setLoadingState("ready");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      if (!options?.silent) {
        setLoadingState("error");
        setMessage(error instanceof TaskApiError ? error.message : "你的进度存档暂时无法读取。");
      }
    }
  }, []);

  const loadEvidence = useCallback(async (signal?: AbortSignal) => {
    try {
      const evidenceResponse = await fetchTaskEvidence(signal);
      setEvidence(evidenceResponse.evidence);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadProgress(controller.signal, { silent: activeVisit > 0 });
    if (activeVisit > 0) {
      setStatsRefresh((count) => count + 1);
    }

    return () => controller.abort();
  }, [activeVisit, loadProgress]);

  useEffect(() => {
    if (!visitedTabs.archive) {
      return;
    }

    const controller = new AbortController();
    void loadEvidence(controller.signal);
    return () => controller.abort();
  }, [activeVisit, loadEvidence, visitedTabs.archive]);

  async function runAction(taskId: string, action: () => Promise<unknown>, successMessage: string): Promise<boolean> {
    setActionTaskId(taskId);
    setMessage(null);

    try {
      await action();
      await loadProgress();
      if (visitedTabs.archive) {
        void loadEvidence();
      }
      emitStatsChanged();
      playGameSfx("complete");
      setMessage(successMessage);
      return true;
    } catch (error) {
      setMessage(error instanceof TaskApiError ? error.message : "这次操作没有完成，请稍后再试。");
      return false;
    } finally {
      setActionTaskId(null);
    }
  }

  function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
    const current = dossierTabs.findIndex(({ id }) => id === activeTab);
    let destination: number;

    switch (event.key) {
      case "ArrowRight":
        destination = (current + 1) % dossierTabs.length;
        break;
      case "ArrowLeft":
        destination = (current + dossierTabs.length - 1) % dossierTabs.length;
        break;
      case "Home":
        destination = 0;
        break;
      case "End":
        destination = dossierTabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    selectTab(dossierTabs[destination].id);
    event.currentTarget.querySelectorAll<HTMLButtonElement>("button")[destination]?.focus();
  }

  return (
    <section aria-labelledby="progress-heading" className="progress-view">
      <header className="progress-page-heading">
        <h1 id="progress-heading">成长档案</h1>
      </header>
      <div aria-label="成长档案" className="dossier-tabs" onKeyDown={navigateTabs} role="tablist">
        {dossierTabs.map(({ id, label, icon }) => (
          <button
            aria-controls={`dossier-panel-${id}`}
            aria-selected={id === activeTab}
            id={`dossier-tab-${id}`}
            key={id}
            onClick={() => selectTab(id)}
            role="tab"
            tabIndex={id === activeTab ? 0 : -1}
            type="button"
          >
            <GameIcon name={icon} size={18} tone={id === activeTab ? "sunset" : "current"} />
            {label}
          </button>
        ))}
      </div>

      {message ? <p className="task-feedback" role="status">{message}</p> : null}
      <div aria-labelledby="dossier-tab-character" className="dossier-panel" hidden={activeTab !== "character"} id="dossier-panel-character" role="tabpanel" tabIndex={0}>
        {visitedTabs.character ? (
          <>
            <AvatarProfile pose={avatarPose}><StatsPanel refreshTrigger={statsRefresh} /></AvatarProfile>
            <ShopPanel onPointsChanged={() => setStatsRefresh((count) => count + 1)} refreshTrigger={statsRefresh} />
            {onProfileEdit ? <ProfilePanel onEdit={onProfileEdit} /> : null}
            {loadingState === "loading" ? <p className="task-state" role="status">正在读取奖励和承诺…</p> : null}
            {loadingState === "error" ? <button className="text-button" onClick={() => { setMessage(null); void loadProgress(); }} type="button">重新读取</button> : null}
          </>
        ) : null}
        {visitedTabs.character && loadingState === "ready" && progress ? (
          <div className="dossier-operations">
            <section aria-labelledby="rewards-heading" className="task-section">
              <div className="section-heading">
                <h2 id="rewards-heading">待领取奖励</h2>
                <span>{progress.availableRewards.length} 项</span>
              </div>
              {progress.availableRewards.length ? (
                <div className="progress-list">
                  {progress.availableRewards.map((reward) => (
                    <article className="progress-card" key={reward.taskId}>
                      <div><GameIcon name="present" size={18} tone="gold" /><p>{reward.rewardTitle}</p><span>来自：{reward.taskTitle}</span></div>
                      <button className="small-action small-action--signal" disabled={actionTaskId === reward.taskId} onClick={() => void runAction(reward.taskId, () => claimTaskReward(reward.taskId), `已领取：${reward.rewardTitle}`)} type="button">领取</button>
                    </article>
                  ))}
                </div>
              ) : <p className="task-state">暂时没有待领取奖励。</p>}
            </section>

            <section aria-labelledby="penalties-heading" className="task-section">
              <div className="section-heading">
                <h2 id="penalties-heading">待兑现承诺</h2>
                <span>{progress.pendingPenalties.length} 项</span>
              </div>
              {progress.pendingPenalties.length ? (
                <div className="progress-list">
                  {progress.pendingPenalties.map((penalty) => (
                    <article className="progress-card progress-card--penalty" key={penalty.taskId}>
                      <div><GameIcon name="shield-reflect" size={18} tone="rose" /><p>{penalty.detail}{penalty.amount ? `（${penalty.amount} 元）` : ""}</p><span>来自：{penalty.taskTitle} · 截止：{formatTaskDateTime(penalty.dueAt)}</span></div>
                      <button className="small-action" disabled={actionTaskId === penalty.taskId} onClick={() => setPenaltyForEvidence(penalty)} type="button">留凭据并兑现</button>
                    </article>
                  ))}
                </div>
              ) : <p className="task-state">暂时没有待兑现承诺。</p>}
            </section>
          </div>
        ) : null}
      </div>

      <div aria-labelledby="dossier-tab-review" className="dossier-panel" hidden={activeTab !== "review"} id="dossier-panel-review" role="tabpanel" tabIndex={0}>
        {visitedTabs.review ? (
          <>
            <WeeklyReviewPanel refreshTrigger={statsRefresh} />
            <ReviewPanel />
          </>
        ) : null}
      </div>

      <div aria-labelledby="dossier-tab-archive" className="dossier-panel" hidden={activeTab !== "archive"} id="dossier-panel-archive" role="tabpanel" tabIndex={0}>
        {visitedTabs.archive ? (
          <>
            <AiStatusCard />
            <BackupPanel />
            <ReminderPanel />
            {evidence.length ? (
              <section aria-labelledby="evidence-heading" className="task-section">
                <div className="section-heading"><h2 id="evidence-heading">已留存凭据</h2><span>{evidence.length} 份</span></div>
                <div className="evidence-list">
                  {evidence.map((item) => (
                    <a href={`/api${item.fileUrl}`} key={item.id} rel="noreferrer" target="_blank">
                      <img alt={`${item.taskTitle}的惩罚凭据`} loading="lazy" src={`/api${item.fileUrl}`} />
                      <span>{item.taskTitle}</span>
                    </a>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
      {penaltyForEvidence ? <PenaltyEvidenceComposer onClose={() => setPenaltyForEvidence(null)} onFulfilled={() => runAction(penaltyForEvidence.taskId, () => fulfillTaskPenalty(penaltyForEvidence.taskId), "已记录承诺兑现。")} taskId={penaltyForEvidence.taskId} taskTitle={penaltyForEvidence.taskTitle} /> : null}
    </section>
  );
}
