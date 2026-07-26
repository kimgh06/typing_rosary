import { describe, expect, it } from "vitest";
import { buildRosaryModel, type RosaryBead, type ShapeUnit } from "./rosaryShape";

// 앱의 실제 시퀀스와 같은 구성으로 유닛을 만든다(rosarySequence.ts 기준).
// 도입부: 사도신경 · 주님의 기도 · 성모송×3 · 영광송 · 구원기도
// 각 단: 신비 묵상 · 주님의 기도 · 성모송×10 · 영광송 · 구원기도
// 마침: 성모 찬송
function buildUnits(decades: number, options?: { onlyDecades?: boolean }): ShapeUnit[] {
  const units: ShapeUnit[] = options?.onlyDecades
    ? []
    : [
        { id: "creed", kind: "opening" },
        { id: "open-of", kind: "large" },
        { id: "open-ave1", kind: "small" },
        { id: "open-ave2", kind: "small" },
        { id: "open-ave3", kind: "small" },
        { id: "open-gloria", kind: "doxology" },
        { id: "open-fatima", kind: "intercession" },
      ];
  for (let d = 0; d < decades; d += 1) {
    const decade = (d % 5) + 1; // 20단은 5단 신비가 네 번 반복된다
    units.push({ id: `ann${d}`, kind: "announcement", decade });
    units.push({ id: `of${d}`, kind: "large", decade });
    for (let a = 0; a < 10; a += 1) {
      units.push({ id: `ave${d}-${a}`, kind: "small", decade });
    }
    units.push({ id: `gloria${d}`, kind: "doxology", decade });
    units.push({ id: `fatima${d}`, kind: "intercession", decade });
  }
  if (options?.onlyDecades !== true) {
    units.push({ id: "salve", kind: "closing" });
  }
  return units;
}

const beads = (list: readonly RosaryBead[]) =>
  list.filter((bead) => bead.kind === "large" || bead.kind === "small");

describe("buildRosaryModel — 실물 묵주 재현", () => {
  it("5단은 실물 그대로 — 성모송 53알, 주님의 기도 6(첫 하나는 메달과 한 몸)", () => {
    const model = buildRosaryModel(buildUnits(5));
    const all = beads(model.beads);
    expect(all.filter((bead) => bead.kind === "small")).toHaveLength(53);
    // 첫 단의 주님의 기도는 메달에 합쳐지므로 별도 구슬은 5개
    expect(all.filter((bead) => bead.kind === "large")).toHaveLength(5);
    expect(all).toHaveLength(58);
    expect(model.beads.filter((bead) => bead.kind === "crucifix")).toHaveLength(1);
    expect(model.beads.filter((bead) => bead.kind === "medal")).toHaveLength(1);
    expect(model.loopCount).toBe(54);
    expect(model.tailCount).toBe(4);
  });

  it("메달은 성모 찬송과 첫 단의 주님의 기도를 함께 담당한다", () => {
    const units = buildUnits(5);
    const model = buildRosaryModel(units);
    const medal = model.beads.find((bead) => bead.kind === "medal");
    const covers = (id: string) => {
      const index = units.findIndex((unit) => unit.id === id);
      return medal?.ranges.some((range) => index >= range.start && index <= range.end);
    };
    expect(covers("of0")).toBe(true); // 첫 단 주님의 기도
    expect(covers("salve")).toBe(true); // 성모 찬송
  });

  it("1단 14알 · 15단 168알 — 단 수만큼 고리에 달린다", () => {
    expect(beads(buildRosaryModel(buildUnits(1)).beads)).toHaveLength(14);
    expect(beads(buildRosaryModel(buildUnits(15)).beads)).toHaveLength(168);
    expect(buildRosaryModel(buildUnits(15)).loopDecades).toBe(15);
  });

  it("20단은 20단이 그대로 달린 묵주다(한 바퀴)", () => {
    const model = buildRosaryModel(buildUnits(20));
    expect(beads(model.beads)).toHaveLength(223); // 도입부 4 + 고리 219
    expect(model.loopCount).toBe(219);
    expect(model.loopDecades).toBe(20);
    expect(model.lapCount).toBe(1);
    // 큰 구슬: 도입부 1 + 고리 19 (첫 단의 하나는 메달이 겸한다)
    expect(model.beads.filter((bead) => bead.kind === "large")).toHaveLength(20);
  });

  it("한 단만 연습해도 실물 형상을 위해 도입부를 장식으로 채운다", () => {
    const model = buildRosaryModel(buildUnits(1, { onlyDecades: true }));
    expect(beads(model.beads)).toHaveLength(14); // 고리 10 + 도입부 4
    expect(model.beads.some((bead) => bead.kind === "crucifix")).toBe(true);
    expect(model.beads.some((bead) => bead.kind === "medal")).toBe(true);
    // 바치지 않는 부분은 담당 구간이 없다(화면에서 흐리게 표시).
    const decoration = model.beads.filter((bead) => bead.ranges.length === 0);
    // 도입부 큰1 + 작은3 + 십자고상. 메달은 첫 단의 주님의 기도를 담당하므로 제외.
    expect(decoration.length).toBe(5);
  });

  it("구슬을 넘기지 않는 기도는 새 구슬을 만들지 않고 이웃 구슬에 머문다", () => {
    const units = buildUnits(1);
    const model = buildRosaryModel(units);
    const indexOf = (id: string) => units.findIndex((unit) => unit.id === id);
    const beadCovering = (unitIndex: number) =>
      model.beads.find((bead) =>
        bead.ranges.some((range) => unitIndex >= range.start && unitIndex <= range.end),
      );

    // 신비 묵상은 그 단의 큰 구슬(주님의 기도)에서 알린다.
    expect(beadCovering(indexOf("ann0"))?.key).toBe(beadCovering(indexOf("of0"))?.key);
    // 영광송·구원기도는 직전 성모송 구슬에서 이어 바친다.
    expect(beadCovering(indexOf("gloria0"))?.key).toBe(
      beadCovering(indexOf("ave0-9"))?.key,
    );
    expect(beadCovering(indexOf("fatima0"))?.key).toBe(
      beadCovering(indexOf("ave0-9"))?.key,
    );
    // 사도신경은 십자고상, 성모 찬송은 메달.
    expect(beadCovering(indexOf("creed"))?.kind).toBe("crucifix");
    expect(beadCovering(indexOf("salve"))?.kind).toBe("medal");
  });

  it("고리 구슬은 메달을 0으로 두고 둘레를 균등 분할한다", () => {
    const model = buildRosaryModel(buildUnits(5));
    const angles = model.beads
      .map((bead) => (bead.place.on === "loop" ? bead.place.angle : null))
      .filter((angle): angle is number => angle !== null)
      .sort((a, b) => a - b);
    expect(angles).toHaveLength(54);
    const step = (2 * Math.PI) / 55; // 메달 포함 55칸
    angles.forEach((angle, index) => {
      expect(angle).toBeCloseTo(step * (index + 1), 6);
    });
  });

  it("도입부는 메달에서 십자고상 쪽으로 순서대로 매달린다", () => {
    const model = buildRosaryModel(buildUnits(5));
    const tail = model.beads.filter((bead) => bead.place.on === "tail");
    expect(tail).toHaveLength(4);
    // 유닛 순서상 마지막 성모송이 메달에 가장 가깝다.
    const drops = tail.map((bead) =>
      bead.place.on === "tail" ? bead.place.fromMedal : 0,
    );
    expect(drops).toEqual([4, 3, 2, 1]);
    const crucifix = model.beads.find((bead) => bead.kind === "crucifix");
    expect(
      crucifix?.place.on === "crucifix" ? crucifix.place.fromMedal : 0,
    ).toBeGreaterThan(Math.max(...drops));
  });

  it("단이 없으면 고리 없이 구슬만 만든다(폴백)", () => {
    const model = buildRosaryModel([{ id: "p", kind: "small" }]);
    expect(beads(model.beads)).toHaveLength(1);
    expect(model.loopCount).toBe(0);
  });
});
