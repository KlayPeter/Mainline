import { Notebook, Plus } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { DailyReview, DailyReviewInput } from "@mainline/contracts";

import { fetchDayState } from "../daily/api";
import { useDialogFocus } from "../daily/use-dialog-focus";
import { fetchReviews, ReviewApiError, saveReview } from "./api";

function ReviewForm({
  date,
  savedReview,
  onCancel,
  onSaved,
}: {
  date: string;
  savedReview?: DailyReview;
  onCancel(): void;
  onSaved(review: DailyReview): void;
}) {
  const ref = useDialogFocus<HTMLElement>();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(form: HTMLFormElement) {
    if (isSaving) return;

    const fields = new FormData(form);
    const input: DailyReviewInput = {
      progress: String(fields.get("progress")),
      obstacles: String(fields.get("obstacles")),
      nextStep: String(fields.get("nextStep")),
      keepAsMemory: fields.get("keepAsMemory") === "on",
    };
    setIsSaving(true);
    setError(null);

    try {
      onSaved(await saveReview(date, input));
    } catch (caughtError) {
      setError(caughtError instanceof ReviewApiError ? caughtError.message : "复盘没有保存成功。");
      setIsSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="review-form-heading"
      aria-modal="true"
      className="composer-backdrop"
      onKeyDown={(event) => { if (event.key === "Escape" && !isSaving) onCancel(); }}
      ref={ref}
      role="dialog"
      tabIndex={-1}
    >
      <form
        className="task-composer task-form"
        onSubmit={(event) => { event.preventDefault(); void submit(event.currentTarget); }}
      >
        <header className="composer-header">
          <div>
            <p className="section-kicker">今日复盘 · <time dateTime={date}>{date}</time></p>
            <h2 id="review-form-heading">把今天留下来</h2>
          </div>
          <Notebook aria-hidden="true" size={22} />
        </header>
        <label className="form-field">
          <span>有什么进展</span>
          <textarea defaultValue={savedReview?.progress} maxLength={1500} name="progress" rows={3} />
        </label>
        <label className="form-field">
          <span>什么阻碍了你</span>
          <textarea defaultValue={savedReview?.obstacles} maxLength={1500} name="obstacles" rows={3} />
        </label>
        <label className="form-field">
          <span>明天最小的一步</span>
          <textarea defaultValue={savedReview?.nextStep} maxLength={1500} name="nextStep" rows={3} />
        </label>
        <label className="memory-check">
          <input defaultChecked={savedReview?.keepAsMemory} name="keepAsMemory" type="checkbox" />
          这条值得作为长期记忆保留
        </label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <footer className="composer-actions">
          <button className="text-button" disabled={isSaving} onClick={onCancel} type="button">取消</button>
          <button className="primary-button" disabled={isSaving} type="submit">
            {isSaving ? "保存中…" : "保存复盘"}
          </button>
        </footer>
      </form>
    </section>
  );
}

export function ReviewPanel({ date }: { date?: string }) {
  const [reviews, setReviews] = useState<DailyReview[]>([]);
  const [draft, setDraft] = useState<{ date: string; savedReview?: DailyReview }>();
  const [isOpening, setIsOpening] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchReviews({ signal: controller.signal })
      .then(({ reviews: savedReviews }) => {
        if (!controller.signal.aborted) {
          setReviews((current) =>
            [...current, ...savedReviews.filter((saved) => !current.some((review) => review.date === saved.date))]
              .sort((first, second) => second.date.localeCompare(first.date)),
          );
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("复盘暂时无法读取。");
        }
      });
    return () => controller.abort();
  }, []);

  async function openReview() {
    if (isOpening) return;

    setIsOpening(true);
    setIsSaved(false);
    setError(null);
    try {
      const reviewDate = date ?? (await fetchDayState()).date;
      const { reviews: [savedReview] } = await fetchReviews({ date: reviewDate });
      setDraft({ date: reviewDate, savedReview });
    } catch {
      setError("暂时无法读取今天的复盘，请重试。");
    } finally {
      setIsOpening(false);
    }
  }

  function updateReview(saved: DailyReview) {
    setReviews((previous) =>
      [saved, ...previous.filter((review) => review.date !== saved.date)]
        .sort((first, second) => second.date.localeCompare(first.date)),
    );
    setDraft(undefined);
    setIsSaved(true);
  }

  const memories = reviews.filter((review) => review.keepAsMemory).slice(0, 3);

  return (
    <section aria-labelledby="reviews-heading" className="task-section review-panel">
      <div className="section-heading">
        <h2 id="reviews-heading">留一段复盘</h2>
        <button aria-disabled={isOpening} className="text-button" onClick={() => void openReview()} type="button">
          <Plus aria-hidden="true" size={16} />
          {isOpening ? "正在读取复盘…" : "今天写一下"}
        </button>
      </div>
      <p className="task-state">记录今天的进展、阻碍和明天的一步。</p>
      {memories.length ? (
        <div className="memory-list">
          {memories.map((review) => (
            <article key={review.date}>
              <span>{review.date} · 长期记忆</span>
              <p>{review.nextStep || review.progress || review.obstacles}</p>
            </article>
          ))}
        </div>
      ) : null}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div role="status">{isSaved ? <p className="task-feedback">复盘已保存。</p> : null}</div>
      {draft ? (
        <ReviewForm {...draft} onCancel={() => setDraft(undefined)} onSaved={updateReview} />
      ) : null}
    </section>
  );
}
