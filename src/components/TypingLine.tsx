import { normalizeForTyping } from "../lib/typing";

// 이 길이를 넘는 구절은 typing-track-long으로 폰트를 줄여 화면을 넘치지 않게 한다.
const LONG_GUIDE_LENGTH = 60;

type TypingLineProps = {
  guide: string;
  entered: string;
  hasMistake: boolean;
  correctedIndex: number | undefined;
};

// 표시 글자 하나를 "정규화 입력 문자열에서의 위치(exp)"에 대응시킨다.
// 강세 글자(é)는 입력상 e 한 글자, 합자(æ)는 ae 두 글자로 세어 위치를 맞춘다.
type LetterToken = { kind: "letter"; char: string; exp: number };
type SpaceToken = { kind: "space"; exp: number };
type Token = LetterToken | SpaceToken;

// 표시 글자가 입력상 몇 글자에 해당하는지 (é→1, æ→2, 공백·구두점→0).
function typingSpan(character: string): number {
  return normalizeForTyping(character).length;
}

function buildTokens(guide: string): Token[] {
  const chars = Array.from(guide);
  const tokens: Token[] = [];
  let exp = 0;
  let index = 0;

  while (index < chars.length) {
    const character = chars[index] ?? "";
    const span = typingSpan(character);

    if (span > 0) {
      tokens.push({ kind: "letter", char: character, exp });
      exp += span;
      index += 1;
      continue;
    }

    // 비문자 구간은 정규화 시 단일 공백 하나로 합쳐진다(앞뒤 여백은 공백을 만들지 않음).
    let end = index;
    while (end < chars.length && typingSpan(chars[end] ?? "") === 0) {
      end += 1;
    }
    if (exp > 0 && end < chars.length) {
      tokens.push({ kind: "space", exp });
      exp += 1;
    }
    index = end;
  }

  return tokens;
}

export function TypingLine({
  guide,
  entered,
  hasMistake,
  correctedIndex,
}: TypingLineProps) {
  function stateClasses(exp: number): string {
    const isCurrent = exp === entered.length;
    return [
      exp < entered.length ? "typed" : "pending",
      isCurrent ? "current" : "",
      hasMistake && isCurrent ? "mistake" : "",
      exp === correctedIndex ? "corrected" : "",
    ].join(" ");
  }

  // 공백 토큰을 기준으로 단어 단위로 묶어 줄바꿈이 단어 중간에서 일어나지 않게 한다.
  const words: { items: LetterToken[]; space?: SpaceToken }[] = [];
  let current: LetterToken[] = [];
  for (const token of buildTokens(guide)) {
    if (token.kind === "space") {
      words.push({ items: current, space: token });
      current = [];
    } else {
      current.push(token);
    }
  }
  words.push({ items: current });

  return (
    <div
      className={`typing-track ${guide.length > LONG_GUIDE_LENGTH ? "typing-track-long" : ""}`}
    >
      <span className="visually-hidden">입력 안내: {guide}</span>
      {words.map(({ items, space }) => (
        <span className="typing-word" key={`w${items[0]?.exp ?? space?.exp ?? "end"}`}>
          {items.map((token) => (
            <span
              aria-hidden="true"
              className={`typing-character ${stateClasses(token.exp)}`}
              key={token.exp}
            >
              {token.char}
            </span>
          ))}
          {space === undefined ? null : (
            <span
              aria-hidden="true"
              className={`typing-space ${stateClasses(space.exp)}`}
            >
              ·
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
