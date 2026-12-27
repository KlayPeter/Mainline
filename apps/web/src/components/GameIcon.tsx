import type { CSSProperties } from "react";

export type GameIconName =
  | "calendar"
  | "chest"
  | "city-car"
  | "coffee-cup"
  | "coins"
  | "compass"
  | "crossed-swords"
  | "crowned-heart"
  | "crystal-shine"
  | "cube"
  | "dice-six-faces-six"
  | "flag-objective"
  | "gamepad"
  | "gear-hammer"
  | "laurel-crown"
  | "lightning-frequency"
  | "modern-city"
  | "moon"
  | "open-book"
  | "orbital"
  | "present"
  | "radar-sweep"
  | "save"
  | "scroll-unfurled"
  | "shield-reflect"
  | "sound-off"
  | "sound-on"
  | "stars-stack"
  | "sun"
  | "t-shirt"
  | "target-prize"
  | "treasure-map"
  | "trophy";

export type GameIconTone = "current" | "sunset" | "gold" | "cyan" | "emerald" | "rose";

interface GameIconProps {
  name: GameIconName;
  size?: number;
  tone?: GameIconTone;
  className?: string;
}

export function GameIcon({ name, size = 18, tone = "current", className = "" }: GameIconProps) {
  const iconUrl = `url("${import.meta.env.BASE_URL}game-assets/icons/${name}.svg")`;
  const style = {
    "--gi-size": `${size}px`,
    "--gi-url": iconUrl,
  } as CSSProperties;

  return (
    <span
      aria-hidden="true"
      className={`game-icon game-icon--${tone} ${className}`.trim()}
      style={style}
    />
  );
}
