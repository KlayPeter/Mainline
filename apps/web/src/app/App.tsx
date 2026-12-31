import { Plus } from "@phosphor-icons/react";
import { lazy, Suspense, useEffect, useState } from "react";

import { fetchLocalHealth } from "./api";
import { GameIcon } from "../components/GameIcon";
import { isSfxEnabled, playGameSfx, setSfxEnabled } from "../components/game-sfx";
import { MissionToast, type MissionToastPayload } from "../components/MissionToast";
import type { AvatarPose } from "../features/avatar/Avatar";
import { GoalsScreen } from "../features/goals/GoalsScreen";
import {
  OnboardingProvider,
  useOnboardingProfile,
} from "../features/onboarding/OnboardingContext";
import { OnboardingScreen } from "../features/onboarding/OnboardingScreen";
import { ReminderProvider } from "../features/reminders/ReminderContext";
import { GameHudBar } from "../features/shell/GameHudBar";
import { subscribeMissionToast } from "../features/shell/hud-events";
import { TodayScreen } from "../features/tasks/TodayScreen";

const loadProgressScreen = () => import("../features/tasks/ProgressScreen");
const ProgressScreen = lazy(async () => ({ default: (await loadProgressScreen()).ProgressScreen }));

type NavigationKey = "today" | "goals" | "me";
type ConnectionState = "checking" | "ready" | "offline";
type Theme = "dark" | "light";

interface NavigationItem {
  key: NavigationKey;
  label: string;
}

const navigationItems: NavigationItem[] = [
  { key: "today", label: "今天" },
  { key: "goals", label: "目标" },
  { key: "me", label: "我的" },
];

function connectionLabel(state: ConnectionState): string {
  if (state === "ready") {
    return "本地存档已连接";
  }

  if (state === "offline") {
    return "本地存档暂不可用";
  }

  return "正在连接本地存档";
}

function MainlineApp() {
  const { loadState: onboardingLoadState, profile } = useOnboardingProfile();
  const [activePage, setActivePage] = useState<NavigationKey>("today");
  const [visitedPages, setVisitedPages] = useState<Record<NavigationKey, boolean>>({
    today: true,
    goals: false,
    me: false,
  });
  const [visitCounts, setVisitCounts] = useState<Record<NavigationKey, number>>({
    today: 0,
    goals: 0,
    me: 0,
  });
  const [connectionState, setConnectionState] = useState<ConnectionState>("checking");
  const [theme, setTheme] = useState<Theme>("dark");
  const [sfxEnabled, setSfxState] = useState<boolean>(isSfxEnabled);
  const [missionToast, setMissionToast] = useState<MissionToastPayload | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [avatarPose, setAvatarPose] = useState<AvatarPose>("idle");

  function selectPage(next: NavigationKey, options?: { openComposer?: boolean }) {
    const switching = activePage !== next || isProfileEditorOpen;
    setActivePage(next);
    setVisitedPages((current) => (current[next] ? current : { ...current, [next]: true }));
    if (switching && visitedPages[next]) {
      setVisitCounts((current) => ({ ...current, [next]: current[next] + 1 }));
    }
    setIsComposerOpen(Boolean(options?.openComposer));
    setIsProfileEditorOpen(false);
  }

  useEffect(() => {
    return subscribeMissionToast((payload) => {
      setMissionToast(payload);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchLocalHealth(controller.signal)
      .then(() => setConnectionState("ready"))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setConnectionState("offline");
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = 0;
    }
  }, [activePage, isProfileEditorOpen]);

  if (onboardingLoadState === "loading") {
    return (
      <div className="app-shell" data-theme={theme}>
        <main className="content onboarding-loading">
          <p className="wordmark">MAINLINE</p>
          <p className="task-state">正在读取你的本机资料…</p>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell app-layout" data-theme={theme}>
      <div className="app-workspace">
        <header className="workspace-bar">
          <span className="wordmark">MAINLINE</span>
          <nav aria-label="主导航" className="app-navigation">
            {navigationItems.map((item) => {
              const isActive = activePage === item.key;

              return (
                <button
                  aria-current={isActive ? "page" : undefined}
                  className={`navigation-item ${isActive ? "navigation-item--active" : ""}`}
                  key={item.key}
                  onClick={() => {
                    playGameSfx("click");
                    selectPage(item.key);
                  }}
                  onFocus={item.key === "me" ? () => void loadProgressScreen() : undefined}
                  onPointerEnter={item.key === "me" ? () => void loadProgressScreen() : undefined}
                  type="button"
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <GameHudBar activePage={activePage} />
          <div className="workspace-actions">
            <button
              aria-label={sfxEnabled ? "关闭界面音效" : "开启界面音效"}
              aria-pressed={sfxEnabled}
              className="icon-button"
              onClick={() => {
                const next = !sfxEnabled;
                setSfxState(next);
                setSfxEnabled(next);
                if (next) playGameSfx("click");
              }}
              title={sfxEnabled ? "关闭界面音效" : "开启界面音效"}
              type="button"
            >
              <GameIcon name={sfxEnabled ? "sound-on" : "sound-off"} size={18} tone="current" />
            </button>
            <button
              aria-label={theme === "dark" ? "切换到浅色界面" : "切换到深色界面"}
              className="icon-button"
              onClick={() => {
                playGameSfx("click");
                setTheme((current) => (current === "dark" ? "light" : "dark"));
              }}
              title={theme === "dark" ? "切换到浅色界面" : "切换到深色界面"}
              type="button"
            >
              <GameIcon name={theme === "dark" ? "sun" : "moon"} size={18} tone="current" />
            </button>
            <button
              aria-label="记录"
              className="record-button"
              onClick={() => {
                playGameSfx("click");
                selectPage("today", { openComposer: true });
              }}
              type="button"
            >
              <Plus aria-hidden="true" size={18} weight="bold" />
              记录
            </button>
          </div>
          <div aria-live="polite" className={`connection workspace-status connection--${connectionState}`}>
            <span aria-hidden="true" className="connection-dot" />
            {connectionLabel(connectionState)}
          </div>
        </header>
        <MissionToast onDismiss={() => setMissionToast(null)} toast={missionToast} />
        <main className="content" id="main-content">
          {profile?.lifeStateTitle && <p className="chapter-label">{profile.lifeStateTitle}</p>}
          {isProfileEditorOpen ? (
            <OnboardingScreen mode="edit" onDone={() => setIsProfileEditorOpen(false)} />
          ) : null}
          {visitedPages.today ? (
            <div className="screen-pane" hidden={isProfileEditorOpen || activePage !== "today"}>
              <TodayScreen
                activeVisit={visitCounts.today}
                avatarImage={profile?.avatarImage}
                avatarOutfit={profile?.avatarOutfit ?? "black"}
                isComposerOpen={isComposerOpen}
                onAvatarPoseChange={setAvatarPose}
                onComposerOpenChange={setIsComposerOpen}
              />
            </div>
          ) : null}
          {visitedPages.goals ? (
            <div className="screen-pane" hidden={isProfileEditorOpen || activePage !== "goals"}>
              <GoalsScreen activeVisit={visitCounts.goals} />
            </div>
          ) : null}
          {visitedPages.me ? (
            <div className="screen-pane" hidden={isProfileEditorOpen || activePage !== "me"}>
              <Suspense fallback={<p className="task-state" role="status">正在打开成长档案…</p>}>
                <ProgressScreen
                  activeVisit={visitCounts.me}
                  avatarPose={avatarPose}
                  onProfileEdit={() => setIsProfileEditorOpen(true)}
                />
              </Suspense>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <OnboardingProvider>
      <ReminderProvider>
        <MainlineApp />
      </ReminderProvider>
    </OnboardingProvider>
  );
}
