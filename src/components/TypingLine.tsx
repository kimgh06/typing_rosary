type TypingLineProps = {
  guide: string;
  entered: string;
  hasMistake: boolean;
  correctedIndex: number | undefined;
};

export function TypingLine({
  guide,
  entered,
  hasMistake,
  correctedIndex,
}: TypingLineProps) {
  function stateClasses(index: number): string {
    const isCurrent = index === entered.length;
    return [
      index < entered.length ? "typed" : "pending",
      isCurrent ? "current" : "",
      hasMistake && isCurrent ? "mistake" : "",
      index === correctedIndex ? "corrected" : "",
    ].join(" ");
  }

  let characterIndex = 0;
  const words = guide.split(" ").map((word, wordIndex, allWords) => {
    const key = `${characterIndex}-${word}`;
    const characters = Array.from(word).map((character) => {
      const index = characterIndex;
      characterIndex += 1;
      return { character, index };
    });
    const spaceIndex = wordIndex === allWords.length - 1 ? undefined : characterIndex;

    if (spaceIndex !== undefined) {
      characterIndex += 1;
    }

    return { characters, key, spaceIndex };
  });

  return (
    <div className={`typing-track ${guide.length > 60 ? "typing-track-long" : ""}`}>
      <span className="visually-hidden">입력 안내: {guide}</span>
      {words.map(({ characters, key, spaceIndex }) => (
        <span className="typing-word" key={key}>
          {characters.map(({ character, index }) => (
            <span
              aria-hidden="true"
              className={`typing-character ${stateClasses(index)}`}
              key={index}
            >
              {character}
            </span>
          ))}
          {spaceIndex === undefined ? null : (
            <span
              aria-hidden="true"
              className={`typing-space ${stateClasses(spaceIndex)}`}
            >
              ·
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
