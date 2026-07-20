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

export function getTypingGuide(value: string): string {
  return expandLigatures(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^A-Za-z]+/g, " ")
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
