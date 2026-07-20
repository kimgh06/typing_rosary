import { describe, expect, it } from "vitest";
import {
  evaluateTyping,
  filterTypingInput,
  getTypingGuide,
  normalizeForTyping,
} from "./typing";

describe("typing helpers", () => {
  it("normalizes Latin prayer text into alphabet-and-space input targets", () => {
    expect(normalizeForTyping("Ave María, grátia plena.")).toBe(
      "ave maria gratia plena",
    );
    expect(normalizeForTyping("Cæli et œconomia")).toBe("caeli et oeconomia");
  });

  it("filters user input down to Latin alphabet keys and spaces", () => {
    expect(filterTypingInput("Ave 123 마리아!")).toBe("Ave  ");
    expect(filterTypingInput("pater noster")).toBe("pater noster");
  });

  it("keeps word boundaries in the visual typing guide", () => {
    expect(getTypingGuide("Ave María, grátia plena.")).toBe("Ave Maria gratia plena");
    expect(getTypingGuide("Cæli et œconomia")).toBe("Caeli et oeconomia");
  });

  it("requires spaces between words", () => {
    expect(evaluateTyping("Pater noster", "pater").isCorrectPrefix).toBe(true);
    expect(evaluateTyping("Pater noster", "pater ").isCorrectPrefix).toBe(true);
    expect(evaluateTyping("Pater noster", "paternoster").isCorrectPrefix).toBe(false);
    expect(evaluateTyping("Pater noster", "pater").nextCharacter).toBe(" ");
  });

  it("detects correct prefixes and completion", () => {
    expect(evaluateTyping("Pater noster", "pax").isCorrectPrefix).toBe(false);
    expect(evaluateTyping("Pater noster", "pater noster").isComplete).toBe(true);
    expect(evaluateTyping("Amen.", "amen").isComplete).toBe(true);
  });
});
