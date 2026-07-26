type LatinKeyboardProps = {
  rows: string[];
  onKeyPress: (key: string) => void;
  nextKey: string | undefined;
  disabled: boolean;
  showHint: boolean;
};

function pressKeyboardKey(
  event: React.PointerEvent<HTMLButtonElement>,
  key: string,
  onKeyPress: (key: string) => void,
): void {
  event.preventDefault();
  event.currentTarget.setPointerCapture(event.pointerId);
  onKeyPress(key);
}

export function LatinKeyboard({
  rows,
  onKeyPress,
  nextKey,
  disabled,
  showHint,
}: LatinKeyboardProps) {
  return (
    <fieldset className="latin-keyboard">
      <legend className="visually-hidden">라틴 알파벳 키보드</legend>
      {rows.map((row) => (
        <div className="keyboard-row" key={row}>
          {Array.from(row).map((key) => {
            const isNext = showHint && nextKey?.toUpperCase() === key;

            return (
              <button
                className={`keyboard-key ${isNext ? "keyboard-key-next" : ""}`}
                disabled={disabled}
                key={key}
                onPointerDown={(event) => pressKeyboardKey(event, key, onKeyPress)}
                type="button"
              >
                {key}
              </button>
            );
          })}
        </div>
      ))}
      <div className="keyboard-row">
        <button
          aria-label="띄어쓰기"
          className={`keyboard-key keyboard-space ${
            showHint && nextKey === " " ? "keyboard-key-next" : ""
          }`}
          disabled={disabled}
          onPointerDown={(event) => pressKeyboardKey(event, " ", onKeyPress)}
          type="button"
        >
          띄어쓰기
        </button>
      </div>
    </fieldset>
  );
}
