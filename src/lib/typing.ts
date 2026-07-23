const ligatures = new Map<string, string>([
  ["æ", "ae"],
  ["Æ", "AE"],
  ["œ", "oe"],
  ["Œ", "OE"],
]);

export type TypingResult = {
  expected: string;
  entered: string;
  isCorrectPrefix: boolean;
  isComplete: boolean;
  nextCharacter: string | undefined;
};

export function normalizeForTyping(value: string): string {
  const expanded = expandLigatures(value);

  return expanded
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^A-Za-z]+/g, " ")
    .trim()
    .toLowerCase();
}

// 화면 표시용: 강세 부호(á é í ó ú)는 남기고 쉼표·마침표 등 구두점만 뺀다.
// 입력 대조는 evaluateTyping이 별도로 알파벳까지 벗겨 처리한다.
export function toDisplayText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[^\p{L} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function filterTypingInput(value: string): string {
  return value.replace(/[^A-Za-z ]/g, "");
}

export function evaluateTyping(target: string, rawInput: string): TypingResult {
  const expected = normalizeForTyping(target);
  const entered = filterTypingInput(rawInput).toLowerCase();
  const nextCharacter = expected.at(entered.length);

  return {
    expected,
    entered,
    isCorrectPrefix: expected.startsWith(entered),
    isComplete: entered.length > 0 && entered === expected,
    nextCharacter,
  };
}

function expandLigatures(value: string): string {
  return Array.from(value)
    .map((character) => ligatures.get(character) ?? character)
    .join("");
}
