import type { TaskPenaltyKind } from "@mainline/contracts";

import { getPenaltyKindLabel } from "../task-presentation";

const penaltyKindOptions: TaskPenaltyKind[] = ["none", "money", "physical", "custom"];

interface TaskCommitmentFieldsProps {
  penaltyAmount: string;
  penaltyDetail: string;
  penaltyKind: TaskPenaltyKind;
  rewardTitle: string;
  onPenaltyAmountChange(value: string): void;
  onPenaltyDetailChange(value: string): void;
  onPenaltyKindChange(value: TaskPenaltyKind): void;
  onRewardTitleChange(value: string): void;
}

export function TaskCommitmentFields({
  penaltyAmount,
  penaltyDetail,
  penaltyKind,
  rewardTitle,
  onPenaltyAmountChange,
  onPenaltyDetailChange,
  onPenaltyKindChange,
  onRewardTitleChange,
}: TaskCommitmentFieldsProps) {
  return (
    <details className="commitment-settings">
      <summary>给自己一点回报和约束（可选）</summary>
      <div className="commitment-settings__content">
        <label className="form-field">
          <span>额外奖励</span>
          <input
            maxLength={120}
            onChange={(event) => onRewardTitleChange(event.target.value)}
            placeholder="例如：批准玩游戏 2 小时"
            value={rewardTitle}
          />
        </label>
        <label className="form-field">
          <span>未完成时</span>
          <select
            onChange={(event) => onPenaltyKindChange(event.target.value as TaskPenaltyKind)}
            value={penaltyKind}
          >
            {penaltyKindOptions.map((option) => (
              <option key={option} value={option}>
                {getPenaltyKindLabel(option)}
              </option>
            ))}
          </select>
        </label>
        {penaltyKind !== "none" ? (
          <>
            <label className="form-field">
              <span>兑现方式</span>
              <input
                maxLength={300}
                onChange={(event) => onPenaltyDetailChange(event.target.value)}
                placeholder={penaltyKind === "money" ? "例如：转给爸妈或朋友" : "例如：完成 30 个俯卧撑"}
                required
                value={penaltyDetail}
              />
            </label>
            {penaltyKind === "money" ? (
              <label className="form-field">
                <span>金额（元）</span>
                <input
                  max={100000}
                  min={1}
                  onChange={(event) => onPenaltyAmountChange(event.target.value)}
                  required
                  type="number"
                  value={penaltyAmount}
                />
              </label>
            ) : null}
            <p className="commitment-settings__notice">
              若你主动结算为未完成，系统会记录一条 24 小时内待兑现的承诺。
            </p>
          </>
        ) : null}
      </div>
    </details>
  );
}
