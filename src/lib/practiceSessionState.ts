import type { PracticeSequence } from "./rosarySequence";
import { readActiveSession } from "./sessionStorage";

export type SessionStatus = "active" | "paused" | "completed";

export type InitialPracticePosition = {
  readonly unitIndex: number;
  readonly segmentIndex: number;
  readonly typed: string;
  readonly activeTypingMs: number;
  readonly mistakeCount: number;
  readonly correctKeyCount: number;
  readonly status: SessionStatus;
};

export function getInitialPracticePosition(
  sequence: PracticeSequence,
  storage: Storage,
): InitialPracticePosition {
  const saved = readActiveSession(storage);
  const savedUnit =
    saved?.selectionKey === sequence.key ? sequence.units[saved.unitIndex] : undefined;
  const savedSegment = savedUnit?.segments[saved?.segmentIndex ?? 0];

  if (saved === undefined || savedUnit === undefined || savedSegment === undefined) {
    return {
      unitIndex: 0,
      segmentIndex: 0,
      typed: "",
      activeTypingMs: 0,
      mistakeCount: 0,
      correctKeyCount: 0,
      status: "active",
    };
  }

  return {
    unitIndex: saved.unitIndex,
    segmentIndex: saved.segmentIndex,
    typed: saved.typed,
    activeTypingMs: saved.activeTypingMs,
    mistakeCount: saved.mistakeCount,
    correctKeyCount: saved.correctKeyCount,
    status: saved.isPaused ? "paused" : "active",
  };
}

export function getCompletedSegmentCount(
  sequence: PracticeSequence,
  unitIndex: number,
  segmentIndex: number,
): number {
  return sequence.units
    .slice(0, unitIndex)
    .reduce((total, unit) => total + unit.segments.length, segmentIndex);
}

export function getAccuracy(correctKeyCount: number, mistakeCount: number): number {
  const totalKeyCount = correctKeyCount + mistakeCount;
  return totalKeyCount === 0
    ? 100
    : Math.round((correctKeyCount / totalKeyCount) * 100);
}
