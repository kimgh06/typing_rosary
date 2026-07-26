import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getAccuracy,
  getCompletedSegmentCount,
  getInitialPracticePosition,
  type SessionStatus,
} from "../lib/practiceSessionState";
import type { PracticeSequence } from "../lib/rosarySequence";
import {
  ACTIVE_SESSION_VERSION,
  appendCompletedSession,
  clearActiveSession,
  writeActiveSession,
} from "../lib/sessionStorage";
import { evaluateTyping, filterTypingInput } from "../lib/typing";

const TIMER_TICK_MS = 1_000;
const MS_PER_MINUTE = 60_000;
// 입력 초반에는 분당 타수가 수백~수천으로 널뛰므로 워밍업 동안은 표시하지 않는다.
const CPM_WARMUP_MS = 5_000;
const SEGMENT_TRANSITION_MS = 150;

export function usePracticeSession(sequence: PracticeSequence) {
  const initial = useMemo(
    () => getInitialPracticePosition(sequence, window.localStorage),
    [sequence],
  );
  const [unitIndex, setUnitIndex] = useState(initial.unitIndex);
  const [segmentIndex, setSegmentIndex] = useState(initial.segmentIndex);
  const [typed, setTyped] = useState(initial.typed);
  const [activeTypingMs, setActiveTypingMs] = useState(initial.activeTypingMs);
  const [mistakeCount, setMistakeCount] = useState(initial.mistakeCount);
  const [correctKeyCount, setCorrectKeyCount] = useState(initial.correctKeyCount);
  const [mistakeKey, setMistakeKey] = useState<string | undefined>();
  const [correctedIndex, setCorrectedIndex] = useState<number | undefined>();
  const [status, setStatus] = useState<SessionStatus>(initial.status);
  const completionSaved = useRef(false);
  const clickAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentUnit = sequence.units[unitIndex];
  const currentSegment = currentUnit?.segments[segmentIndex];
  const result = evaluateTyping(currentSegment?.latin ?? "", typed);
  const completedSegments = getCompletedSegmentCount(sequence, unitIndex, segmentIndex);
  const accuracy = getAccuracy(correctKeyCount, mistakeCount);
  const charsPerMinute =
    activeTypingMs < CPM_WARMUP_MS
      ? undefined
      : Math.round((correctKeyCount * MS_PER_MINUTE) / activeTypingMs);
  const nextSegmentInUnit = currentUnit?.segments[segmentIndex + 1];
  const nextUnit = sequence.units[unitIndex + 1];
  const nextPreview =
    currentUnit !== undefined && nextSegmentInUnit !== undefined
      ? { unit: currentUnit, segment: nextSegmentInUnit, isNewUnit: false }
      : nextUnit?.segments[0] !== undefined
        ? { unit: nextUnit, segment: nextUnit.segments[0], isNewUnit: true }
        : undefined;

  useEffect(() => {
    // load click audio from public folder
    clickAudioRef.current = new Audio("/click.mp3");
    clickAudioRef.current.preload = "auto";

    return () => {
      clickAudioRef.current?.pause();
      clickAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (status !== "active") {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setActiveTypingMs((current) => current + TIMER_TICK_MS);
    }, TIMER_TICK_MS);

    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    function pauseWhenHidden(): void {
      if (document.hidden) {
        setStatus("paused");
      }
    }

    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => document.removeEventListener("visibilitychange", pauseWhenHidden);
  }, []);

  useEffect(() => {
    if (status === "completed") {
      return;
    }

    writeActiveSession(window.localStorage, {
      version: ACTIVE_SESSION_VERSION,
      selectionKey: sequence.key,
      selection: sequence.selection,
      unitIndex,
      segmentIndex,
      typed,
      activeTypingMs,
      mistakeCount,
      correctKeyCount,
      isPaused: status === "paused",
      savedAt: new Date().toISOString(),
    });
  }, [
    activeTypingMs,
    correctKeyCount,
    mistakeCount,
    segmentIndex,
    sequence,
    status,
    typed,
    unitIndex,
  ]);

  useEffect(() => {
    if (!result.isComplete || status !== "active") {
      return undefined;
    }

    const transition = window.setTimeout(() => {
      const nextSegmentIndex = segmentIndex + 1;

      setTyped("");
      setMistakeKey(undefined);
      setCorrectedIndex(undefined);

      if (nextSegmentIndex < (currentUnit?.segments.length ?? 0)) {
        setSegmentIndex(nextSegmentIndex);
        return;
      }

      if (unitIndex + 1 < sequence.units.length) {
        setUnitIndex(unitIndex + 1);
        setSegmentIndex(0);
        return;
      }

      setStatus("completed");
    }, SEGMENT_TRANSITION_MS);

    return () => window.clearTimeout(transition);
  }, [
    currentUnit,
    result.isComplete,
    segmentIndex,
    sequence.units.length,
    status,
    unitIndex,
  ]);

  useEffect(() => {
    if (status !== "completed" || completionSaved.current) {
      return;
    }

    completionSaved.current = true;
    clearActiveSession(window.localStorage);
    appendCompletedSession(window.localStorage, {
      id: crypto.randomUUID(),
      selectionKey: sequence.key,
      selectionLabel: sequence.label,
      completedAt: new Date().toISOString(),
      activeTypingMs,
      totalSegments: sequence.totalSegments,
      mistakeCount,
      accuracy,
      charsPerMinute,
    });
  }, [accuracy, activeTypingMs, charsPerMinute, mistakeCount, sequence, status]);

  const appendLetter = useCallback(
    (letter: string): void => {
      if (status !== "active" || currentSegment === undefined || result.isComplete) {
        return;
      }

      const acceptedLetter = filterTypingInput(letter).slice(0, 1);

      if (acceptedLetter.length === 0) {
        return;
      }

      setTyped((currentTyped) => {
        const nextTyped = `${currentTyped}${acceptedLetter}`;
        const nextResult = evaluateTyping(currentSegment.latin, nextTyped);

        if (!nextResult.isCorrectPrefix) {
          setMistakeKey(acceptedLetter);
          setMistakeCount((current) => current + 1);
          return currentTyped;
        }

        // 키보드 입력 소리 재생
        try {
          const clickAudio = clickAudioRef.current;
          if (clickAudio === null) {
            throw new Error("click audio not loaded");
          }
          clickAudio.currentTime = 0.1;
          clickAudio.play();
        } catch (e) {
          // ignore play errors (e.g. user hasn't interacted yet)
          console.error("click audio play error:", e);
        }

        if (mistakeKey !== undefined) {
          setCorrectedIndex(currentTyped.length);
        }

        setCorrectKeyCount((current) => current + 1);
        setMistakeKey(undefined);
        return nextTyped;
      });
    },
    [currentSegment, mistakeKey, result.isComplete, status],
  );

  useEffect(() => {
    function handlePhysicalKeyboard(event: KeyboardEvent): void {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      // 오타는 버퍼에 들어가지 않으므로 지울 것이 없다. 브라우저 뒤로가기만 막는다.
      if (event.code === "Backspace") {
        event.preventDefault();
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        appendLetter(" ");
        return;
      }

      // 물리 키 위치(event.code)로 감지: 한글 IME가 켜져 있어도 동작한다 (QWERTY 기준)
      const letterKey = /^Key([A-Z])$/.exec(event.code);

      if (letterKey?.[1] !== undefined) {
        event.preventDefault();
        appendLetter(letterKey[1]);
      }
    }

    window.addEventListener("keydown", handlePhysicalKeyboard);
    return () => window.removeEventListener("keydown", handlePhysicalKeyboard);
  }, [appendLetter]);

  function restartPhrase(): void {
    setTyped("");
    setMistakeKey(undefined);
    setCorrectedIndex(undefined);
    setStatus("active");
  }

  function restartSession(): void {
    completionSaved.current = false;
    setUnitIndex(0);
    setSegmentIndex(0);
    setTyped("");
    setActiveTypingMs(0);
    setMistakeCount(0);
    setCorrectKeyCount(0);
    setMistakeKey(undefined);
    setCorrectedIndex(undefined);
    setStatus("active");
  }

  return {
    accuracy,
    activeTypingMs,
    appendLetter,
    charsPerMinute,
    completedSegments,
    correctedIndex,
    currentSegment,
    currentUnit,
    mistakeCount,
    mistakeKey,
    nextPreview,
    restartPhrase,
    restartSession,
    result,
    segmentIndex,
    status,
    togglePause: () =>
      setStatus((current) => (current === "active" ? "paused" : "active")),
    unitIndex,
  };
}
