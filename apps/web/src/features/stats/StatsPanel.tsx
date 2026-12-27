import { useEffect, useState } from "react";

import type { StatsSnapshot } from "@mainline/contracts";

import { GameIcon } from "../../components/GameIcon";
import { fetchStats, StatsApiError } from "./api";
import { getMoodLabel, getMoodTone } from "./presentation";

interface TechniqueSegment {
  key: "knowledge" | "sport" | "other";
  label: string;
}

const techniqueSegments: TechniqueSegment[] = [
  { key: "knowledge", label: "知识型" },
  { key: "sport", label: "运动型" },
  { key: "other", label: "其他" },
];

function computeFallbackLevel(experience: number) {
  let remaining = Math.max(0, Math.floor(experience));
  let level = 1;
  let required = 50;
  while (remaining >= required) {
    remaining -= required;
    level += 1;
    required = 50 + (level - 1) * 25;
  }
  return { level, currentLevelExp: remaining, nextLevelExp: required };
}

export function StatsPanel({ refreshTrigger = 0 }: { refreshTrigger?: number }) {
  const [stats, setStats] = useState<StatsSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      setStats(await fetchStats());
    } catch (caught) {
      setError(caught instanceof StatsApiError ? caught.message : "你的属性存档暂时无法读取。");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    void fetchStats(controller.signal)
      .then((next) => {
        setStats(next);
        setLoading(false);
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return;
        }

        setError(caught instanceof StatsApiError ? caught.message : "你的属性存档暂时无法读取。");
        setLoading(false);
      });

    return () => controller.abort();
  }, [refreshTrigger]);

  const tone = stats ? getMoodTone(stats.mood) : "steady";
  const levelInfo = stats
    ? (stats.level !== undefined && stats.currentLevelExp !== undefined && stats.nextLevelExp !== undefined
      ? { level: stats.level, currentLevelExp: stats.currentLevelExp, nextLevelExp: stats.nextLevelExp }
      : computeFallbackLevel(stats.experience))
    : null;
  const levelPercent = levelInfo
    ? Math.min(100, Math.round((levelInfo.currentLevelExp / levelInfo.nextLevelExp) * 100))
    : 0;

  return (
    <section aria-label="成长属性" className="stats-section">
      {stats && levelInfo ? (
        <div className="stats-hero">
          <div className="stats-hero__copy">
            <h2>成长属性</h2>
            <div className="stats-hero__level">
              <div className="stats-hero__level-row">
                <span className="stats-hero__level-badge">Lv.{levelInfo.level}</span>
                <span>{levelInfo.currentLevelExp} / {levelInfo.nextLevelExp} 升至 Lv.{levelInfo.level + 1}</span>
              </div>
              <div aria-hidden="true" className="stat-meter">
                <span style={{ width: `${levelPercent}%` }} />
              </div>
            </div>
          </div>
          <div className="stats-hero__xp">
            <GameIcon name="crystal-shine" size={18} tone="gold" />
            <strong>{stats.experience}</strong>
            <span>经验</span>
          </div>
        </div>
      ) : null}

      {loading ? <p className="task-state">正在读取你的属性…</p> : null}
      {error ? (
        <div className="stats-error">
          <p className="form-error">{error}</p>
          <button className="text-button" onClick={() => void load()} type="button">重新读取</button>
        </div>
      ) : null}

      {stats ? (
        <>
          <div className="stats-grid">
            <article className={`stat-card stat-card--mood stat-card--${tone}`}>
              <div className="stat-card__head">
                <span className="stat-card__icon stat-card__icon--mood">
                  <GameIcon name="crowned-heart" size={18} tone="sunset" />
                </span>
                <span>心情</span>
              </div>
              <strong className="stat-card__value">{stats.mood}</strong>
              <span className="stat-card__caption">{getMoodLabel(stats.mood)} · 会随结算回落</span>
              <div aria-hidden="true" className="stat-meter">
                <span style={{ width: `${stats.mood}%` }} />
              </div>
            </article>

            <article className="stat-card stat-card--health">
              <div className="stat-card__head">
                <span className="stat-card__icon stat-card__icon--health">
                  <GameIcon name="shield-reflect" size={18} tone="emerald" />
                </span>
                <span>健康</span>
              </div>
              <strong className="stat-card__value">{stats.health}</strong>
            </article>

            <article className="stat-card stat-card--knowledge">
              <div className="stat-card__head">
                <span className="stat-card__icon stat-card__icon--knowledge">
                  <GameIcon name="open-book" size={18} tone="cyan" />
                </span>
                <span>知识</span>
              </div>
              <strong className="stat-card__value">{stats.knowledge}</strong>
            </article>

            <article className="stat-card stat-card--points">
              <div className="stat-card__head">
                <span className="stat-card__icon stat-card__icon--points">
                  <GameIcon name="coins" size={18} tone="gold" />
                </span>
                <span>积分</span>
              </div>
              <strong className="stat-card__value">{stats.points}</strong>
            </article>
          </div>

          <article className="stat-card stat-card--technique">
            <div className="stat-card__head">
              <span className="stat-card__icon stat-card__icon--technique">
                <GameIcon name="lightning-frequency" size={18} tone="sunset" />
              </span>
              <span>技术</span>
              <strong className="stat-card__total">{stats.technique.total}</strong>
            </div>
            {stats.technique.total > 0 ? (
              <div className="technique-list">
                {techniqueSegments.map((segment) => {
                  const value = stats.technique[segment.key];
                  const percent = Math.round((value / stats.technique.total) * 100);

                  return (
                    <div className="technique-row" key={segment.key}>
                      <span>{segment.label}</span>
                      <div aria-hidden="true" className="technique-bar">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <strong>{value}</strong>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="stat-card__caption">还没有技术记录。运动、练习、动手做过的事会慢慢进来。</p>
            )}
          </article>
        </>
      ) : null}
    </section>
  );
}
