import { describe, expect, it } from "vitest";
import type { ActiveSession } from "./sessionStorage";
import {
  ACTIVE_SESSION_VERSION,
  appendCompletedSession,
  readActiveSession,
  readCompletedSessions,
  writeActiveSession,
} from "./sessionStorage";

function createStorage(): Storage {
  const values = new Map<string, string>();

  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => Array.from(values.keys())[index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}

describe("active session storage", () => {
  it("restores a parsed practice position", () => {
    // Given
    const storage = createStorage();
    const session: ActiveSession = {
      version: ACTIVE_SESSION_VERSION,
      selectionKey: "decade:joyful:joyful_1_annunciation",
      selection: {
        range: "decade" as const,
        mysterySetId: "joyful",
        mysteryId: "joyful_1_annunciation",
      },
      unitIndex: 2,
      segmentIndex: 4,
      typed: "ave",
      activeTypingMs: 12_000,
      mistakeCount: 1,
      correctKeyCount: 32,
      isPaused: true,
      savedAt: "2026-07-19T12:00:00.000Z",
    };

    // When
    writeActiveSession(storage, session);

    // Then
    expect(readActiveSession(storage)).toEqual(session);
  });

  it("discards a saved position from the previous prayer sequence", () => {
    // Given
    const storage = createStorage();
    storage.setItem(
      "typingRosary.activeSession",
      JSON.stringify({
        version: 1,
        selectionKey: "today:joyful",
        selection: { range: "today", mysterySetId: "joyful" },
        unitIndex: 3,
        segmentIndex: 2,
        typed: "ave",
        activeTypingMs: 12_000,
        mistakeCount: 0,
        correctKeyCount: 10,
        isPaused: false,
        savedAt: "2026-07-19T12:00:00.000Z",
      }),
    );

    // When
    const restored = readActiveSession(storage);

    // Then
    expect(restored).toBeUndefined();
    expect(storage.getItem("typingRosary.activeSession")).toBeNull();
  });
});

describe("completed session storage", () => {
  it("keeps the newest thirty completion records", () => {
    // Given
    const storage = createStorage();

    // When
    for (let index = 0; index < 31; index += 1) {
      appendCompletedSession(storage, {
        id: `session-${index}`,
        selectionKey: "today:glorious",
        selectionLabel: "오늘의 신비 · 영광의 신비",
        completedAt: new Date(2026, 6, index + 1).toISOString(),
        activeTypingMs: 1_000,
        totalSegments: 10,
        mistakeCount: 0,
        accuracy: 100,
      });
    }

    // Then
    const sessions = readCompletedSessions(storage);
    expect(sessions).toHaveLength(30);
    expect(sessions[0]?.id).toBe("session-30");
    expect(sessions.at(-1)?.id).toBe("session-1");
  });
});
