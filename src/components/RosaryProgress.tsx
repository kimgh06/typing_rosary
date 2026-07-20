import type { PracticeUnit } from "../lib/rosarySequence";

type BeadState = "complete" | "current" | "remaining";

type ProgressUnit = Pick<PracticeUnit, "id" | "kind" | "decade" | "mysterySetTitleKo">;

type RosaryProgressProps = {
  units: readonly ProgressUnit[];
  current: number;
  label: string;
  compact?: boolean;
  legend?: boolean;
};

type BeadGroup = {
  readonly key: string;
  readonly label: string;
  readonly units: { readonly unit: ProgressUnit; readonly index: number }[];
};

function groupUnits(units: readonly ProgressUnit[]): readonly BeadGroup[] {
  const mysterySetCount = new Set(
    units.map((unit) => unit.mysterySetTitleKo).filter(Boolean),
  ).size;
  const groups: BeadGroup[] = [];
  const hasDecade = units.some((unit) => unit.decade !== undefined);
  let sawDecade = false;

  units.forEach((unit, index) => {
    const isDecade = unit.decade !== undefined;
    sawDecade = sawDecade || isDecade;
    const key = isDecade
      ? `${unit.mysterySetTitleKo ?? ""}-${unit.decade}`
      : sawDecade
        ? "closing"
        : "opening";
    const previous = groups.at(-1);

    if (previous?.key === key) {
      previous.units.push({ unit, index });
      return;
    }

    const label = isDecade
      ? mysterySetCount > 1
        ? `${unit.mysterySetTitleKo?.replace("의 신비", "")} ${unit.decade}`
        : `${unit.decade}단`
      : sawDecade
        ? "마침"
        : hasDecade
          ? "시작"
          : "기도문";
    groups.push({ key, label, units: [{ unit, index }] });
  });

  return groups;
}

function getBeadState(index: number, current: number): BeadState {
  if (index < current) {
    return "complete";
  }

  if (index === current) {
    return "current";
  }

  return "remaining";
}

export function RosaryProgress({
  units,
  current,
  label,
  compact = false,
  legend = false,
}: RosaryProgressProps) {
  const visiblePosition = units.length === 0 ? 0 : Math.min(current + 1, units.length);

  return (
    <section
      aria-valuemax={units.length}
      aria-valuemin={0}
      aria-valuenow={visiblePosition}
      aria-valuetext={`${units.length}개 중 ${visiblePosition}개 진행`}
      className={`rosary-progress ${compact ? "rosary-progress-compact" : ""}`}
      role="progressbar"
      aria-label={label}
    >
      <div className="progress-header">
        <span>{label}</span>
        <strong>
          {visiblePosition} / {units.length}
        </strong>
      </div>
      <div aria-hidden="true" className="bead-groups">
        {groupUnits(units).map((group) => (
          <ol className="bead-row" key={group.key}>
            <li className="bead-row-label">{group.label}</li>
            {group.units.map(({ unit, index }) => (
              <li
                className={`bead bead-${unit.kind} bead-${getBeadState(index, current)}`}
                key={unit.id}
              />
            ))}
          </ol>
        ))}
      </div>
      {legend ? (
        <ul className="bead-legend">
          <li>
            <span className="bead bead-opening" /> 사도신경
          </li>
          <li>
            <span className="bead bead-announcement" /> 신비 묵상
          </li>
          <li>
            <span className="bead bead-large" /> 주님의 기도
          </li>
          <li>
            <span className="bead" /> 성모송
          </li>
          <li>
            <span className="bead bead-doxology" /> 영광송
          </li>
          <li>
            <span className="bead bead-intercession" /> 구원을 비는 기도
          </li>
          <li>
            <span className="bead bead-closing" /> 성모 찬송
          </li>
        </ul>
      ) : null}
    </section>
  );
}
