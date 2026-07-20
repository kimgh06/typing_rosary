import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import "./app.css";

const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("Root element was not found.");
}

const root = createRoot(rootElement);

// 라우터(→ 페이지 → 기도문 데이터)를 동적 import로 불러서,
// 데이터 검증 실패 같은 모듈 로드 시점 예외도 오류 화면으로 안내한다.
async function bootstrap(): Promise<void> {
  try {
    const { router } = await import("./router");
    root.render(
      <StrictMode>
        <RouterProvider router={router} />
      </StrictMode>,
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    root.render(<BootErrorScreen detail={detail} />);
  }
}

function BootErrorScreen({ detail }: { readonly detail: string }) {
  return (
    <main className="practice-state-page">
      <section className="state-panel">
        <p className="eyebrow">오류</p>
        <h1>앱을 시작할 수 없습니다</h1>
        <p>기도문 데이터를 불러오는 중 문제가 발생했습니다.</p>
        <details className="error-details" open>
          <summary>오류 상세</summary>
          <pre>{detail}</pre>
        </details>
      </section>
    </main>
  );
}

void bootstrap();
