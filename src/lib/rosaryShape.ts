import type { PracticeUnit } from "./rosarySequence";

// 실물 묵주의 구슬 모델(순수 함수). 화면 좌표는 만들지 않는다 —
// 3D 배치와 투영은 RosaryCanvas가 맡고, 여기서는 "어떤 구슬이 몇 개, 어디에 달렸는가"만 정한다.
// 설계 근거는 docs/rosary-progress-visualization-requirements.md 13장.
//
// 핵심: 기도 유닛과 구슬은 1:1이 아니다. 신비 묵상·영광송·구원을 비는 기도는
// 구슬을 넘기지 않으므로 새 구슬을 만들지 않고 이웃 구슬에 머문다(13.2).
//   사도신경 → 십자고상 / 주님의 기도 → 큰 구슬 / 성모송 → 작은 구슬 / 성모 찬송 → 메달
// 그 결과 5단 = 구슬 59개로 실물과 정확히 일치한다.
//
// 묵주 종류는 단 수만큼 고리에 그대로 단다: 1단 15알 · 5단 59알 · 15단 169알 · 20단 224알.

type Kind = PracticeUnit["kind"];

export type ShapeUnit = Pick<PracticeUnit, "id" | "kind" | "decade">;

// 한 구슬이 담당하는 유닛 구간. 20단처럼 같은 구슬을 여러 바퀴 도는 경우 바퀴마다 하나씩.
export type UnitRange = { readonly start: number; readonly end: number };

export type BeadPlace =
  // 고리 위: 메달을 0으로 두고 시계 방향으로 도는 각도(라디안)
  | { readonly on: "loop"; readonly angle: number }
  // 도입부: 메달에서 십자고상 쪽으로 몇 번째인지(1부터)
  | { readonly on: "tail"; readonly fromMedal: number }
  | { readonly on: "medal" }
  | { readonly on: "crucifix"; readonly fromMedal: number };

export type RosaryBead = {
  readonly key: string;
  readonly kind: Kind | "crucifix" | "medal";
  readonly ranges: readonly UnitRange[];
  readonly place: BeadPlace;
};

export type RosaryModel = {
  readonly beads: readonly RosaryBead[];
  readonly loopCount: number; // 고리에 달린 구슬 수
  readonly tailCount: number; // 도입부 구슬 수
  readonly lapCount: number; // 고리를 도는 횟수(20단이면 4)
  readonly loopDecades: number; // 고리에 실제로 달린 단 수
};

function makesBead(kind: Kind): boolean {
  return kind === "large" || kind === "small";
}

type BeadDraft = {
  key: string;
  kind: Kind | "crucifix" | "medal";
  ranges: UnitRange[];
  onLoop: boolean;
};

// 기도 유닛을 실물 구슬로 접는다. 구슬을 만들지 않는 기도는 이웃 구슬의 구간에 흡수된다.
function foldUnitsIntoBeads(
  units: readonly ShapeUnit[],
  loopDecades: number,
): { drafts: BeadDraft[]; crucifix?: BeadDraft; medal?: BeadDraft } {
  const byKey = new Map<string, BeadDraft>();
  const drafts: BeadDraft[] = [];
  let crucifix: BeadDraft | undefined;
  let medal: BeadDraft | undefined;

  let decadeIndex = -1;
  let decadeKey: string | undefined;
  let positionInDecade = 0;
  let currentBead: BeadDraft | undefined;
  let pendingStart: number | undefined; // 신비 묵상처럼 다음 구슬에 붙는 기도

  units.forEach((unit, index) => {
    if (unit.decade !== undefined) {
      const key = `${unit.decade}`;
      if (key !== decadeKey) {
        decadeKey = key;
        decadeIndex += 1;
        positionInDecade = 0;
      }
    }

    if (!makesBead(unit.kind) && unit.kind !== "opening" && unit.kind !== "closing") {
      if (unit.kind === "announcement") {
        // 신비 묵상은 그 단의 큰 구슬에서 알린다 → 다음 구슬에 붙인다.
        pendingStart ??= index;
      } else if (currentBead !== undefined) {
        // 영광송·구원기도는 직전 구슬에서 이어 바친다.
        const last = currentBead.ranges[currentBead.ranges.length - 1];
        if (last !== undefined) {
          currentBead.ranges[currentBead.ranges.length - 1] = {
            start: last.start,
            end: index,
          };
        }
      } else {
        pendingStart ??= index;
      }
      return;
    }

    let key: string;
    let kind: BeadDraft["kind"] = unit.kind;
    let onLoop = false;
    if (unit.kind === "opening") {
      key = "crucifix";
      kind = "crucifix";
    } else if (unit.kind === "closing") {
      key = "medal";
      kind = "medal";
    } else if (unit.decade === undefined) {
      key = `tail:${index}`;
    } else if (decadeIndex === 0 && positionInDecade === 0) {
      // 첫 단의 주님의 기도 구슬은 실물에서 중앙 연결부(메달)와 한 몸이다.
      key = "medal";
      kind = "medal";
      positionInDecade += 1;
    } else {
      key = `loop:${decadeIndex % loopDecades}:${positionInDecade}`;
      positionInDecade += 1;
      onLoop = true;
    }

    let bead = byKey.get(key);
    if (bead === undefined) {
      bead = { key, kind, ranges: [], onLoop };
      byKey.set(key, bead);
      if (kind === "crucifix") {
        crucifix = bead;
      } else if (kind === "medal") {
        medal = bead;
      } else {
        drafts.push(bead);
      }
    }
    bead.ranges.push({ start: pendingStart ?? index, end: index });
    pendingStart = undefined;
    currentBead = bead;
  });

  return {
    drafts,
    ...(crucifix !== undefined ? { crucifix } : {}),
    ...(medal !== undefined ? { medal } : {}),
  };
}

// 이 연습에서 바치지 않는 부분(예: 한 단만 연습할 때의 도입부)도 실물 형상을 위해
// 흐린 장식 구슬로 채운다. ranges가 비어 있으면 "바치지 않는 구슬"이다.
function decoration(key: string, kind: BeadDraft["kind"]): BeadDraft {
  return { key, kind, ranges: [], onLoop: false };
}

export function buildRosaryModel(units: readonly ShapeUnit[]): RosaryModel {
  const decadeKeys: string[] = [];
  units.forEach((unit) => {
    if (unit.decade !== undefined) {
      const key = `${unit.decade}`;
      if (decadeKeys[decadeKeys.length - 1] !== key) {
        decadeKeys.push(key);
      }
    }
  });
  // 1·5·15·20단 모두 그 단 수만큼 고리에 그대로 단다(바퀴로 접지 않는다).
  const decadeCount = decadeKeys.length;
  const loopDecades = decadeCount;
  const lapCount = 1;

  const folded = foldUnitsIntoBeads(units, loopDecades === 0 ? 1 : loopDecades);
  const loopDrafts = folded.drafts.filter((draft) => draft.onLoop);
  let tailDrafts = folded.drafts.filter((draft) => !draft.onLoop);
  let crucifix = folded.crucifix;
  let medal = folded.medal;

  // 고리가 있는데 도입부가 없으면(한 단만 연습) 실물 묵주 모양이 되도록 장식으로 채운다.
  if (loopDrafts.length > 0) {
    if (tailDrafts.length === 0) {
      tailDrafts = [
        decoration("deco:large", "large"),
        decoration("deco:small1", "small"),
        decoration("deco:small2", "small"),
        decoration("deco:small3", "small"),
      ];
    }
    crucifix ??= decoration("deco:crucifix", "crucifix");
    medal ??= decoration("deco:medal", "medal");
  }

  const beads: RosaryBead[] = [];

  // 고리: 메달을 포함해 둘레를 균등 분할한다(원 위에서는 등각 = 등간격).
  const slots = loopDrafts.length + 1;
  if (medal !== undefined) {
    beads.push({
      key: medal.key,
      kind: medal.kind,
      ranges: medal.ranges,
      place: { on: "medal" },
    });
  }
  loopDrafts.forEach((draft, index) => {
    beads.push({
      key: draft.key,
      kind: draft.kind,
      ranges: draft.ranges,
      place: { on: "loop", angle: (2 * Math.PI * (index + 1)) / slots },
    });
  });

  // 도입부: 메달에서 십자고상 쪽으로 내려간다(유닛 순서의 역순이 메달에 가깝다).
  tailDrafts.forEach((draft, index) => {
    beads.push({
      key: draft.key,
      kind: draft.kind,
      ranges: draft.ranges,
      place: { on: "tail", fromMedal: tailDrafts.length - index },
    });
  });
  if (crucifix !== undefined) {
    beads.push({
      key: crucifix.key,
      kind: crucifix.kind,
      ranges: crucifix.ranges,
      place: { on: "crucifix", fromMedal: tailDrafts.length + 1.6 },
    });
  }

  return {
    beads,
    loopCount: loopDrafts.length,
    tailCount: tailDrafts.length,
    lapCount,
    loopDecades,
  };
}
