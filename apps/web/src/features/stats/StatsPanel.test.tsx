import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StatsPanel } from "./StatsPanel";

const stats = {
  mood: 72,
  health: 5,
  technique: { total: 12, knowledge: 4, sport: 6, other: 2 },
  knowledge: 9,
  experience: 120,
  points: 40,
} as const;

describe("StatsPanel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the five attributes and points", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(stats))),
    );

    render(<StatsPanel />);

    expect(await screen.findByText("72")).toBeVisible();
    expect(screen.getByText("不错 · 会随结算回落")).toBeVisible();
    expect(screen.getByText("5")).toBeVisible();
    expect(screen.getByText("9")).toBeVisible();
    expect(screen.getByText("120")).toBeVisible();
    expect(screen.getByText("Lv.2")).toBeVisible();
    expect(screen.getByText("70 / 75 升至 Lv.3")).toBeVisible();
    expect(screen.getByText("40")).toBeVisible();
    expect(screen.getByText("知识型")).toBeVisible();
    expect(screen.getByText("运动型")).toBeVisible();
    expect(screen.getByText("其他")).toBeVisible();
  });
});
