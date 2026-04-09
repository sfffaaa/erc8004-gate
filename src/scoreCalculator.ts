export interface FeedbackItem {
  value?: number;
  isRevoked?: boolean;
}

export function calculateScore(feedbacks: FeedbackItem[]): number {
  const active = feedbacks.filter((f) => !f.isRevoked && f.value !== undefined);
  if (active.length === 0) return 0;

  const avg = active.reduce((sum, f) => sum + (f.value ?? 0), 0) / active.length;
  return Math.min(100, Math.max(0, Math.round(((avg + 128) / 255) * 100)));
}
