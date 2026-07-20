import { z } from "zod";
import rosaryJson from "../../data/rosary-content.ko-la.json";

const localizedTitleSchema = z.object({
  ko: z.string(),
  la: z.string(),
  en: z.string().optional(),
});

const mysterySchema = z.object({
  id: z.string(),
  decade: z.number(),
  title: localizedTitleSchema,
  announcement: z.object({
    koOfficial: z.string(),
    la: z.string(),
  }),
});

const mysterySetSchema = z.object({
  id: z.string(),
  title: localizedTitleSchema,
  defaultDays: z.array(z.string()),
  mysteries: z.array(mysterySchema),
});

const prayerSentenceSchema = z.object({
  la: z.string().min(1),
  ko: z.string().min(1),
  typing: z.array(z.string().min(1)).min(1),
});

const prayerSchema = z.object({
  id: z.string(),
  type: z.string(),
  classification: z.string().optional(),
  title: localizedTitleSchema,
  sentences: z.array(prayerSentenceSchema).min(1),
});

const rosaryContentSchema = z.object({
  title: localizedTitleSchema,
  typingPolicy: z.object({
    keyboard: z.object({
      rows: z.array(z.string()),
    }),
  }),
  mysterySets: z.array(mysterySetSchema),
  prayers: z.array(prayerSchema),
});

export type MysterySet = z.infer<typeof mysterySetSchema>;
export type Prayer = z.infer<typeof prayerSchema>;
export type RosaryContent = z.infer<typeof rosaryContentSchema>;

export const rosaryContent = rosaryContentSchema.parse(rosaryJson);

export function getPrayerById(id: string): Prayer {
  const prayer = rosaryContent.prayers.find((candidate) => candidate.id === id);

  if (prayer === undefined) {
    throw new Error(`Prayer was not found: ${id}`);
  }

  return prayer;
}

export function getTodayMysterySet(date: Date): MysterySet {
  const dayNames = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const dayName = dayNames[date.getDay()];

  const matchingSet = rosaryContent.mysterySets.find((mysterySet) =>
    mysterySet.defaultDays.includes(dayName ?? ""),
  );

  const fallback = rosaryContent.mysterySets[0];

  if (matchingSet !== undefined) {
    return matchingSet;
  }

  if (fallback !== undefined) {
    return fallback;
  }

  throw new Error("Mystery sets are empty.");
}
