import { CaretLeft, CaretRight } from "@phosphor-icons/react";

import { formatTaskDate } from "../task-presentation";

export function shiftDate(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00`);
  shifted.setDate(shifted.getDate() + days);
  const year = shifted.getFullYear();
  const month = String(shifted.getMonth() + 1).padStart(2, "0");
  const day = String(shifted.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

interface DateSwitcherProps {
  selectedDate: string;
  onChange(date: string): void;
}

export function DateSwitcher({ selectedDate, onChange }: DateSwitcherProps) {
  return (
    <div className="date-switcher today-log__date">
      <button
        aria-label="查看前一天"
        className="small-icon-action"
        onClick={() => onChange(shiftDate(selectedDate, -1))}
        type="button"
      >
        <CaretLeft size={16} />
      </button>
      <label>
        <span>{formatTaskDate(selectedDate)}</span>
        <input
          aria-label="查看日期"
          onChange={(event) => event.target.value && onChange(event.target.value)}
          type="date"
          value={selectedDate}
        />
      </label>
      <button
        aria-label="查看后一天"
        className="small-icon-action"
        onClick={() => onChange(shiftDate(selectedDate, 1))}
        type="button"
      >
        <CaretRight size={16} />
      </button>
    </div>
  );
}
