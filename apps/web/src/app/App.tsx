import {
  Compass,
  FlagBanner,
  MapTrifold,
  Moon,
  Plus,
  Sun,
  UserCircle,
} from "@phosphor-icons/react";
import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";

import { fetchLocalHealth } from "./api";
import type { AvatarPose } from "../features/avatar/Avatar";
import { GoalsScreen } from "../features/goals/GoalsScreen";
import {
  OnboardingProvider,
  useOnboardingProfile,
} from "../features/onboarding/OnboardingContext";
import { OnboardingScreen } from "../features/onboarding/OnboardingScreen";
import { ReminderProvider } from "../features/reminders/ReminderContext";
import { TodayScreen } from "../features/tasks/TodayScreen";

const ProgressScreen = lazy(async () => ({ default: (await import("../features/tasks/ProgressScreen")).ProgressScreen }));

type NavigationKey = "today" | "goals" | "me";
type ConnectionState = "checking" | "ready" | "offline";
type Theme = "dark" | "light";

interface NavigationItem {
  key: NavigationKey;
  label: string;
  icon: ComponentType<{ size?: number; weight?: "regular" | "fill" }>;
}

const navigationItems: NavigationItem[] = [
  { key: "today", label: "今天", icon: FlagBanner },
  { key: "goals", label: "目标", icon: MapTrifold },
  { key: "me", label: "我的", icon: UserCircle },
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
  const [connectionState, setConnectionState] = useState<ConnectionState>("checking");
  const [theme, setTheme] = useState<Theme>("dark");
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [avatarPose, setAvatarPose] = useState<AvatarPose>("idle");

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
      <aside className="app-rail">
        <div className="rail-brand">
          <span aria-hidden="true" className="brand-mark"><Compass size={22} weight="bold" /></span>
          <span className="wordmark">Mainline</span>
        </div>
        <nav aria-label="主导航" className="app-navigation">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.key;

            return (
              <button
                aria-current={isActive ? "page" : undefined}
                className={`navigation-item ${isActive ? "navigation-item--active" : ""}`}
                key={item.key}
                onClick={() => {
                  setActivePage(item.key);
                  setIsComposerOpen(false);
                  setIsProfileEditorOpen(false);
                }}
                type="button"
              >
                <Icon aria-hidden="true" size={20} weight={isActive ? "fill" : "regular"} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>
      <div className="app-workspace">
        <header className="workspace-bar">
          <div className="workspace-context">
            <p className="wordmark workspace-wordmark">Mainline</p>
            <p className="workspace-page">{navigationItems.find(({ key }) => key === activePage)?.label}</p>
            {profile?.lifeStateTitle ? <p className="chapter-label">{profile.lifeStateTitle}</p> : null}
          </div>
          <div className="workspace-actions">
            <button
              aria-label={theme === "dark" ? "切换到浅色界面" : "切换到深色界面"}
              className="icon-button"
              onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
              title={theme === "dark" ? "切换到浅色界面" : "切换到深色界面"}
              type="button"
            >
              {theme === "dark" ? <Sun aria-hidden="true" size={20} /> : <Moon aria-hidden="true" size={20} />}
            </button>
            <button
              aria-label="记录"
              className="record-button"
              onClick={() => {
                setActivePage("today");
                setIsProfileEditorOpen(false);
                setIsComposerOpen(true);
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
        <main className="content" id="main-content">
          {isProfileEditorOpen ? (
            <OnboardingScreen mode="edit" onDone={() => setIsProfileEditorOpen(false)} />
          ) : activePage === "today" ? (
            <TodayScreen
              avatarOutfit={profile?.avatarOutfit ?? "black"}
              isComposerOpen={isComposerOpen}
              onAvatarPoseChange={setAvatarPose}
              onComposerOpenChange={setIsComposerOpen}
            />
          ) : activePage === "me" ? (
            <Suspense fallback={<p className="task-state" role="status">正在打开成长档案…</p>}>
              <ProgressScreen avatarPose={avatarPose} onProfileEdit={() => setIsProfileEditorOpen(true)} />
            </Suspense>
          ) : (
            <GoalsScreen />
          )}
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
