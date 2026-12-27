import { ArrowUpRight } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { DailyReview } from "@mainline/contracts";

import { GameIcon } from "../../components/GameIcon";
import { fetchReviews } from "./api";

export function NextStepFromReview({ date, plannedReviewDate, onPlan }: {
  date: string;
  plannedReviewDate?: string;
  onPlan(title: string, reviewDate: string): void;
}) {
  const [review, setReview] = useState<DailyReview>();

  useEffect(() => {
    const controller = new AbortController();

    void fetchReviews({ signal: controller.signal })
      .then(({ reviews }) => {
        if (!controller.signal.aborted) {
          setReview(reviews.find((item) => item.date < date && item.nextStep.trim()));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setReview(undefined);
        }
      });

    return () => controller.abort();
  }, [date]);

  if (!review || review.date >= date || review.nextStepPlannedAt || review.date === plannedReviewDate) return null;

  const title = review.nextStep.trim().replace(/\s+/g, " ").slice(0, 120).replace(/[\uD800-\uDBFF]$/u, "");

  return (
    <section aria-labelledby="review-next-step-heading" className="review-next-step">
      <div className="review-next-step__head">
        <h2 id="review-next-step-heading">
          <GameIcon name="radar-sweep" size={17} tone="gold" />
          上次复盘的下一步
        </h2>
        <span className="review-next-step__date">{review.date.slice(5)}</span>
      </div>
      <p className="review-next-step__quote">{review.nextStep}</p>
      <button className="text-button review-next-step__cta" onClick={() => onPlan(title, review.date)} type="button">
        安排为今日任务 <ArrowUpRight aria-hidden="true" size={16} />
      </button>
    </section>
  );
}
