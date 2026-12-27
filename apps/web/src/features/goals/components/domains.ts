import { BookOpen, Briefcase, Heart, Sparkle, Sun } from "@phosphor-icons/react";

import type { Goal } from "@mainline/contracts";

export const goalDomains = {
  career: { label: "职业", icon: Briefcase },
  learning: { label: "学习", icon: BookOpen },
  creation: { label: "创作", icon: Sparkle },
  health: { label: "健康", icon: Heart },
  life: { label: "生活", icon: Sun },
};

export const goalStatusLabels: Record<Goal["status"], string> = {
  active: "进行中",
  achieved: "已达成",
  paused: "已暂停",
  abandoned: "已放弃",
};
