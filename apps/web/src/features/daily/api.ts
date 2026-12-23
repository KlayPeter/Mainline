import {
  isDailyTaskTemplate,
  isDailyTaskTemplateListResponse,
  isDayState,
  isTask,
  type DailyTaskTemplate,
  type DailyTaskTemplateCreateInput,
  type DailyTaskTemplateListResponse,
  type DailyTaskTemplateUpdateInput,
  type DayCloseInput,
  type DayState,
  type Task,
} from "@mainline/contracts";

export class DailyApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

async function getMessage(response: Response): Promise<string> {
  const body = (await response.json().catch(() => undefined)) as { message?: unknown } | undefined;

  return typeof body?.message === "string" ? body.message : "日常操作暂时没有完成，请稍后再试。";
}

async function readDayState(responsePromise: Promise<Response>): Promise<DayState> {
  const response = await responsePromise;

  if (!response.ok) {
    throw new DailyApiError(await getMessage(response), response.status);
  }

  const payload: unknown = await response.json();

  if (!isDayState(payload)) {
    throw new DailyApiError("本地服务返回了无法识别的日结状态。");
  }

  return payload;
}

async function readTemplate(responsePromise: Promise<Response>): Promise<DailyTaskTemplate> {
  const response = await responsePromise;

  if (!response.ok) {
    throw new DailyApiError(await getMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isDailyTaskTemplate(payload)) {
    throw new DailyApiError("本地服务返回了无法识别的日常模板。");
  }

  return payload;
}

export function fetchDayState(signal?: AbortSignal): Promise<DayState> {
  return readDayState(fetch("/api/days/state", { signal }));
}

export function extendDay(date: string): Promise<DayState> {
  return readDayState(
    fetch(`/api/days/${encodeURIComponent(date)}/extend`, { method: "POST" }),
  );
}

export function closeDay(date: string, input: DayCloseInput): Promise<DayState> {
  return readDayState(
    fetch(`/api/days/${encodeURIComponent(date)}/close`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export function undoDayClose(date: string): Promise<DayState> {
  return readDayState(
    fetch(`/api/days/${encodeURIComponent(date)}/undo`, { method: "POST" }),
  );
}

export async function completeDailyTask(id: string): Promise<Task> {
  const response = await fetch(`/api/daily-tasks/${encodeURIComponent(id)}/complete`, {
    method: "POST",
  });

  if (!response.ok) {
    throw new DailyApiError(await getMessage(response), response.status);
  }

  const payload: unknown = await response.json();

  if (!isTask(payload)) {
    throw new DailyApiError("本地服务返回了无法识别的日常任务。");
  }

  return payload;
}

export async function fetchDailyTemplates(signal?: AbortSignal): Promise<DailyTaskTemplateListResponse> {
  const response = await fetch("/api/daily-templates", { signal });

  if (!response.ok) {
    throw new DailyApiError(await getMessage(response));
  }

  const payload: unknown = await response.json();

  if (!isDailyTaskTemplateListResponse(payload)) {
    throw new DailyApiError("本地服务返回了无法识别的日常列表。");
  }

  return payload;
}

export function createDailyTemplate(input: DailyTaskTemplateCreateInput): Promise<DailyTaskTemplate> {
  return readTemplate(
    fetch("/api/daily-templates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export function updateDailyTemplate(
  id: string,
  input: DailyTaskTemplateUpdateInput,
): Promise<DailyTaskTemplate> {
  return readTemplate(
    fetch(`/api/daily-templates/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteDailyTemplate(id: string): Promise<void> {
  const response = await fetch(`/api/daily-templates/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new DailyApiError(await getMessage(response));
  }
}
