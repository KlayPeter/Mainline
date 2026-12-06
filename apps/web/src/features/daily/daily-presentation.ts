import type { DailyAttribute, Task } from "@mainline/contracts";

const attributeLabels: Record<DailyAttribute, string> = {
  none: "不配属性",
  mood: "心情",
  health: "健康",
  technique_knowledge: "技术 · 知识型",
  technique_sport: "技术 · 运动型",
  technique_other: "技术 · 其他",
  knowledge: "知识",
};

export function getAttributeLabel(attribute: DailyAttribute): string {
  return attributeLabels[attribute];
}

export function formatClockTime(iso: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function getDailyMeta(task: Task): string[] {
  const meta: string[] = [];

  if (task.timeBlock !== "anytime") {
    const labels: Record<Task["timeBlock"], string> = {
      anytime: "任意时间",
      morning: "上午",
      afternoon: "下午",
      evening: "晚上",
    };
    meta.push(labels[task.timeBlock]);
  }

  if (task.attribute !== "none" && task.attributeAmount > 0) {
    meta.push(`${getAttributeLabel(task.attribute)} +${task.attributeAmount}`);
  }

  return meta;
}

export function getDailyProgress(tasks: Task[]): {
  total: number;
  completed: number;
  requiredTotal: number;
  requiredCompleted: number;
} {
  const required = tasks.filter((task) => task.dailyRequired);

  return {
    total: tasks.length,
    completed: tasks.filter((task) => task.status === "completed").length,
    requiredTotal: required.length,
    requiredCompleted: required.filter((task) => task.status === "completed").length,
  };
}
