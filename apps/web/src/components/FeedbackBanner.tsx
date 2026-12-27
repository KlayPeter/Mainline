interface FeedbackBannerProps {
  message: string | null;
  tone?: "status" | "error";
}

export function FeedbackBanner({ message, tone = "status" }: FeedbackBannerProps) {
  if (!message) {
    return null;
  }

  if (tone === "error") {
    return (
      <p className="form-error" role="alert">
        {message}
      </p>
    );
  }

  return (
    <p className="task-feedback" role="status">
      {message}
    </p>
  );
}
