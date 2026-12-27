import { useCallback, type CSSProperties, type MouseEvent } from "react";

interface TiltHandlers {
  onMouseMove(event: MouseEvent<HTMLElement>): void;
  onMouseLeave(event: MouseEvent<HTMLElement>): void;
  style: CSSProperties;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useTilt3D(maxDeg = 2.6): TiltHandlers {
  const onMouseMove = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (prefersReducedMotion()) return;
      const el = event.currentTarget;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      el.style.setProperty("--tilt-ry", `${(nx * maxDeg * 2).toFixed(2)}deg`);
      el.style.setProperty("--tilt-rx", `${(-ny * maxDeg * 2).toFixed(2)}deg`);
      el.style.setProperty("--glare-x", `${Math.round((nx + 0.5) * 100)}%`);
      el.style.setProperty("--glare-y", `${Math.round((ny + 0.5) * 100)}%`);
    },
    [maxDeg],
  );

  const onMouseLeave = useCallback((event: MouseEvent<HTMLElement>) => {
    const el = event.currentTarget;
    el.style.setProperty("--tilt-ry", "0deg");
    el.style.setProperty("--tilt-rx", "0deg");
    el.style.setProperty("--glare-x", "50%");
    el.style.setProperty("--glare-y", "25%");
  }, []);

  return {
    onMouseMove,
    onMouseLeave,
    style: {
      "--tilt-rx": "0deg",
      "--tilt-ry": "0deg",
      "--glare-x": "50%",
      "--glare-y": "25%",
    } as CSSProperties,
  };
}
