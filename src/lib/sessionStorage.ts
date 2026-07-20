import { z } from "zod";

const activeSessionKey = "typingRosary.activeSession";
const completedSessionsKey = "typingRosary.completedSessions";

// 진행 위치의 의미가 바뀌는 변경(구절 단위 개편 등) 시 올려서 옛 저장을 무효화한다.
export const ACTIVE_SESSION_VERSION = 4;
export const COMPLETED_SESSION_LIMIT = 30;

const practiceSelectionSchema = z.object({
  range: z.enum(["today", "single-mystery", "decade", "fifteen", "twenty", "prayer"]),
  mysterySetId: z.string().optional(),
  mysteryId: z.string().optional(),
  prayerId: z.string().optional(),
});

const activeSessionSchema = z.object({
  version: z.literal(ACTIVE_SESSION_VERSION),
  selectionKey: z.string(),
  selection: practiceSelectionSchema,
  unitIndex: z.number().int().nonnegative(),
  segmentIndex: z.number().int().nonnegative(),
  typed: z.string(),
  activeTypingMs: z.number().int().nonnegative(),
  mistakeCount: z.number().int().nonnegative(),
  correctKeyCount: z.number().int().nonnegative(),
  isPaused: z.boolean(),
  savedAt: z.string(),
});

const completedSessionSchema = z.object({
  id: z.string(),
  selectionKey: z.string(),
  selectionLabel: z.string(),
  completedAt: z.string(),
  activeTypingMs: z.number().int().nonnegative(),
  totalSegments: z.number().int().nonnegative(),
  mistakeCount: z.number().int().nonnegative(),
  accuracy: z.number().min(0).max(100),
  charsPerMinute: z.number().nonnegative().optional(),
});

const completedSessionsSchema = z.array(completedSessionSchema);

export type ActiveSession = z.infer<typeof activeSessionSchema>;
export type CompletedSession = z.infer<typeof completedSessionSchema>;

type SessionStorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readActiveSession(
  storage: SessionStorageLike,
): ActiveSession | undefined {
  const raw = storage.getItem(activeSessionKey);

  if (raw === null) {
    return undefined;
  }

  const parsedJson: unknown = parseStoredJson(raw);
  const result = activeSessionSchema.safeParse(parsedJson);

  if (!result.success) {
    storage.removeItem(activeSessionKey);
    return undefined;
  }

  return result.data;
}

function parseStoredJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function writeActiveSession(
  storage: SessionStorageLike,
  session: ActiveSession,
): void {
  storage.setItem(activeSessionKey, JSON.stringify(session));
}

export function clearActiveSession(storage: SessionStorageLike): void {
  storage.removeItem(activeSessionKey);
}

export function readCompletedSessions(
  storage: SessionStorageLike,
): readonly CompletedSession[] {
  const raw = storage.getItem(completedSessionsKey);

  if (raw === null) {
    return [];
  }

  const result = completedSessionsSchema.safeParse(parseStoredJson(raw));

  if (!result.success) {
    storage.removeItem(completedSessionsKey);
    return [];
  }

  return result.data;
}

export function clearCompletedSessions(storage: SessionStorageLike): void {
  storage.removeItem(completedSessionsKey);
}

export function appendCompletedSession(
  storage: SessionStorageLike,
  session: CompletedSession,
): void {
  const sessions = readCompletedSessions(storage);
  storage.setItem(
    completedSessionsKey,
    JSON.stringify([session, ...sessions].slice(0, COMPLETED_SESSION_LIMIT)),
  );
}
