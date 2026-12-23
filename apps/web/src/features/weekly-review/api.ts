import { isWeeklyReview, type WeeklyReview } from "@mainline/contracts";

export async function fetchWeeklyReview(signal: AbortSignal): Promise<WeeklyReview> {
  const response = await fetch("/api/stats/weekly-review", { signal });

  if (!response.ok) {
    throw new Error("暂时无法读取周复盘。");
  }

  const payload: unknown = await response.json();
  if (!isWeeklyReview(payload)) {
    throw new Error("本地服务返回了无法识别的周复盘数据。");
  }

  return payload;
}
