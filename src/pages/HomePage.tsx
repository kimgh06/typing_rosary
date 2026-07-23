import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { PreparationRangeDetails } from "../components/PreparationRangeDetails";
import { RosaryProgress } from "../components/RosaryProgress";
import { ShareButton } from "../components/ShareButton";
import { getTodayMysterySet, rosaryContent } from "../content/rosaryContent";
import { defaultPrayerId } from "../lib/rosarySelection";
import {
  buildPracticeSequence,
  getPracticeHref,
  type PracticeRange,
  type PracticeSelection,
} from "../lib/rosarySequence";
import { readActiveSession, readCompletedSessions } from "../lib/sessionStorage";

const rangeOptions = [
  { id: "today", label: "오늘", detail: "요일의 신비" },
  { id: "single-mystery", label: "신비", detail: "5단" },
  { id: "decade", label: "한 단", detail: "1단" },
  { id: "fifteen", label: "15단", detail: "전통 묵주" },
  { id: "twenty", label: "20단", detail: "전체 묵주" },
  { id: "prayer", label: "기도문", detail: "낱개 연습" },
] as const satisfies readonly {
  readonly id: PracticeRange;
  readonly label: string;
  readonly detail: string;
}[];

const todayMysterySet = getTodayMysterySet(new Date());

const rangeIds = rangeOptions.map((option) => option.id);

function isRange(value: string | null): value is PracticeRange {
  return value !== null && (rangeIds as readonly string[]).includes(value);
}

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeSession] = useState(() => readActiveSession(window.localStorage));
  const [completedSessions] = useState(() =>
    readCompletedSessions(window.localStorage),
  );
  // 선택 상태는 쿼리스트링에서 초기화해 새로고침에도 유지한다.
  const [range, setRange] = useState<PracticeRange>(() => {
    const value = searchParams.get("range");
    return isRange(value) ? value : "today";
  });
  const [mysterySetId, setMysterySetId] = useState(
    () => searchParams.get("mysterySet") ?? todayMysterySet.id,
  );
  const [mysteryId, setMysteryId] = useState(
    () => searchParams.get("mystery") ?? todayMysterySet.mysteries[0]?.id ?? "",
  );
  const [prayerId, setPrayerId] = useState(
    () => searchParams.get("prayer") ?? defaultPrayerId,
  );
  const selection = useMemo<PracticeSelection>(() => {
    switch (range) {
      case "today":
        return { range, mysterySetId: todayMysterySet.id };
      case "single-mystery":
        return { range, mysterySetId };
      case "decade":
        return { range, mysterySetId, mysteryId };
      case "fifteen":
      case "twenty":
        return { range };
      case "prayer":
        return { range, prayerId };
    }
  }, [mysteryId, mysterySetId, prayerId, range]);
  const sequence = useMemo(
    () => buildPracticeSequence(rosaryContent, selection),
    [selection],
  );

  // 선택이 바뀔 때마다 쿼리스트링에 반영(히스토리 오염 방지로 replace).
  useEffect(() => {
    setSearchParams(
      { range, mysterySet: mysterySetId, mystery: mysteryId, prayer: prayerId },
      { replace: true },
    );
  }, [range, mysterySetId, mysteryId, prayerId, setSearchParams]);
  const resumedSequence = useMemo(
    () =>
      activeSession === undefined
        ? undefined
        : buildPracticeSequence(rosaryContent, activeSession.selection),
    [activeSession],
  );

  function selectMysterySet(nextMysterySetId: string): void {
    const nextSet = rosaryContent.mysterySets.find(
      (candidate) => candidate.id === nextMysterySetId,
    );

    setMysterySetId(nextMysterySetId);
    setMysteryId(nextSet?.mysteries[0]?.id ?? "");
  }

  return (
    <div className="app-page preparation-page">
      <header className="app-header">
        <Link className="wordmark" to="/" aria-label="묵주기도 연습 시작 화면">
          <span className="wordmark-mark" aria-hidden="true" />
          <span>
            묵주기도 연습
            <small>Sanctum Rosarium</small>
          </span>
        </Link>
        <Link className="header-link" to="/history">
          기록 확인하기
          {completedSessions.length === 0 ? "" : ` · ${completedSessions.length}회`}
        </Link>
      </header>

      <main className="preparation-main">
        {activeSession === undefined || resumedSequence === undefined ? null : (
          <section className="resume-strip" aria-label="저장된 연습">
            <div>
              <p className="eyebrow">저장된 연습</p>
              <strong>{resumedSequence.label}</strong>
              <span>
                기도 단위{" "}
                {Math.min(activeSession.unitIndex + 1, resumedSequence.units.length)} /{" "}
                {resumedSequence.units.length}
              </span>
            </div>
            <Link to={getPracticeHref(activeSession.selection)}>이어하기</Link>
          </section>
        )}

        <div className="preparation-workspace">
          <section className="range-selector" aria-labelledby="range-heading">
            <div className="section-heading-row">
              <div>
                <p className="step-number">01</p>
                <h2 id="range-heading">기도 범위</h2>
              </div>
            </div>

            <fieldset className="range-tabs">
              <legend className="visually-hidden">기도 범위</legend>
              {rangeOptions.map((option) => (
                <button
                  aria-pressed={range === option.id}
                  className={range === option.id ? "is-selected" : ""}
                  key={option.id}
                  onClick={() => setRange(option.id)}
                  type="button"
                >
                  <strong>{option.label}</strong>
                  <span>{option.detail}</span>
                </button>
              ))}
            </fieldset>

            <PreparationRangeDetails
              mysteryId={mysteryId}
              mysterySetId={mysterySetId}
              onMysteryChange={setMysteryId}
              onMysterySetChange={selectMysterySet}
              onPrayerChange={setPrayerId}
              prayerId={prayerId}
              range={range}
            />
          </section>

          <aside className="selection-summary" aria-labelledby="summary-heading">
            <div>
              <p className="step-number">02</p>
              <h2>{sequence.label}</h2>
            </div>

            <RosaryProgress
              compact
              legend
              current={-1}
              label={
                sequence.decades.length === 0
                  ? "기도 지도"
                  : `${sequence.decades.length}단 묵주 지도`
              }
              units={sequence.units}
            />

            <Link className="primary-action" to={getPracticeHref(selection)}>
              이 범위로 시작
              <span aria-hidden="true">→</span>
            </Link>

            <ShareButton />
          </aside>
        </div>

        <footer className="app-footer">
          <p>
            한글 제목 서체: 천주교 서울대교구 「가톨릭체」 (원본 무수정 사용) · 본문:
            Pretendard · 라틴어: Literata
          </p>
        </footer>
      </main>
    </div>
  );
}
