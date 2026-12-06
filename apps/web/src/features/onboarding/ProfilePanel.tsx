import { PencilSimple, Plus } from "@phosphor-icons/react";

import { useOnboardingProfile } from "./OnboardingContext";

export function ProfilePanel({ onEdit }: { onEdit: () => void }) {
  const { profile } = useOnboardingProfile();

  if (!profile) {
    return null;
  }

  const isComplete = profile.completed;

  return (
    <section aria-labelledby="profile-heading" className="task-section profile-panel">
      <div className="section-heading">
        <h2 id="profile-heading">{isComplete ? "我的现在" : "补上你的现在"}</h2>
        <span>{isComplete ? "本机保存" : "可以稍后"}</span>
      </div>
      <strong>{isComplete ? profile.lifeStateTitle : "先认识你所在的阶段"}</strong>
      <p>
        {isComplete
          ? profile.lifeStateDescription || "你可以随时补充这段人生的描述。"
          : "不填也能先直接用。想补的时候，再花两分钟写下来。"}
      </p>
      <button className="text-button" onClick={onEdit} type="button">
        {isComplete ? <PencilSimple aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={16} />}
        {isComplete ? "调整资料" : "开始填写"}
      </button>
    </section>
  );
}
