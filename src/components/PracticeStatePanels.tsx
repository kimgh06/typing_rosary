import { Link } from "react-router";
import { ShareButton } from "./ShareButton";

type PausePanelProps = {
  readonly positionLabel: string;
  readonly elapsedLabel: string;
  readonly onResume: () => void;
  readonly onRestartPhrase: () => void;
  readonly onRestartSession: () => void;
};

export function PausePanel({
  positionLabel,
  elapsedLabel,
  onResume,
  onRestartPhrase,
  onRestartSession,
}: PausePanelProps) {
  return (
    <section className="state-panel pause-panel" aria-labelledby="pause-title">
      <p className="eyebrow">위치가 저장되었습니다</p>
      <h1 id="pause-title">잠시 멈추어도 괜찮습니다.</h1>
      <p>{positionLabel}</p>
      <dl className="pause-facts">
        <div>
          <dt>실제 입력 시간</dt>
          <dd>{elapsedLabel}</dd>
        </div>
        <div>
          <dt>현재 구절</dt>
          <dd>그대로 보존됨</dd>
        </div>
      </dl>
      <div className="state-actions">
        <button className="primary-button" onClick={onResume} type="button">
          계속하기
        </button>
        <button onClick={onRestartPhrase} type="button">
          현재 구절 다시하기
        </button>
        <button onClick={onRestartSession} type="button">
          처음부터 다시하기
        </button>
        <Link to="/">범위 변경</Link>
      </div>
    </section>
  );
}

type CompletionPanelProps = {
  readonly label: string;
  readonly totalSegments: number;
  readonly accuracy: number;
  readonly charsPerMinute: number | undefined;
  readonly mistakeCount: number;
  readonly elapsedLabel: string;
  readonly onRestartSession: () => void;
};

export function CompletionPanel({
  label,
  totalSegments,
  accuracy,
  charsPerMinute,
  mistakeCount,
  elapsedLabel,
  onRestartSession,
}: CompletionPanelProps) {
  return (
    <section className="state-panel completion-panel" aria-labelledby="complete-title">
      <div className="completion-mark" aria-hidden="true" />
      <p className="eyebrow">기도와 연습을 마쳤습니다</p>
      <h1 id="complete-title">{label}</h1>
      <dl className="result-facts">
        <div>
          <dt>타자 구절</dt>
          <dd>{totalSegments}</dd>
        </div>
        <div>
          <dt>정확도</dt>
          <dd>{accuracy}%</dd>
        </div>
        <div>
          <dt>분당 타수</dt>
          <dd>{charsPerMinute ?? "—"}</dd>
        </div>
        <div>
          <dt>수정한 입력</dt>
          <dd>{mistakeCount}</dd>
        </div>
        <div>
          <dt>실제 입력 시간</dt>
          <dd>{elapsedLabel}</dd>
        </div>
      </dl>
      <div className="state-actions completion-actions">
        <button className="primary-button" onClick={onRestartSession} type="button">
          같은 범위 다시 연습
        </button>
        <ShareButton
          className=""
          text={`묵주기도 연습 「${label}」 · 정확도 ${accuracy}% · 시간 ${elapsedLabel}`}
        />
        <Link to="/">다른 범위 고르기</Link>
      </div>
    </section>
  );
}
