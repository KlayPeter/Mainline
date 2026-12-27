import type { MissionToastPayload } from "../../components/MissionToast";

const STATS_CHANGED_EVENT = "mainline:stats-changed";
const MISSION_TOAST_EVENT = "mainline:mission-toast";

let toastSequence = 1;

export function emitStatsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(STATS_CHANGED_EVENT));
}

export function subscribeStatsChanged(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(STATS_CHANGED_EVENT, listener);
  return () => window.removeEventListener(STATS_CHANGED_EVENT, listener);
}

export function emitMissionToast(payload: Omit<MissionToastPayload, "id">): void {
  if (typeof window === "undefined") return;
  const detail: MissionToastPayload = { ...payload, id: toastSequence++ };
  window.dispatchEvent(new CustomEvent<MissionToastPayload>(MISSION_TOAST_EVENT, { detail }));
}

export function subscribeMissionToast(listener: (payload: MissionToastPayload) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<MissionToastPayload>;
    if (custom.detail) {
      listener(custom.detail);
    }
  };
  window.addEventListener(MISSION_TOAST_EVENT, handler);
  return () => window.removeEventListener(MISSION_TOAST_EVENT, handler);
}
