import { useState } from "react";
import { Link } from "react-router";
import { clearCompletedSessions, readCompletedSessions } from "../lib/sessionStorage";

export function HistoryPage() {
  const [sessions, setSessions] = useState(() =>
    readCompletedSessions(window.localStorage),
  );

  function clearAll(): void {
    if (window.confirm("완료 기록을 모두 지웁니다.")) {
      clearCompletedSessions(window.localStorage);
      setSessions([]);
    }
  }

  return (
    <div className="app-page history-page">
      <header className="app-header">
        <Link className="wordmark" to="/" aria-label="묵주기도 연습 시작 화면">
          <span className="wordmark-mark" aria-hidden="true" />
          <span>
            묵주기도 연습
            <small>Sanctum Rosarium</small>
          </span>
        </Link>
        <Link className="header-link" to="/">
          홈으로
        </Link>
      </header>

      <main className="history-main">
        <div className="section-heading-row">
          <div>
            <p className="step-number">03</p>
            <h2>연습 기록</h2>
          </div>
          <p>이 브라우저에만 저장되며 최근 30회까지 보관됩니다.</p>
        </div>

        {sessions.length === 0 ? (
          <div className="history-empty">
            <p>아직 완료한 연습이 없습니다.</p>
            <Link className="primary-button" to="/">
              연습 시작하러 가기
            </Link>
          </div>
        ) : (
          <>
            <ol className="history-list">
              {sessions.map((session) => (
                <li key={session.id}>
                  <span className="history-date">
                    {formatCompletedAt(session.completedAt)}
                  </span>
                  <strong>{session.selectionLabel}</strong>
                  <span className="history-facts">
                    정확도 {session.accuracy}%
                    {session.charsPerMinute === undefined
                      ? ""
                      : ` · ${session.charsPerMinute}타/분`}{" "}
                    · {formatDuration(session.activeTypingMs)} · {session.totalSegments}
                    구절
                  </span>
                </li>
              ))}
            </ol>
            <button className="history-clear" onClick={clearAll} type="button">
              기록 모두 지우기
            </button>
          </>
        )}
      </main>
    </div>
  );
}

function formatCompletedAt(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("ko-KR", {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1_000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}
