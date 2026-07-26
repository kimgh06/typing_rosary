import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { LatinKeyboard } from "../components/LatinKeyboard";
import { CompletionPanel, PausePanel } from "../components/PracticeStatePanels";
import { RosaryCanvas } from "../components/RosaryCanvas";
import { RosaryProgress } from "../components/RosaryProgress";
import { ShareButton } from "../components/ShareButton";
import { TypingLine } from "../components/TypingLine";
import { rosaryContent } from "../content/rosaryContent";
import { usePracticeSession } from "../hooks/usePracticeSession";
import { formatDuration } from "../lib/format";
import { buildPracticeSequence, parsePracticeSelection } from "../lib/rosarySequence";

export function PracticePage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.toString();
  const selection = useMemo(
    () => parsePracticeSelection(new URLSearchParams(query), new Date()),
    [query],
  );
  const sequence = useMemo(
    () => buildPracticeSequence(rosaryContent, selection),
    [selection],
  );
  const session = usePracticeSession(sequence);
  const currentUnit = session.currentUnit;
  const currentSegment = session.currentSegment;
  const typingGuide = currentSegment?.latin ?? "";
  const remainingSegments = Math.max(
    sequence.totalSegments - session.completedSegments - 1,
    0,
  );
  const positionLabel = getPositionLabel(currentUnit);

  function restartEntireSession(): void {
    if (
      session.status === "completed" ||
      window.confirm("지금까지의 진행을 지우고 처음부터 다시 시작합니다.")
    ) {
      session.restartSession();
    }
  }

  if (session.status === "completed") {
    return (
      <main className="practice-state-page">
        <CompletionPanel
          accuracy={session.accuracy}
          charsPerMinute={session.charsPerMinute}
          elapsedLabel={formatDuration(session.activeTypingMs)}
          label={sequence.label}
          mistakeCount={session.mistakeCount}
          onRestartSession={restartEntireSession}
          totalSegments={sequence.totalSegments}
        />
      </main>
    );
  }

  return (
    <div className="practice-page">
      <aside className="practice-rail" aria-label="연습 진행">
        <Link className="wordmark compact-wordmark" to="/">
          <span className="wordmark-mark" aria-hidden="true" />
          <span>묵주기도 연습</span>
        </Link>
        <div className="practice-scope">
          <p className="eyebrow">현재 범위</p>
          <h1>{sequence.label}</h1>
          <p>{positionLabel}</p>
        </div>
        <RosaryProgress
          compact
          current={session.unitIndex}
          label="묵주 진행"
          units={sequence.units}
        />
        <dl className="practice-facts">
          <div>
            <dt>남은 구절</dt>
            <dd>{remainingSegments}</dd>
          </div>
          <div>
            <dt>정확도</dt>
            <dd>{session.accuracy}%</dd>
          </div>
          <div>
            <dt>분당 타수</dt>
            <dd>{session.charsPerMinute ?? "—"}</dd>
          </div>
          <div>
            <dt>입력 시간</dt>
            <dd>{formatDuration(session.activeTypingMs)}</dd>
          </div>
        </dl>
        <button
          className="rail-pause-button"
          onClick={session.togglePause}
          type="button"
        >
          <span aria-hidden="true">Ⅱ</span>
          일시 정지
        </button>

        <ShareButton className="rail-share-button" />
      </aside>

      <main className="practice-main">
        <header className="mobile-practice-status">
          <Link
            to="/"
            aria-label="기도 범위 선택으로 돌아가기"
            title="기도 범위 선택으로 돌아가기"
          >
            ←
          </Link>
          <p>
            <strong>{currentUnit?.mysterySetTitleKo ?? currentUnit?.titleKo}</strong>
            <span>{remainingSegments}구절 남음</span>
          </p>
          <ShareButton className="" label="" />
          <button
            onClick={session.togglePause}
            type="button"
            aria-label="일시 정지"
            title="일시 정지"
          >
            Ⅱ
          </button>
        </header>

        {session.status === "paused" ? (
          <PausePanel
            elapsedLabel={formatDuration(session.activeTypingMs)}
            onRestartPhrase={session.restartPhrase}
            onRestartSession={restartEntireSession}
            onResume={session.togglePause}
            positionLabel={positionLabel}
          />
        ) : (
          <>
            <div className="mobile-rosary-progress">
              <RosaryProgress
                compact
                current={session.unitIndex}
                label="묵주 진행"
                units={sequence.units}
              />
            </div>

            <section className="typing-workspace" aria-labelledby="typing-title">
              <div className="typing-context">
                <p className="eyebrow" id="typing-title">
                  {currentUnit?.titleKo}
                  {currentUnit?.repetition === undefined
                    ? null
                    : ` · ${currentUnit.repetition}/${currentUnit.repetitionTotal}`}
                </p>
                <span>
                  구절 {session.segmentIndex + 1} / {currentUnit?.segments.length ?? 0}
                </span>
              </div>

              <aside className="translation-rail" aria-label="한국어 공식 번역">
                <p className="eyebrow">한국어</p>
                <p>{currentSegment?.korean}</p>
                <small>{positionLabel}</small>
              </aside>

              <div className="latin-phrase" lang="la">
                <p className="eyebrow">라틴어</p>
                <TypingLine
                  correctedIndex={session.correctedIndex}
                  entered={session.result.entered}
                  guide={typingGuide}
                  hasMistake={session.mistakeKey !== undefined}
                />
                <p className="typing-status" aria-live="polite">
                  {session.mistakeKey === undefined
                    ? null
                    : session.mistakeKey === " "
                      ? "띄어쓰기 입력을 바로잡는 중입니다"
                      : `${session.mistakeKey.toUpperCase()} 입력을 바로잡는 중입니다`}
                </p>
                {session.nextPreview === undefined ? null : (
                  <p aria-hidden="true" className="typing-preview">
                    <span className="typing-preview-label">다음</span>
                    {getNextPreviewText(session.nextPreview, currentUnit)}
                  </p>
                )}
              </div>

              <div className="practice-rosary-shape">
                <RosaryCanvas current={session.unitIndex} units={sequence.units} />
              </div>
            </section>

            <div className="desktop-practice-controls">
              <button onClick={session.restartPhrase} type="button">
                현재 구절 다시하기
              </button>
            </div>

            <LatinKeyboard
              disabled={false}
              nextKey={session.result.nextCharacter}
              onKeyPress={session.appendLetter}
              rows={rosaryContent.typingPolicy.keyboard.rows}
              showHint={false}
            />
          </>
        )}
      </main>
    </div>
  );
}

function getNextPreviewText(
  preview: NonNullable<ReturnType<typeof usePracticeSession>["nextPreview"]>,
  currentUnit: ReturnType<typeof usePracticeSession>["currentUnit"],
): string {
  if (!preview.isNewUnit) {
    return preview.segment.latin;
  }

  if (
    preview.unit.prayerId === currentUnit?.prayerId &&
    preview.unit.repetition !== undefined
  ) {
    return `${preview.unit.titleKo} ${preview.unit.repetition}/${preview.unit.repetitionTotal} — 같은 기도 반복`;
  }

  return `${preview.unit.titleKo} — ${preview.segment.latin}`;
}

function getPositionLabel(
  unit: ReturnType<typeof usePracticeSession>["currentUnit"],
): string {
  if (unit?.mysterySetTitleKo === undefined || unit.decade === undefined) {
    return unit?.titleKo ?? "기도 준비";
  }

  return `${unit.mysterySetTitleKo} ${unit.decade}단 · ${unit.mysteryTitleKo}`;
}
