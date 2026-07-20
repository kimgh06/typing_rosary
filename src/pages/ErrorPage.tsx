import { Link, useRouteError } from "react-router";

export function ErrorPage() {
  const error = useRouteError();
  const detail = error instanceof Error ? error.message : String(error);

  return (
    <main className="practice-state-page">
      <section className="state-panel" aria-labelledby="error-title">
        <p className="eyebrow">오류</p>
        <h1 id="error-title">문제가 발생했습니다</h1>
        <p>잠시 후 다시 시도하거나 처음 화면으로 돌아가 주세요.</p>
        <div className="state-actions">
          <button
            className="primary-button"
            onClick={() => window.location.reload()}
            type="button"
          >
            새로고침
          </button>
          <Link to="/">홈으로</Link>
        </div>
        {import.meta.env.DEV ? (
          <details className="error-details">
            <summary>오류 상세 (개발 모드에서만 표시)</summary>
            <pre>{detail}</pre>
          </details>
        ) : null}
      </section>
    </main>
  );
}
