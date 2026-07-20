import { z } from "zod";
import {
  getTodayMysterySet,
  type MysterySet,
  type RosaryContent,
  rosaryContent,
} from "../content/rosaryContent";

const practiceRangeSchema = z.enum([
  "today",
  "single-mystery",
  "decade",
  "fifteen",
  "twenty",
  "prayer",
]);

export type PracticeRange = z.infer<typeof practiceRangeSchema>;

export type PracticeSelection = {
  readonly range: PracticeRange;
  readonly mysterySetId?: string | undefined;
  readonly mysteryId?: string | undefined;
  readonly prayerId?: string | undefined;
};

export const defaultPrayerId = "pater_noster";

// 전통 15단 묵주기도에 포함되는 신비 (빛의 신비 제외)
export const traditionalMysterySetIds = ["joyful", "sorrowful", "glorious"];

export type PracticeDecade = {
  readonly id: string;
  readonly mysterySetId: string;
  readonly mysterySetTitleKo: string;
  readonly mysteryTitleKo: string;
  readonly decade: number;
};

export function parsePracticeSelection(
  params: URLSearchParams,
  date: Date,
): PracticeSelection {
  const parsedRange = practiceRangeSchema.safeParse(params.get("range") ?? "today");
  const range = parsedRange.success ? parsedRange.data : "today";
  const todaySet = getTodayMysterySet(date);

  switch (range) {
    case "today":
      return { range, mysterySetId: todaySet.id };
    case "single-mystery":
      return {
        range,
        mysterySetId: getMysterySet(params.get("mysterySet"))?.id ?? todaySet.id,
      };
    case "decade": {
      const requestedMystery = getMystery(params.get("mystery"));
      const fallbackMystery = todaySet.mysteries[0];

      if (requestedMystery !== undefined) {
        return {
          range,
          mysterySetId: requestedMystery.mysterySet.id,
          mysteryId: requestedMystery.mystery.id,
        };
      }

      return fallbackMystery === undefined
        ? { range, mysterySetId: todaySet.id }
        : { range, mysterySetId: todaySet.id, mysteryId: fallbackMystery.id };
    }
    case "fifteen":
    case "twenty":
      return { range };
    case "prayer": {
      const requested = params.get("prayer");
      const prayer = rosaryContent.prayers.find(
        (candidate) => candidate.id === requested,
      );
      return { range, prayerId: prayer?.id ?? defaultPrayerId };
    }
  }
}

export function getSelectionKey(selection: PracticeSelection): string {
  return [
    selection.range,
    selection.mysterySetId,
    selection.mysteryId,
    selection.prayerId,
  ]
    .filter((value) => value !== undefined)
    .join(":");
}

export function getPracticeHref(selection: PracticeSelection): string {
  const params = new URLSearchParams({ range: selection.range });

  if (selection.mysterySetId !== undefined) {
    params.set("mysterySet", selection.mysterySetId);
  }

  if (selection.mysteryId !== undefined) {
    params.set("mystery", selection.mysteryId);
  }

  if (selection.prayerId !== undefined) {
    params.set("prayer", selection.prayerId);
  }

  return `/practice?${params.toString()}`;
}

export function selectPracticeDecades(
  content: RosaryContent,
  selection: PracticeSelection,
): readonly PracticeDecade[] {
  const selectedSets = getSelectedSets(content, selection);
  const mysteries = selectedSets.flatMap((mysterySet) =>
    mysterySet.mysteries.map((mystery) => ({ mysterySet, mystery })),
  );
  const selectedMysteries =
    selection.range === "decade"
      ? mysteries.filter(({ mystery }) => mystery.id === selection.mysteryId)
      : mysteries;

  return selectedMysteries.map(({ mysterySet, mystery }) => ({
    id: mystery.id,
    mysterySetId: mysterySet.id,
    mysterySetTitleKo: mysterySet.title.ko,
    mysteryTitleKo: mystery.title.ko,
    decade: mystery.decade,
  }));
}

export function getSelectionLabel(
  selection: PracticeSelection,
  decades: readonly PracticeDecade[],
): string {
  const firstDecade = decades[0];

  switch (selection.range) {
    case "today":
      return `오늘: ${firstDecade?.mysterySetTitleKo ?? "묵주기도"}`;
    case "single-mystery":
      return firstDecade?.mysterySetTitleKo ?? "신비 전체";
    case "decade":
      return firstDecade === undefined
        ? "선택한 단"
        : `${firstDecade.mysterySetTitleKo} ${firstDecade.decade}단`;
    case "fifteen":
      return "전통 15단 묵주기도";
    case "twenty":
      return "전체 20단 묵주기도";
    case "prayer":
      return (
        rosaryContent.prayers.find((prayer) => prayer.id === selection.prayerId)?.title
          .ko ?? "기도문 연습"
      );
  }
}

function getMysterySet(id: string | null): MysterySet | undefined {
  return rosaryContent.mysterySets.find((mysterySet) => mysterySet.id === id);
}

function getMystery(id: string | null):
  | {
      readonly mysterySet: MysterySet;
      readonly mystery: MysterySet["mysteries"][number];
    }
  | undefined {
  for (const mysterySet of rosaryContent.mysterySets) {
    const mystery = mysterySet.mysteries.find((candidate) => candidate.id === id);

    if (mystery !== undefined) {
      return { mysterySet, mystery };
    }
  }

  return undefined;
}

function getSelectedSets(
  content: RosaryContent,
  selection: PracticeSelection,
): readonly MysterySet[] {
  switch (selection.range) {
    case "today":
    case "single-mystery":
    case "decade":
      return content.mysterySets.filter(
        (mysterySet) => mysterySet.id === selection.mysterySetId,
      );
    case "fifteen":
      return content.mysterySets.filter((mysterySet) =>
        traditionalMysterySetIds.includes(mysterySet.id),
      );
    case "twenty":
      return content.mysterySets;
    case "prayer":
      return [];
  }
}
