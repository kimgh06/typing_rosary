import type { Prayer, RosaryContent } from "../content/rosaryContent";
import {
  defaultPrayerId,
  getSelectionKey,
  getSelectionLabel,
  type PracticeDecade,
  type PracticeSelection,
  selectPracticeDecades,
} from "./rosarySelection";
import { toDisplayText } from "./typing";

const OPENING_AVE_COUNT = 3;
const DECADE_AVE_COUNT = 10;

export type {
  PracticeDecade,
  PracticeRange,
  PracticeSelection,
} from "./rosarySelection";
export {
  getPracticeHref,
  parsePracticeSelection,
} from "./rosarySelection";

export type PracticeSegment = {
  readonly id: string;
  readonly latin: string;
  readonly korean: string;
};

export type PracticeUnit = {
  readonly id: string;
  readonly kind:
    | "opening"
    | "announcement"
    | "large"
    | "small"
    | "doxology"
    | "intercession"
    | "closing";
  readonly prayerId?: string;
  readonly titleKo: string;
  readonly titleLa: string;
  readonly mysterySetTitleKo?: string;
  readonly mysteryTitleKo?: string;
  readonly decade?: number;
  readonly repetition?: number;
  readonly repetitionTotal?: number;
  readonly segments: readonly PracticeSegment[];
};

export type PracticeSequence = {
  readonly selection: PracticeSelection;
  readonly key: string;
  readonly label: string;
  readonly decades: readonly PracticeDecade[];
  readonly units: readonly PracticeUnit[];
  readonly totalSegments: number;
};

export function buildPracticeSequence(
  content: RosaryContent,
  selection: PracticeSelection,
): PracticeSequence {
  const decades = selectPracticeDecades(content, selection);
  const units =
    selection.range === "prayer"
      ? [createSinglePrayerUnit(content, selection.prayerId)]
      : [
          ...(selection.range === "decade" ? [] : createOpeningUnits(content)),
          ...decades.flatMap((decade) => createDecadeUnits(content, decade)),
          ...(selection.range === "decade"
            ? []
            : [createPrayerUnit(getPrayer(content, "hail_holy_queen"), "closing")]),
        ];

  return {
    selection,
    key: getSelectionKey(selection),
    label: getSelectionLabel(selection, decades),
    decades,
    units,
    totalSegments: units.reduce((total, unit) => total + unit.segments.length, 0),
  };
}

function createOpeningUnits(content: RosaryContent): readonly PracticeUnit[] {
  const apostlesCreed = createPrayerUnit(
    getPrayer(content, "apostles_creed"),
    "opening",
  );
  const paterNoster = createPrayerUnit(getPrayer(content, "pater_noster"), "large");
  const aveMaria = getPrayer(content, "ave_maria");
  const gloriaPatri = createPrayerUnit(getPrayer(content, "gloria_patri"), "doxology");
  const fatimaPrayer = createPrayerUnit(
    getPrayer(content, "fatima_prayer"),
    "intercession",
  );

  return [
    { ...apostlesCreed, id: "opening:apostles_creed" },
    { ...paterNoster, id: "opening:pater_noster" },
    ...Array.from({ length: OPENING_AVE_COUNT }, (_value, index) => ({
      ...createPrayerUnit(aveMaria, "small"),
      id: `opening:ave_maria:${index + 1}`,
      repetition: index + 1,
      repetitionTotal: OPENING_AVE_COUNT,
    })),
    { ...gloriaPatri, id: "opening:gloria_patri" },
    { ...fatimaPrayer, id: "opening:fatima_prayer" },
  ];
}

function createDecadeUnits(
  content: RosaryContent,
  decade: PracticeDecade,
): readonly PracticeUnit[] {
  const mysterySet = content.mysterySets.find(
    (candidate) => candidate.id === decade.mysterySetId,
  );
  const mystery = mysterySet?.mysteries.find((candidate) => candidate.id === decade.id);

  if (mystery === undefined) {
    return [];
  }

  const context = {
    mysterySetTitleKo: decade.mysterySetTitleKo,
    mysteryTitleKo: decade.mysteryTitleKo,
    decade: decade.decade,
  };
  const paterNoster = createPrayerUnit(getPrayer(content, "pater_noster"), "large");
  const aveMaria = getPrayer(content, "ave_maria");
  const gloriaPatri = createPrayerUnit(getPrayer(content, "gloria_patri"), "doxology");
  const fatimaPrayer = createPrayerUnit(
    getPrayer(content, "fatima_prayer"),
    "intercession",
  );

  return [
    {
      id: `${decade.id}:announcement`,
      kind: "announcement",
      titleKo: `${decade.decade}단 묵상`,
      titleLa: mystery.title.la,
      ...context,
      segments: [
        {
          id: `${decade.id}:announcement:0`,
          latin: toDisplayText(mystery.announcement.la),
          korean: mystery.announcement.koOfficial,
        },
      ],
    },
    { ...paterNoster, id: `${decade.id}:pater_noster`, ...context },
    ...Array.from({ length: DECADE_AVE_COUNT }, (_value, index) => ({
      ...createPrayerUnit(aveMaria, "small"),
      id: `${decade.id}:ave_maria:${index + 1}`,
      repetition: index + 1,
      repetitionTotal: DECADE_AVE_COUNT,
      ...context,
    })),
    { ...gloriaPatri, id: `${decade.id}:gloria_patri`, ...context },
    { ...fatimaPrayer, id: `${decade.id}:fatima_prayer`, ...context },
  ];
}

const singlePrayerKinds: Record<string, PracticeUnit["kind"]> = {
  nicene_constantinopolitan_creed: "opening",
  apostles_creed: "opening",
  pater_noster: "large",
  ave_maria: "small",
  gloria_patri: "doxology",
  fatima_prayer: "intercession",
  hail_holy_queen: "closing",
};

function createSinglePrayerUnit(
  content: RosaryContent,
  prayerId: string | undefined,
): PracticeUnit {
  const prayer = getPrayer(content, prayerId ?? defaultPrayerId);
  return createPrayerUnit(prayer, singlePrayerKinds[prayer.id] ?? "opening");
}

function createPrayerUnit(prayer: Prayer, kind: PracticeUnit["kind"]): PracticeUnit {
  return {
    id: prayer.id,
    kind,
    prayerId: prayer.id,
    titleKo: prayer.title.ko,
    titleLa: prayer.title.la,
    segments: prayer.sentences.map((sentence, sentenceIndex) => ({
      id: `${prayer.id}:${sentenceIndex}`,
      // 표시는 강세 부호만 남긴 원문(구두점 제외), 입력 대조는 evaluateTyping이 알파벳으로 정규화한다.
      // (typing 필드는 la를 알파벳으로 나눈 사본이라 이제 표시엔 쓰지 않는다)
      latin: toDisplayText(sentence.la),
      korean: sentence.ko,
    })),
  };
}

function getPrayer(content: RosaryContent, id: string): Prayer {
  const prayer = content.prayers.find((candidate) => candidate.id === id);

  if (prayer === undefined) {
    throw new Error(`기도문 데이터에 없는 기도입니다: ${id}`);
  }

  return prayer;
}
