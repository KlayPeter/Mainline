import { isStatsSnapshot, type StatsSnapshot } from "@mainline/contracts";

export class StatsApiError extends Error {}

export async function fetchStats(signal?: AbortSignal): Promise<StatsSnapshot> {
  const response = await fetch("/api/stats", { signal });

  if (!response.ok) {
    throw new StatsApiError("你的属性存档暂时无法读取。");
  }

  const payload: unknown = await response.json();

  if (!isStatsSnapshot(payload)) {
    throw new StatsApiError("本地服务返回了无法识别的属性数据。");
  }

  return payload;
}
