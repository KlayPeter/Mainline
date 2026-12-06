export function getMoodLabel(mood: number): string {
  if (mood <= 20) {
    return "很糟";
  }

  if (mood <= 40) {
    return "低落";
  }

  if (mood <= 60) {
    return "平稳";
  }

  if (mood <= 80) {
    return "不错";
  }

  return "很好";
}

export function getMoodTone(mood: number): "low" | "steady" | "good" {
  if (mood <= 40) {
    return "low";
  }

  if (mood <= 60) {
    return "steady";
  }

  return "good";
}
