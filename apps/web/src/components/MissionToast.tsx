import { useCallback, useEffect, useState } from "react";

import { subscribeMissionToast } from "../features/shell/hud-events";
import { GameIcon, type GameIconName } from "./GameIcon";

export interface MissionToastPayload {
  id: number;
  badge: string;
  title: string;
  subtitle?: string;
  icon: GameIconName;
  tone: "sunset" | "cyan" | "emerald";
}

interface MissionToastProps {
  toast: MissionToastPayload | null;
  onDismiss(): void;
}

export function MissionToast({ toast, onDismiss }: MissionToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 2500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div aria-live="polite" className={`mission-toast mission-toast--${toast.tone}`} role="status">
      <div className="mission-toast__icon">
        <GameIcon name={toast.icon} size={26} tone={toast.tone} />
      </div>
      <div className="mission-toast__copy">
        <span className="mission-toast__badge">{toast.badge}</span>
        <strong className="mission-toast__title">{toast.title}</strong>
        {toast.subtitle ? <span className="mission-toast__sub">{toast.subtitle}</span> : null}
      </div>
    </div>
  );
}

export function MissionToastHost() {
  const [toast, setToast] = useState<MissionToastPayload | null>(null);
  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => subscribeMissionToast(setToast), []);

  return <MissionToast onDismiss={dismiss} toast={toast} />;
}
