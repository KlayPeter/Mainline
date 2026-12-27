import {
  isTask,
  isTaskCarryoverResponse,
  isTaskListResponse,
  type Task,
  type TaskCarryoverResponse,
  type TaskCreateInput,
  type TaskIncompleteInput,
  type TaskListResponse,
  type TaskResultSubmissionInput,
  type TaskUpdateInput,
} from "@mainline/contracts";

import { getTaskErrorMessage, TaskApiError } from "./http";

async function readTask(response: Response): Promise<Task> {
  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isTask(payload)) {
    throw new TaskApiError("本地服务返回了无法识别的任务数据。");
  }

  return payload;
}

async function readCarryover(response: Response): Promise<TaskCarryoverResponse> {
  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isTaskCarryoverResponse(payload)) {
    throw new TaskApiError("本地服务返回了无法识别的接续任务。");
  }

  return payload;
}

export async function fetchTasks(date: string, signal?: AbortSignal): Promise<TaskListResponse> {
  const response = await fetch(`/api/tasks?date=${encodeURIComponent(date)}`, { signal });

  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isTaskListResponse(payload)) {
    throw new TaskApiError("本地服务返回了无法识别的任务列表。");
  }

  return payload;
}

export async function fetchCarryover(date: string, signal: AbortSignal): Promise<TaskCarryoverResponse> {
  return readCarryover(await fetch(`/api/tasks/carryover?date=${encodeURIComponent(date)}`, { signal }));
}

export async function carryoverTasks(
  date: string,
  options?: { taskIds?: string[]; targetDate?: string },
): Promise<TaskCarryoverResponse> {
  const payload = {
    date,
    ...(options?.taskIds?.length ? { taskIds: options.taskIds } : {}),
    ...(options?.targetDate ? { targetDate: options.targetDate } : {}),
  };

  return readCarryover(
    await fetch("/api/tasks/carryover", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
}

export async function createTask(input: TaskCreateInput): Promise<Task> {
  return readTask(
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function updateTask(id: string, input: TaskUpdateInput): Promise<Task> {
  return readTask(
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function startTask(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/start`, { method: "POST" }));
}

export async function completeTask(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/complete`, { method: "POST" }));
}

export async function pauseTask(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/pause`, { method: "POST" }));
}

export async function resumeTask(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/resume`, { method: "POST" }));
}

export async function recordTaskInterruption(id: string, reason: string): Promise<Task> {
  return readTask(
    await fetch(`/api/tasks/${id}/interrupt`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason }),
    }),
  );
}

export async function submitTaskResult(id: string, input: TaskResultSubmissionInput): Promise<Task> {
  return readTask(
    await fetch(`/api/tasks/${id}/submit-result`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function confirmTaskResult(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/confirm-result`, { method: "POST" }));
}

export async function markTaskIncomplete(id: string, input: TaskIncompleteInput): Promise<Task> {
  return readTask(
    await fetch(`/api/tasks/${id}/mark-incomplete`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function claimTaskReward(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/claim-reward`, { method: "POST" }));
}

export async function fulfillTaskPenalty(id: string): Promise<Task> {
  return readTask(await fetch(`/api/tasks/${id}/fulfill-penalty`, { method: "POST" }));
}

export async function deleteTask(id: string): Promise<void> {
  const response = await fetch(`/api/tasks/${id}`, { method: "DELETE" });

  if (!response.ok) {
    throw new TaskApiError(await getTaskErrorMessage(response));
  }
}
