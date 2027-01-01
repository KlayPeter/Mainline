import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { OnboardingProvider } from "../onboarding/OnboardingContext";
import { ReminderProvider } from "../reminders/ReminderContext";

import { ProgressScreen } from "./ProgressScreen";

describe("ProgressScreen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("opens character, review and backup independently using the dossier tabs", async () => {
    const fetchDossier = vi.fn(async (input: RequestInfo | URL) => {
      const json = (data: unknown) => new Response(JSON.stringify(data));
      switch (String(input)) {
        case "/api/stats":
          return json({ mood: 60, health: 0, technique: { total: 0, knowledge: 0, sport: 0, other: 0 }, knowledge: 0, experience: 15, points: 0 });
        case "/api/stats/weekly-review":
          return json({ weekStart: "2026-12-21", weekEnd: "2026-12-27", completedMainTasks: 0, mainTasks: [], goalProgress: [] });
        case "/api/progress":
          return json({ experience: 15, availableRewards: [], pendingPenalties: [] });
        case "/api/evidence":
          return json({ evidence: [] });
        case "/api/reviews":
          return json({ reviews: [] });
        case "/api/reminders/daily":
          return json({ enabled: false, time: "20:00", updatedAt: "2026-12-23T08:00:00.000Z" });
        case "/api/system/ai-status":
          return json({ configured: true, provider: "deepseek", model: "deepseek-chat", baseUrlHost: "api.deepseek.com" });
        case "/api/shop":
          return json({ points: 0, items: [], redemptions: [] });
        default:
          return new Response(null, { status: 404 });
      }
    });
    vi.stubGlobal("fetch", fetchDossier);

    render(
      <OnboardingProvider>
        <ReminderProvider>
          <ProgressScreen avatarPose="idle" />
        </ReminderProvider>
      </OnboardingProvider>,
    );

    const character = screen.getByRole("tab", { name: "角色", selected: true });
    expect(await screen.findByRole("heading", { name: "成长属性" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "积分兑换架" })).toBeVisible();
    expect(screen.getByRole("button", { name: "黑色夹克" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "周复盘" })).not.toBeInTheDocument();
    expect(fetchDossier.mock.calls.some(([url]) => url === "/api/stats/weekly-review")).toBe(false);
    expect(fetchDossier.mock.calls.some(([url]) => url === "/api/evidence")).toBe(false);

    character.focus();
    fireEvent.keyDown(character, { key: "ArrowRight" });
    const reviewTab = screen.getByRole("tab", { name: "周复盘", selected: true });
    expect(reviewTab).toHaveFocus();
    const review = screen.getByRole("tabpanel", { name: "周复盘" });
    expect(await within(review).findByText("本周还没有主线记录。")).toBeVisible();
    expect(within(review).getByRole("heading", { name: "留一段复盘" })).toBeVisible();

    fireEvent.keyDown(reviewTab, { key: "End" });
    expect(screen.getByRole("tab", { name: "存档", selected: true })).toHaveFocus();
    const archive = screen.getByRole("tabpanel", { name: "存档" });
    expect(within(archive).getByRole("button", { name: "导入备份" })).toBeVisible();
    expect(within(archive).getByRole("heading", { name: "每日提醒" })).toBeVisible();
    expect(await within(archive).findByText("已配置 DeepSeek")).toBeVisible();
  });
});
