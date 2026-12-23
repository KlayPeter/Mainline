import {
  isReviewListResponse,
  isTask,
  type DailyReview,
  type DailyReviewInput,
  type ReviewListResponse,
  type Task,
  type TaskCreateInput,
} from "@mainline/contracts";

export class ReviewApiError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

async function responseError(response: Response, fallback = "复盘暂时没有保存成功。") {
  const payload = await response.json().catch(() => undefined) as { message?: unknown; code?: unknown } | undefined;
  return new ReviewApiError(
    typeof payload?.message === "string" ? payload.message : fallback,
    typeof payload?.code === "string" ? payload.code : undefined,
  );
}

export async function fetchReviews({ date, signal }: { date?: string; signal?: AbortSignal } = {}): Promise<ReviewListResponse> {
  const url = date ? `/api/reviews?date=${encodeURIComponent(date)}` : "/api/reviews";
  const response = await fetch(url, { signal });
  if (!response.ok) throw await responseError(response);
  const payload: unknown = await response.json();
  if (!isReviewListResponse(payload)) throw new ReviewApiError("本地服务返回了无法识别的复盘数据。");
  return payload;
}

export async function saveReview(date: string, input: DailyReviewInput): Promise<DailyReview> {
  const response = await fetch(`/api/reviews/${date}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  if (!response.ok) throw await responseError(response);
  return response.json() as Promise<DailyReview>;
}

export async function createTaskFromReview(date: string, input: TaskCreateInput): Promise<Task> {
  const response = await fetch(`/api/reviews/${encodeURIComponent(date)}/next-step-task`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await responseError(response, "任务没有保存成功，请稍后再试。");
  const payload: unknown = await response.json();
  if (!isTask(payload)) throw new ReviewApiError("本地服务返回了无法识别的任务数据。");
  return payload;
}
