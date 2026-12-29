import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "./App";

const incompleteProfile = {
  completed: false,
  avatarOutfit: "black",
  lifeStateTitle: "",
  lifeStateDescription: "",
  lifeStateStartedOn: null,
  lifeStateEndsOn: null,
  currentContext: "",
  timeConstraints: "",
  interruptionPatterns: "",
  rewardPreferences: "",
  penaltyPreferences: "",
  capabilityFocus: "",
  completedAt: null,
  updatedAt: "2026-08-14T08:00:00.000Z",
};

const openDay = {
  date: "2026-08-14",
  closed: false,
  closeDueAt: "2026-08-14T16:00:00.000Z",
  extensionCount: 0,
  mode: null,
  leaveReason: null,
  requiredTotal: 0,
  requiredCompleted: 0,
  dailyTotal: 0,
  dailyCompleted: 0,
  canUndo: false,
  mood: 60,
  leaveDaysUsed: 0,
  leaveDaysLimit: 4,
};

const emptyStats = {
  mood: 60,
  health: 0,
  technique: { total: 0, knowledge: 0, sport: 0, other: 0 },
  knowledge: 0,
  experience: 0,
  points: 0,
};

describe("App shell", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the app usable when the local API is offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    render(<App />);

    expect(await screen.findByRole("heading", { name: "今天，只留一条主线。" })).toBeVisible();
    expect(screen.getByRole("button", { name: "今天" })).toBeVisible();
    expect(screen.getByRole("button", { name: "目标" })).toBeVisible();
    expect(screen.getByRole("button", { name: "记录" })).toBeVisible();
    expect(screen.getByRole("button", { name: "我的" })).toBeVisible();
    expect(await screen.findByText("本地存档暂不可用")).toBeVisible();
  });

  it("enters Today directly while onboarding is still incomplete", async () => {
    let profile = incompleteProfile;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const json = (body: unknown) => new Response(JSON.stringify(body));

        if (url.includes("/onboarding/profile")) return json(profile);
        if (url.includes("/onboarding/avatar-outfit") && init?.method === "PATCH") {
          const { outfit } = JSON.parse(String(init.body)) as { outfit: string };
          profile = { ...profile, avatarOutfit: outfit };
          return json(profile);
        }
        if (url.includes("/health")) return json({ status: "ok", service: "mainline-api" });
        if (url.includes("/reminders/daily")) {
          return json({ enabled: false, time: "20:00", updatedAt: "2026-08-14T08:00:00.000Z" });
        }
        if (url.includes("/days/state")) return json(openDay);
        if (url.includes("/tasks")) return json({ tasks: [] });
        if (url.includes("/progress")) {
          return json({ experience: 0, availableRewards: [], pendingPenalties: [] });
        }
        if (url.includes("/evidence")) return json({ evidence: [] });
        if (url.includes("/reviews")) return json({ reviews: [] });
        if (url.includes("/stats")) return json(emptyStats);

        throw new Error(`unexpected fetch: ${url}`);
      }),
    );

    const app = render(<App />);

    expect(await screen.findByRole("heading", { name: "今天，只留一条主线。" })).toBeVisible();
    expect(screen.queryByText("先认识你所在的阶段。")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "我的" }));

    expect(await screen.findByRole("heading", { name: "补上你的现在" })).toBeVisible();
    expect(screen.getByRole("button", { name: /开始填写/ })).toBeVisible();

    expect(screen.getByRole("button", { name: "黑色夹克", pressed: true })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "橙色卫衣" }));
    expect(await screen.findByRole("button", { name: "橙色卫衣", pressed: true })).toBeVisible();
    expect(profile.completed).toBe(false);

    app.unmount();
    const restartedApp = render(<App />);
    await screen.findByText("待机");
    expect(restartedApp.container.querySelector(".player-avatar img")).toHaveAttribute("src", "/avatar/orange-idle.webp");
  });
});
