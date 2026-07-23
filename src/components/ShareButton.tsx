import { useState } from "react";

type ShareButtonProps = {
  // 완료 화면 기록처럼 링크 앞에 붙일 문구(선택).
  readonly text?: string;
  readonly label?: string;
  readonly className?: string;
};

// 현재 페이지 URL(선택·딥링크가 쿼리스트링에 이미 담김)을 공유한다.
// 모바일·최신 브라우저는 OS 공유 시트, 그 외엔 클립보드 복사로 폴백.
export function ShareButton({
  text,
  label = "공유하기",
  className = "share-button",
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function share(): Promise<void> {
    const url = window.location.href;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share(text === undefined ? { url } : { text, url });
      } catch {
        // 사용자가 공유 시트를 닫은 경우 등 — 아무것도 하지 않는다.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(
        text === undefined ? url : `${text}\n${url}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // 클립보드 미지원(비보안 컨텍스트 등)은 조용히 무시.
    }
  }

  // label이 빈 문자열이면 아이콘 전용(모바일 헤더 등) — 접근성 이름은 항상 부여.
  const accessibleName = label === "" ? "공유하기" : label;

  return (
    <button
      aria-label={accessibleName}
      className={className}
      onClick={share}
      title={accessibleName}
      type="button"
    >
      <span aria-hidden="true">↗</span>
      {label === "" ? null : copied ? "링크 복사됨" : label}
    </button>
  );
}
