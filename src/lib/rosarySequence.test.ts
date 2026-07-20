import { describe, expect, it } from "vitest";
import { rosaryContent } from "../content/rosaryContent";
import { buildPracticeSequence, parsePracticeSelection } from "./rosarySequence";

describe("buildPracticeSequence", () => {
  it("builds one decade with its announcement, bead prayers, doxology, and Fatima prayer", () => {
    // Given
    const selection = parsePracticeSelection(
      new URLSearchParams("range=decade&mystery=joyful_1_annunciation"),
      new Date("2026-07-20T12:00:00+09:00"),
    );

    // When
    const sequence = buildPracticeSequence(rosaryContent, selection);

    // Then
    expect(sequence.units).toHaveLength(14);
    expect(sequence.units[0]?.kind).toBe("announcement");
    expect(sequence.units[1]?.prayerId).toBe("pater_noster");
    expect(sequence.units.filter((unit) => unit.prayerId === "ave_maria")).toHaveLength(
      10,
    );
    expect(sequence.units.at(-2)?.prayerId).toBe("gloria_patri");
    expect(sequence.units.at(-1)?.prayerId).toBe("fatima_prayer");
  });

  it("adds the complete opening prayers before a multi-decade rosary", () => {
    // Given
    const selection = parsePracticeSelection(
      new URLSearchParams("range=single-mystery&mysterySet=joyful"),
      new Date("2026-07-20T12:00:00+09:00"),
    );

    // When
    const sequence = buildPracticeSequence(rosaryContent, selection);

    // Then
    expect(sequence.units.slice(0, 7).map((unit) => unit.prayerId)).toEqual([
      "apostles_creed",
      "pater_noster",
      "ave_maria",
      "ave_maria",
      "ave_maria",
      "gloria_patri",
      "fatima_prayer",
    ]);
    expect(sequence.units.slice(2, 5).map((unit) => unit.repetitionTotal)).toEqual([
      3, 3, 3,
    ]);
    expect(new Set(sequence.units.map((unit) => unit.id)).size).toBe(
      sequence.units.length,
    );
    expect(
      sequence.units.filter((unit) => unit.prayerId === "gloria_patri"),
    ).toHaveLength(6);
    expect(
      sequence.units.filter((unit) => unit.prayerId === "fatima_prayer"),
    ).toHaveLength(6);
  });

  it("uses the three traditional mystery sets for a fifteen-decade selection", () => {
    // Given
    const selection = parsePracticeSelection(
      new URLSearchParams("range=fifteen"),
      new Date("2026-07-20T12:00:00+09:00"),
    );

    // When
    const sequence = buildPracticeSequence(rosaryContent, selection);

    // Then
    expect(sequence.decades).toHaveLength(15);
    expect(sequence.decades.map((decade) => decade.mysterySetId)).not.toContain(
      "luminous",
    );
  });

  it("uses all four mystery sets for a twenty-decade selection", () => {
    // Given
    const selection = parsePracticeSelection(
      new URLSearchParams("range=twenty"),
      new Date("2026-07-20T12:00:00+09:00"),
    );

    // When
    const sequence = buildPracticeSequence(rosaryContent, selection);

    // Then
    expect(sequence.decades).toHaveLength(20);
    expect(new Set(sequence.decades.map((decade) => decade.mysterySetId)).size).toBe(4);
  });

  it("builds a single-prayer sequence for the prayer range", () => {
    // Given
    const selection = parsePracticeSelection(
      new URLSearchParams("range=prayer&prayer=gloria_patri"),
      new Date("2026-07-20T12:00:00+09:00"),
    );

    // When
    const sequence = buildPracticeSequence(rosaryContent, selection);

    // Then
    expect(sequence.units).toHaveLength(1);
    expect(sequence.units[0]?.prayerId).toBe("gloria_patri");
    expect(sequence.units[0]?.kind).toBe("doxology");
    expect(sequence.label).toBe("영광송");
    expect(sequence.decades).toHaveLength(0);
    expect(sequence.totalSegments).toBeGreaterThan(0);
  });

  it("selects the date's default mystery when no range is provided", () => {
    // Given
    const selection = parsePracticeSelection(
      new URLSearchParams(),
      new Date("2026-07-19T12:00:00+09:00"),
    );

    // When
    const sequence = buildPracticeSequence(rosaryContent, selection);

    // Then
    expect(sequence.selection.range).toBe("today");
    expect(sequence.decades[0]?.mysterySetId).toBe("glorious");
    expect(sequence.decades).toHaveLength(5);
  });
});
