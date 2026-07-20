import { getTodayMysterySet, rosaryContent } from "../content/rosaryContent";
import { traditionalMysterySetIds } from "../lib/rosarySelection";
import type { PracticeRange } from "../lib/rosarySequence";

type PreparationRangeDetailsProps = {
  readonly range: PracticeRange;
  readonly mysterySetId: string;
  readonly mysteryId: string;
  readonly prayerId: string;
  readonly onMysterySetChange: (id: string) => void;
  readonly onMysteryChange: (id: string) => void;
  readonly onPrayerChange: (id: string) => void;
};

const todayMysterySet = getTodayMysterySet(new Date());

export function PreparationRangeDetails({
  range,
  mysterySetId,
  mysteryId,
  prayerId,
  onMysterySetChange,
  onMysteryChange,
  onPrayerChange,
}: PreparationRangeDetailsProps) {
  const mysterySet =
    rosaryContent.mysterySets.find((candidate) => candidate.id === mysterySetId) ??
    todayMysterySet;

  if (range === "prayer") {
    return (
      <div className="progressive-choice">
        <div className="choice-group">
          <p>기도 선택</p>
          <div className="decade-options prayer-options">
            {rosaryContent.prayers.map((prayer) => (
              <button
                className={prayer.id === prayerId ? "is-selected" : ""}
                key={prayer.id}
                onClick={() => onPrayerChange(prayer.id)}
                type="button"
              >
                <strong>{prayer.title.ko}</strong>
                <small>{prayer.title.la}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (range === "today") {
    return (
      <div className="today-detail">
        <p className="latin-kicker">{todayMysterySet.title.la}</p>
        <h3>{todayMysterySet.title.ko}</h3>
        <ol className="compact-decade-list">
          {todayMysterySet.mysteries.map((mystery) => (
            <li key={mystery.id}>
              <span>{mystery.decade}</span>
              <p>
                {mystery.title.ko}
                <small>{mystery.title.la}</small>
              </p>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (range === "fifteen" || range === "twenty") {
    const includedSets = rosaryContent.mysterySets.filter(
      (candidate) =>
        range === "twenty" || traditionalMysterySetIds.includes(candidate.id),
    );

    return (
      <div className="included-mysteries">
        {includedSets.map((candidate, index) => (
          <div key={candidate.id}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <p>
              <strong>{candidate.title.ko}</strong>
              <small>{candidate.title.la}</small>
            </p>
            <b>{candidate.mysteries.length}단</b>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="progressive-choice">
      <div className="choice-group">
        <p>신비 선택</p>
        <div className="mystery-set-options">
          {rosaryContent.mysterySets.map((candidate) => (
            <button
              className={candidate.id === mysterySetId ? "is-selected" : ""}
              key={candidate.id}
              onClick={() => onMysterySetChange(candidate.id)}
              type="button"
            >
              <strong>{candidate.title.ko}</strong>
              <span>{candidate.title.la}</span>
            </button>
          ))}
        </div>
      </div>

      {range === "decade" ? (
        <div className="choice-group">
          <p>단 선택</p>
          <div className="decade-options">
            {mysterySet.mysteries.map((mystery) => (
              <button
                className={mystery.id === mysteryId ? "is-selected" : ""}
                key={mystery.id}
                onClick={() => onMysteryChange(mystery.id)}
                type="button"
              >
                <span>{mystery.decade}단</span>
                <strong>{mystery.title.ko}</strong>
                <small>{mystery.title.la}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
