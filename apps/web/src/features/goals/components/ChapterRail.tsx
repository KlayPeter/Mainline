import { Archive, CaretRight } from "@phosphor-icons/react";
import type { RefObject } from "react";

import type { ChapterWithGoals } from "@mainline/contracts";

import { goalDomains } from "./domains";

interface ChapterRailProps {
  archivedGoals: number;
  archiveFilterRef: RefObject<HTMLButtonElement | null>;
  currentFilterRef: RefObject<HTMLButtonElement | null>;
  selected: ChapterWithGoals | undefined;
  showArchived: boolean;
  visibleChapters: ChapterWithGoals[];
  onSelectChapter(chapterId: string): void;
  onShowArchivedChange(showArchived: boolean): void;
}

export function ChapterRail({
  archivedGoals,
  archiveFilterRef,
  currentFilterRef,
  selected,
  showArchived,
  visibleChapters,
  onSelectChapter,
  onShowArchivedChange,
}: ChapterRailProps) {
  return (
    <aside aria-label="选择章节和目标范围" className="goal-map-rail">
      <div aria-label="目标列表" className="goal-map-filters" role="group">
        <button
          aria-pressed={!showArchived}
          className="text-button"
          onClick={() => onShowArchivedChange(false)}
          ref={currentFilterRef}
          type="button"
        >
          当前目标
        </button>
        <button
          aria-pressed={showArchived}
          className="text-button"
          onClick={() => onShowArchivedChange(true)}
          ref={archiveFilterRef}
          type="button"
        >
          <Archive aria-hidden="true" size={16} /> 归档（{archivedGoals}）
        </button>
      </div>
      {selected ? (
        <>
          <div aria-label="章节" className="goal-map-chapter-list" role="group">
            {visibleChapters.map((chapter) => {
              const { icon: DomainIcon, label } = goalDomains[chapter.domain];
              return (
                <button
                  aria-pressed={selected.id === chapter.id}
                  className="goal-map-chapter-link"
                  key={chapter.id}
                  onClick={() => onSelectChapter(chapter.id)}
                  type="button"
                >
                  <DomainIcon aria-hidden="true" size={21} />
                  <span>
                    <strong>{chapter.title}</strong>
                    <small>{label} · {chapter.goals.length} 项目标</small>
                  </span>
                  <CaretRight aria-hidden="true" className="goal-map-chapter-link__caret" size={14} />
                </button>
              );
            })}
          </div>
          <label className="goal-map-chapter-picker">
            <span>章节</span>
            <select onChange={(event) => onSelectChapter(event.currentTarget.value)} value={selected.id}>
              {visibleChapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>{chapter.title}</option>
              ))}
            </select>
          </label>
        </>
      ) : null}
    </aside>
  );
}
