import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GameHudBar } from "./GameHudBar";
import { emitStatsChanged } from "./hud-events";

describe("GameHudBar", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders level, experience progress, and points from /api/stats and refreshes on stats events", async () => {
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        return new Response(
          JSON.stringify({
            mood: call === 1 ? 65 : 92,
            health: 10,
            technique: { total: 4, knowledge: 2, sport: 1, other: 1 },
            knowledge: 8,
            experience: call === 1 ? 75 : 140,
            points: call === 1 ? 40 : 65,
            level: call === 1 ? 2 : 3,
            currentLevelExp: call === 1 ? 25 : 15,
            nextLevelExp: call === 1 ? 75 : 100,
          }),
        );
      }),
    );

    render(<GameHudBar activePage="today" />);

    expect(await screen.findByText("LV.2")).toBeVisible();
    expect(screen.getByText("40 积分")).toBeVisible();
    expect(screen.getByLabelText("状态 3 星")).toBeVisible();

    act(() => {
      emitStatsChanged();
    });

    await waitFor(() => {
      expect(screen.getByText("LV.3")).toBeVisible();
      expect(screen.getByText("65 积分")).toBeVisible();
      expect(screen.getByLabelText("状态 5 星")).toBeVisible();
    });
  });

  it("stays unobtrusive when /api/stats is offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { container } = render(<GameHudBar activePage="today" />);
    await waitFor(() => expect(container.querySelector(".hud-telemetry")).toBeNull());
  });
});
