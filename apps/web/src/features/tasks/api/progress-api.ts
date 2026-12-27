import { isProgressSnapshot, type ProgressSnapshot } from "@mainline/contracts";

import { getTaskErrorMessage, TaskApiError } from "./http";

export async function fetchProgress(signal?: AbortSignal): Promise<ProgressSnapshot> {
  const response = await fetch("/api/progress", { signal });

  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isProgressSnapshot(payload)) {
    throw new TaskApiError("本地服务返回了无法识别的进度数据。");
  }

  return payload;
}
