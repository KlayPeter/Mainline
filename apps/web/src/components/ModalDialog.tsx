import type { KeyboardEvent, ReactNode } from "react";

import { useDialogFocus } from "./use-dialog-focus";

interface ModalDialogProps {
  ariaDescribedBy?: string;
  ariaLabelledBy: string;
  backdropClassName?: string;
  busy?: boolean;
  children: ReactNode;
  closeOnBackdropClick?: boolean;
  dialogClassName?: string;
  onClose(): void;
}

export function ModalDialog({
  ariaDescribedBy,
  ariaLabelledBy,
  backdropClassName = "composer-backdrop",
  busy = false,
  children,
  closeOnBackdropClick = false,
  dialogClassName = "task-composer",
  onClose,
}: ModalDialogProps) {
  const dialogRef = useDialogFocus<HTMLElement>();

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && !busy) {
      event.stopPropagation();
      onClose();
    }
  }

  return (
    <div
      className={backdropClassName}
      onMouseDown={(event) => {
        if (closeOnBackdropClick && event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
      role="presentation"
    >
      <section
        aria-describedby={ariaDescribedBy}
        aria-labelledby={ariaLabelledBy}
        aria-modal="true"
        className={dialogClassName}
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        {children}
      </section>
    </div>
  );
}
