import { Check } from "@phosphor-icons/react";
import { lazy, Suspense, useState, type ReactNode } from "react";

import type { AvatarOutfit, Task } from "@mainline/contracts";

import { GameIcon } from "../../components/GameIcon";
import { OnboardingApiError } from "../onboarding/api";
import { useOnboardingProfile } from "../onboarding/OnboardingContext";
import "./avatar.css";

const PortraitEditor = lazy(() => import("./PortraitEditor"));

export type AvatarPose = "idle" | "focus" | "complete" | "rest";

const poseLabels: Record<AvatarPose, string> = {
  idle: "待机",
  focus: "专注中",
  complete: "完成行动",
  rest: "休息中",
};

const outfits = [
  { id: "black", label: "黑色夹克" },
  { id: "orange", label: "橙色卫衣" },
] as const;

export function getAvatarPose(tasks: Task[], closed: boolean): AvatarPose {
  if (closed) return "rest";
  if (tasks.some(({ status }) => status === "in_progress")) return "focus";
  if (tasks.some(({ status }) => status === "paused" || status === "interrupted")) return "rest";
  if (tasks.some(({ status }) => status === "completed")) return "complete";
  return "idle";
}

interface AvatarProps {
  outfit: AvatarOutfit;
  image?: string | null;
  pose: AvatarPose;
}

export function Avatar({ outfit, pose, image }: AvatarProps) {
  const [failed, setFailed] = useState<string>();
  const custom = image && image !== failed;
  return (
    <figure className="player-avatar" data-pose={pose}>
      <img
        alt=""
        decoding="async"
        height={256}
        src={custom ? image : `${import.meta.env.BASE_URL}avatar/${outfit}-${pose}.webp`}
        onError={custom ? () => setFailed(image) : undefined}
        width={256}
      />
      <figcaption><span role="status">{poseLabels[pose]}</span></figcaption>
    </figure>
  );
}

export function AvatarProfile({ pose, children }: { pose: AvatarPose; children: ReactNode }) {
  const { profile, saveAvatarOutfit } = useOnboardingProfile();
  const selectedOutfit = profile?.avatarOutfit ?? "black";
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function selectOutfit(outfit: AvatarOutfit) {
    if (saving || outfit === selectedOutfit) return;

    setSaving(true);
    setMessage("正在保存穿搭…");
    try {
      await saveAvatarOutfit(outfit);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof OnboardingApiError ? error.message : "穿搭没有保存成功，请重试。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="avatar-heading" className="avatar-profile">
      <div className="avatar-profile__portrait">
        <Avatar image={profile?.avatarImage} outfit={selectedOutfit} pose={pose} />
      </div>
      <div className="avatar-profile__controls">
        <h2 id="avatar-heading">我的角色</h2>
        {profile?.lifeStateTitle ? <p className="avatar-profile__phase">{profile.lifeStateTitle}</p> : null}
        <Suspense fallback={null}><PortraitEditor disabled={saving} /></Suspense>
        {!profile?.avatarImage && (
          <fieldset className="avatar-wardrobe">
            <legend>换装</legend>
            {outfits.map(({ id, label }) => (
              <button
                aria-disabled={saving}
                aria-pressed={selectedOutfit === id}
                data-outfit={id}
                key={id}
                onClick={() => void selectOutfit(id)}
                type="button"
              >
                <GameIcon name="t-shirt" size={16} tone={id === "orange" ? "sunset" : "cyan"} />
                {label}
                {selectedOutfit === id ? <Check aria-hidden="true" className="avatar-wardrobe__picked" size={14} weight="bold" /> : null}
              </button>
            ))}
          </fieldset>
        )}
        {children}
        <p aria-live="polite" className="avatar-profile__feedback">{message}</p>
      </div>
    </section>
  );
}
