import {
  isTaskEvidence,
  isTaskEvidenceListResponse,
  type TaskEvidence,
  type TaskEvidenceCreateInput,
  type TaskEvidenceListResponse,
} from "@mainline/contracts";

import { getTaskErrorMessage, TaskApiError } from "./http";

export async function fetchTaskEvidence(signal?: AbortSignal): Promise<TaskEvidenceListResponse> {
  const response = await fetch("/api/evidence", { signal });

  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isTaskEvidenceListResponse(payload)) {
    throw new TaskApiError("本地服务返回了无法识别的凭据数据。");
  }

  return payload;
}

export async function uploadTaskEvidence(input: TaskEvidenceCreateInput): Promise<TaskEvidence> {
  const response = await fetch("/api/evidence", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isTaskEvidence(payload)) {
    throw new TaskApiError("本地服务返回了无法识别的凭据记录。");
  }

  return payload;
}
