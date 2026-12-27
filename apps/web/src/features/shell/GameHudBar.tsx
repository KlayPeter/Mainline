import { useEffect, useState } from "react";

import type { StatsSnapshot } from "@mainline/contracts";

import { GameIcon } from "../../components/GameIcon";
import { fetchStats } from "../stats/api";
import { subscribeStatsChanged } from "./hud-events";

function deriveLevel(stats: StatsSnapshot) {
  if (
    stats.level !== undefined &&
    stats.currentLevelExp !== undefined &&
    stats.nextLevelExp !== undefined
  ) {
    return {
      level: stats.level,
      current: stats.currentLevelExp,
      next: stats.nextLevelExp,
    };
  }
  let remaining = Math.max(0, Math.floor(stats.experience));
  let level = 1;
  let required = 50;
  while (remaining >= required) {
    remaining -= required;
    level += 1;
    required = 50 + (level - 1) * 25;
  }
  return { level, current: remaining, next: required };
}

function moodToStars(mood: number): number {
  if (mood >= 90) return 5;
  if (mood >= 75) return 4;
  if (mood >= 55) return 3;
  if (mood >= 35) return 2;
  return 1;
}

export function GameHudBar({ activePage }: { activePage: string }) {
  const [stats, setStats] = useState<StatsSnapshot | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    return subscribeStatsChanged(() => {
      setRefreshTick((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchStats(controller.signal)
      .then((next) => setStats(next))
      .catch(() => {
        // Offline or initial check failure: keep HUD unobtrusive.
      });
    return () => controller.abort();
  }, [activePage, refreshTick]);

  if (!stats) {
    return null;
  }

  const level = deriveLevel(stats);
  const expPercent = Math.min(100, Math.round((level.current / Math.max(1, level.next)) * 100));
  const starCount = moodToStars(stats.mood);

  return (
    <div aria-label="角色实时状态" className="hud-telemetry">
      <div className="hud-segment hud-segment--level" title={`等级 Lv.${level.level} · 经验 ${level.current} / ${level.next}`}>
        <span className="hud-level-badge">LV.{level.level}</span>
        <div className="hud-xp-stack">
          <div className="hud-xp-labels">
            <span>RP</span>
            <strong>{level.current}/{level.next}</strong>
          </div>
          <div aria-hidden="true" className="hud-xp-track">
            <span style={{ width: `${expPercent}%` }} />
          </div>
        </div>
      </div>

      <span aria-hidden="true" className="hud-divider" />

      <div className="hud-segment hud-segment--stars" title={`状态评分：心情 ${stats.mood}`}>
        <div aria-label={`状态 ${starCount} 星`} className="hud-stars">
          {Array.from({ length: 5 }, (_, idx) => (
            <span
              aria-hidden="true"
              className={`hud-star-pip ${idx < starCount ? "hud-star-pip--lit" : ""}`}
              key={idx}
            />
          ))}
        </div>
      </div>

      <span aria-hidden="true" className="hud-divider hud-divider--stars" />

      <div className="hud-segment hud-segment--credits" title={`当前可用积分：${stats.points}`}>
        <GameIcon name="coins" size={15} tone="gold" />
        <strong className="hud-credits-value">{stats.points} 积分</strong>
      </div>
    </div>
  );
}
