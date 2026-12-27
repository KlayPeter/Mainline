import { Archive, ArrowCounterClockwise, LinkSimple, PencilSimple } from "@phosphor-icons/react";

import type { Goal } from "@mainline/contracts";

import { goalStatusLabels } from "./domains";

interface GoalMilestoneCardProps {
  goal: Goal;
  onArchive(goal: Goal): void;
  onEdit(goal: Goal): void;
  onSaveProgress(goal: Goal, input: HTMLInputElement): void;
}

export function GoalMilestoneCard({ goal, onArchive, onEdit, onSaveProgress }: GoalMilestoneCardProps) {
  return (
    <li className="goal-map-milestone">
      <div className="goal-map-milestone__title">
        <h3>{goal.title}</h3>
        <span data-status={goal.archivedAt ? "archived" : goal.status}>
          {goal.archivedAt ? "已归档" : goalStatusLabels[goal.status]}
        </span>
      </div>
      {goal.definition ? <p className="goal-map-milestone__definition">{goal.definition}</p> : null}
      <div className="goal-map-milestone__layout">
        <div>
          <div className="goal-map-milestone__progress">
            <div className="goal-map-milestone__measure">
              <span>{goal.currentValue} / {goal.targetValue} {goal.metric}</span>
              <progress aria-label={`${goal.title}进度`} max={goal.targetValue} value={goal.currentValue} />
            </div>
            {goal.status === "active" && !goal.archivedAt ? (
              <input
                aria-label={`更新${goal.title}进度`}
                defaultValue={goal.currentValue}
                key={goal.currentValue}
                max={1_000_000}
                min={0}
                onBlur={(event) => onSaveProgress(goal, event.currentTarget)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                type="number"
              />
            ) : null}
          </div>
          <div className="goal-map-milestone__details">
            {goal.linkedTaskCount > 0 ? <span><LinkSimple aria-hidden="true" size={13} /> {goal.linkedTaskCount} 项任务</span> : null}
            {goal.targetDate ? <time dateTime={goal.targetDate}>期限 {goal.targetDate}</time> : null}
          </div>
        </div>
        <div className="goal-map-milestone__actions">
          {!goal.archivedAt ? (
            <button aria-label={`编辑${goal.title}`} className="text-button" onClick={() => onEdit(goal)} type="button">
              <PencilSimple aria-hidden="true" size={16} /> 编辑
            </button>
          ) : null}
          <button
            aria-label={`${goal.archivedAt ? "恢复" : "归档"}${goal.title}`}
            className="text-button"
            onClick={() => onArchive(goal)}
            type="button"
          >
            {goal.archivedAt
              ? <><ArrowCounterClockwise aria-hidden="true" size={16} /> 恢复</>
              : <><Archive aria-hidden="true" size={16} /> 归档</>}
          </button>
        </div>
      </div>
    </li>
  );
}
