import { useEffect, useMemo, useRef, useState } from "react";
import type { PracticeUnit } from "../lib/rosarySequence";
import { buildRosaryModel, type RosaryBead } from "../lib/rosaryShape";

type ShapeUnit = Pick<PracticeUnit, "id" | "kind" | "decade">;

type RosaryCanvasProps = {
  units: readonly ShapeUnit[];
  current: number;
};

// ── 3D 배치(월드 단위: 구슬 간격 1) ──────────────────────────────────
// 고리는 기울어진 원. 원 위에서는 등각 = 등간격이라 별도 보정이 필요 없고,
// 앞뒤 가림은 z 정렬(화가 알고리즘)로 자연히 해결된다.
// 고리를 눕힌 각도. 구슬이 많을수록(15·20단) 더 눕혀 세로를 아끼고 구슬을 크게 그린다.
const BASE_TILT = (3 * Math.PI) / 180;
function tiltFor(slots: number): number {
  return Math.max((1 * Math.PI) / 180, Math.min(BASE_TILT, (BASE_TILT * 60) / slots));
}
const R_SMALL = 0.37;
const R_LARGE = 0.54;
const TAIL_PITCH = 1.08; // 꼬리 구슬 간격
const TAIL_REST_ANGLE = (-8.5 * Math.PI) / 180;
const THREAD_ATTACH_Y = 0.58;
const CRUCIFIX_FROM_FIRST_BEAD_X = 7;
const CRUCIFIX_FROM_FIRST_BEAD_Y = -0.8;
const CRUCIFIX_FROM_FIRST_BEAD_Z = 0;
const TAIL_CURVE_Y = 0.15;
const VIEW_RING_FILL = 0.78;
const VIEW_ZOOM = 1.22;
const VIEW_CAMERA_Y = 1.4;
const VIEW_VERTICAL_CENTER = 0.56;
const PULSE_MS = 520;
const SPIN_MS = 420;
const DRAG_RETURN_MS = 420;

type Projected = {
  bead: RosaryBead;
  x: number;
  y: number;
  z: number;
  scale: number;
};

function beadRadius(kind: RosaryBead["kind"]): number {
  if (kind === "large") return R_LARGE;
  if (kind === "medal") return 0.52;
  return R_SMALL;
}

function shortestDelta(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  return ((((to - from) % twoPi) + Math.PI * 3) % twoPi) - Math.PI;
}

function tailXAtSpin(
  spin: number,
  loopCount: number,
  tailCount: number,
  drop: number,
): number {
  const radius = (loopCount + 1) / (2 * Math.PI);
  const tailEndDrop = (tailCount + 1.6) * TAIL_PITCH;
  const sin = Math.sin(spin);
  const cos = Math.cos(spin);
  const attachX = radius * sin;
  const attachZ = radius * cos;
  const crucifixX =
    attachX - CRUCIFIX_FROM_FIRST_BEAD_X * cos + CRUCIFIX_FROM_FIRST_BEAD_Z * sin;
  const crucifixZ =
    attachZ + CRUCIFIX_FROM_FIRST_BEAD_X * sin + CRUCIFIX_FROM_FIRST_BEAD_Z * cos;

  const at = (t: number) => {
    const inv = 1 - t;
    return {
      x: inv * inv * attachX + 2 * inv * t * attachX + t * t * crucifixX,
      z: inv * inv * attachZ + 2 * inv * t * attachZ + t * t * crucifixZ,
    };
  };

  const samples = Array.from({ length: 33 }, (_, index) => at(index / 32));
  const lengths = [0];
  let prev = samples[0] ?? at(0);
  for (let i = 1; i < samples.length; i += 1) {
    const next = samples[i] ?? at(i / 32);
    const segment = Math.hypot(next.x - prev.x, next.z - prev.z);
    lengths.push((lengths[i - 1] ?? 0) + segment);
    prev = next;
  }

  const total = lengths[lengths.length - 1] ?? 1;
  const targetDistance =
    (Math.min(drop, tailEndDrop) / Math.max(TAIL_PITCH, tailEndDrop)) * total;
  const nextIndex = lengths.findIndex((length) => length >= targetDistance);
  if (nextIndex <= 0) {
    return samples[0]?.x ?? attachX;
  }

  const prevLength = lengths[nextIndex - 1] ?? 0;
  const nextLength = lengths[nextIndex] ?? total;
  const local =
    nextLength === prevLength
      ? 0
      : (targetDistance - prevLength) / (nextLength - prevLength);
  const t = (nextIndex - 1 + local) / 32;
  return at(t).x;
}

function spinToCenterTailBead(
  loopCount: number,
  tailCount: number,
  fromMedal: number,
): number {
  const drop = fromMedal * TAIL_PITCH;
  let bestSpin = TAIL_REST_ANGLE;
  let bestDistance = Math.abs(tailXAtSpin(bestSpin, loopCount, tailCount, drop));

  for (let i = -36; i <= 36; i += 1) {
    const spin = (i * Math.PI) / 180;
    const distance = Math.abs(tailXAtSpin(spin, loopCount, tailCount, drop));
    if (distance < bestDistance) {
      bestSpin = spin;
      bestDistance = distance;
    }
  }

  let left = bestSpin - Math.PI / 180;
  let right = bestSpin + Math.PI / 180;
  for (let i = 0; i < 16; i += 1) {
    const leftThird = left + (right - left) / 3;
    const rightThird = right - (right - left) / 3;
    const leftDistance = Math.abs(tailXAtSpin(leftThird, loopCount, tailCount, drop));
    const rightDistance = Math.abs(tailXAtSpin(rightThird, loopCount, tailCount, drop));
    if (leftDistance < rightDistance) {
      right = rightThird;
    } else {
      left = leftThird;
    }
  }

  return (left + right) / 2;
}

function spinForBead(
  bead: RosaryBead | undefined,
  loopCount: number,
  tailCount: number,
): number {
  if (bead?.place.on === "loop") {
    return -bead.place.angle;
  }
  if (bead?.place.on === "medal") {
    return 0;
  }
  if (bead?.place.on === "tail" || bead?.place.on === "crucifix") {
    return spinToCenterTailBead(loopCount, tailCount, bead.place.fromMedal);
  }
  return TAIL_REST_ANGLE;
}

export function RosaryCanvas({ units, current }: RosaryCanvasProps) {
  const model = useMemo(() => buildRosaryModel(units), [units]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // 지금 몇 바퀴째인지 — 20단처럼 같은 구슬을 여러 번 도는 경우.
  let lap = 0;
  for (const bead of model.beads) {
    bead.ranges.forEach((range, index) => {
      if (current >= range.start && index > lap) {
        lap = index;
      }
    });
  }

  function stateOf(bead: RosaryBead): "idle" | "remaining" | "current" | "complete" {
    if (bead.ranges.length === 0) {
      return "idle"; // 이 연습에서 바치지 않는 장식 구슬
    }
    const range = bead.ranges[Math.min(lap, bead.ranges.length - 1)];
    if (range === undefined || current < 0) {
      return "remaining";
    }
    if (current > range.end) return "complete";
    return current >= range.start ? "current" : "remaining";
  }

  const activeBead = model.beads.find((bead) => stateOf(bead) === "current");
  const activeKey = activeBead?.key ?? null;
  const targetSpin = spinForBead(activeBead, model.loopCount, model.tailCount);

  const [lapLabel, setLapLabel] = useState(lap);
  useEffect(() => setLapLabel(lap), [lap]);

  // 애니메이션 상태는 ref에 두고 rAF에서만 갱신한다(리렌더 없음).
  const spin = useRef(targetSpin);
  const target = useRef(targetSpin);
  const pulseStart = useRef(-1);
  const previousKey = useRef(activeKey);
  const frame = useRef(0);
  const spinOffset = useRef(0);
  const tilt = useRef(BASE_TILT);
  // 그리기 루프가 항상 최신 진행 상태를 읽도록 ref로 전달한다.
  const progress = useRef({ stateOf });

  useEffect(() => {
    progress.current = { stateOf };
  });

  // 범위가 바뀌면 구슬 수에 맞는 기울기로 되돌린다(드래그로 바꾼 시점도 초기화).
  useEffect(() => {
    tilt.current = tiltFor(model.loopCount + 1);
  }, [model]);

  useEffect(() => {
    target.current = targetSpin;
    if (activeKey !== null && activeKey !== previousKey.current) {
      pulseStart.current = performance.now();
      spinOffset.current = 0; // 다음 구슬로 넘어가면 시점을 제자리로
    }
    previousKey.current = activeKey;
  }, [activeKey, targetSpin]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) {
      return;
    }
    const context = canvas.getContext("2d");
    if (context === null) {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const style = getComputedStyle(canvas);
    const token = (name: string, fallback: string) =>
      style.getPropertyValue(name).trim() || fallback;
    const colors = {
      line: token("--line-strong", "#c9b9aa"),
      soft: "#f2ebe0",
      ghost: token("--ghost", "#b5a390"),
      brass: token("--brass", "#b0843a"),
      brassTint: token("--brass-tint", "#f4ead7"),
      wine: token("--wine", "#7a2736"),
      cord: token("--line", "#ded3c6"),
    };

    let previousTime = performance.now();
    let dragging = false;
    let returnStart = -1;
    let returnFrom = 0;

    function draw(now: number) {
      const TILT = tilt.current;
      if (canvas === null || context === null) {
        return;
      }
      const delta = Math.min(64, now - previousTime);
      previousTime = now;

      // 회전 보간
      if (reduceMotion) {
        spin.current = target.current;
      } else {
        const diff = shortestDelta(spin.current, target.current);
        spin.current += diff * Math.min(1, delta / SPIN_MS);
      }
      if (!reduceMotion && !dragging && spinOffset.current !== 0) {
        if (returnStart < 0) {
          returnStart = now;
          returnFrom = spinOffset.current;
        }
        const t = Math.min(1, (now - returnStart) / DRAG_RETURN_MS);
        const eased = 1 - (1 - t) ** 3;
        spinOffset.current = returnFrom * (1 - eased);
        if (t >= 1) {
          spinOffset.current = 0;
          returnStart = -1;
        }
      } else if (reduceMotion && !dragging) {
        spinOffset.current = 0;
        returnStart = -1;
      }

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      // 폭뿐 아니라 높이가 바뀌어도 버퍼를 다시 잡아야 한다
      // (배경 모드 전환처럼 폭은 같고 높이만 변할 때 좌표계가 어긋나 확대돼 보였다).
      if (
        canvas.width !== Math.round(width * ratio) ||
        canvas.height !== Math.round(height * ratio)
      ) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const slots = model.loopCount + 1;
      const radius = slots / (2 * Math.PI);
      const tailSpan = (model.tailCount + 1.6) * TAIL_PITCH;
      const firstTailDrop = Math.max(TAIL_PITCH, model.tailCount * TAIL_PITCH * 0.34);
      // 도입부가 고리 바깥(관찰자 쪽)으로 뻗으므로 그만큼 카메라를 물린다.
      const camera = 1.8 * radius + 3 + tailSpan;
      const scaleAt = (z: number) => camera / (camera - z);
      const sBack = scaleAt(-radius * Math.cos(TILT));

      // 어떤 회전각에서도 잘리지 않도록 여유를 둔 월드 경계
      const reach =
        radius +
        tailSpan +
        Math.abs(CRUCIFIX_FROM_FIRST_BEAD_X) +
        Math.abs(CRUCIFIX_FROM_FIRST_BEAD_Z) +
        1.5;
      const sReach = scaleAt(reach * Math.cos(TILT));
      const top = -(radius * Math.sin(TILT) + 0.8) * sBack;
      const bottom =
        (reach * Math.sin(TILT) +
          THREAD_ATTACH_Y +
          firstTailDrop +
          CRUCIFIX_FROM_FIRST_BEAD_Y +
          1.2) *
        sReach;
      const fitUnit = Math.min(width / (2 * (radius + 1)), height / (bottom - top));
      const ringUnit = (width * VIEW_RING_FILL) / (2 * radius);
      const unit = Math.min(Math.max(fitUnit, ringUnit) * VIEW_ZOOM, height * 0.22);
      const originX = width / 2;
      const originY = height * VIEW_VERTICAL_CENTER;

      const project = (x: number, y: number, z: number) => {
        const s = scaleAt(z);
        return {
          x: originX + x * s * unit,
          y: originY + (y - VIEW_CAMERA_Y) * s * unit,
          s,
        };
      };

      const medalAngle = spin.current + spinOffset.current;

      // 바닥 평면(고리가 놓인 면)의 점을 화면 3D 좌표로. 고리와 도입부가 같은 면에 놓인다.
      const onFloor = (px: number, pz: number) => ({
        x: px,
        y: pz * Math.sin(TILT),
        z: pz * Math.cos(TILT),
      });

      const buildTailGeometry = () => {
        const sin = Math.sin(medalAngle);
        const cos = Math.cos(medalAngle);
        const medalX = radius * sin;
        const medalZ = radius * cos;
        const medalFloor = onFloor(medalX, medalZ);
        const medalCenter = {
          x: medalFloor.x,
          y: medalFloor.y - THREAD_ATTACH_Y * 0.12,
          z: medalFloor.z,
        };
        const attachX = medalCenter.x;
        const attachY = medalCenter.y + beadRadius("medal") * 1.15;
        const attachZ = medalCenter.z;
        const firstX = attachX;
        const firstY = attachY + firstTailDrop;
        const firstZ = medalFloor.z;
        const localLeftX = -cos;
        const localLeftZ = sin;
        const localOutX = sin;
        const localOutZ = cos;
        const crucifixX =
          firstX +
          CRUCIFIX_FROM_FIRST_BEAD_X * localLeftX +
          CRUCIFIX_FROM_FIRST_BEAD_Z * localOutX;
        const crucifixY = firstY + CRUCIFIX_FROM_FIRST_BEAD_Y;
        const crucifixZ =
          firstZ +
          CRUCIFIX_FROM_FIRST_BEAD_X * localLeftZ +
          CRUCIFIX_FROM_FIRST_BEAD_Z * localOutZ;
        const controlX = attachX;
        const controlY = attachY + firstTailDrop + TAIL_CURVE_Y;
        const controlZ = attachZ;

        const at = (t: number) => {
          const inv = 1 - t;
          const floorPoint = onFloor(
            inv * inv * attachX + 2 * inv * t * controlX + t * t * crucifixX,
            inv * inv * attachZ + 2 * inv * t * controlZ + t * t * crucifixZ,
          );
          return {
            x: floorPoint.x,
            y: inv * inv * attachY + 2 * inv * t * controlY + t * t * crucifixY,
            z: floorPoint.z,
          };
        };

        const samples = Array.from({ length: 33 }, (_, index) => at(index / 32));
        const lengths = [0];
        let prev = at(0);
        for (let i = 1; i < 33; i += 1) {
          const next = at(i / 32);
          const segment = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
          lengths.push((lengths[i - 1] ?? 0) + segment);
          prev = next;
        }
        const total = lengths[lengths.length - 1] ?? 1;
        const atDistance = (distance: number) => {
          const targetDistance = Math.max(0, Math.min(total, distance));
          const nextIndex = lengths.findIndex((length) => length >= targetDistance);
          if (nextIndex <= 0) {
            return samples[0] ?? at(0);
          }
          const prevLength = lengths[nextIndex - 1] ?? 0;
          const nextLength = lengths[nextIndex] ?? total;
          const local =
            nextLength === prevLength
              ? 0
              : (targetDistance - prevLength) / (nextLength - prevLength);
          const t = (nextIndex - 1 + local) / 32;
          return at(t);
        };

        return { atDistance, medalCenter, total };
      };
      const tailGeometry = buildTailGeometry();
      const tailEndDrop = (model.tailCount + 1.6) * TAIL_PITCH;
      const tailPoint = (drop: number) =>
        tailGeometry.atDistance(
          (Math.min(drop, tailEndDrop) / Math.max(TAIL_PITCH, tailEndDrop)) *
            tailGeometry.total,
        );

      const placed: Projected[] = model.beads.map((bead) => {
        if (bead.place.on === "medal") {
          // 마름모(메달)의 화면 중심 좌표는 여기서 정해진다.
          const p = project(
            tailGeometry.medalCenter.x,
            tailGeometry.medalCenter.y,
            tailGeometry.medalCenter.z,
          );
          return { bead, x: p.x, y: p.y, z: tailGeometry.medalCenter.z, scale: p.s };
        }
        if (bead.place.on === "loop") {
          const angle = bead.place.angle + spin.current + spinOffset.current;
          const x = radius * Math.sin(angle);
          const y = radius * Math.cos(angle) * Math.sin(TILT);
          const z = radius * Math.cos(angle) * Math.cos(TILT);
          const p = project(x, y, z);
          return { bead, x: p.x, y: p.y, z, scale: p.s };
        }
        const drop =
          bead.place.on === "tail" || bead.place.on === "crucifix"
            ? bead.place.fromMedal * TAIL_PITCH
            : 0;
        // 휘게 함 — 도입부 구슬을 바닥 위 곡선에 올린다.
        const world = tailPoint(drop);
        const p = project(world.x, world.y, world.z);
        return { bead, x: p.x, y: p.y, z: world.z, scale: p.s };
      });

      // 줄: 고리 + 도입부(구슬보다 먼저 그려 뒤에 깔린다)
      context.strokeStyle = colors.cord;
      context.lineWidth = Math.max(0.6, 0.06 * unit);
      context.beginPath();
      for (let i = 0; i <= 96; i += 1) {
        const angle = (i / 96) * Math.PI * 2 + spin.current + spinOffset.current;
        const p = project(
          radius * Math.sin(angle),
          radius * Math.cos(angle) * Math.sin(TILT),
          radius * Math.cos(angle) * Math.cos(TILT),
        );
        if (i === 0) context.moveTo(p.x, p.y);
        else context.lineTo(p.x, p.y);
      }
      context.stroke();
      if (model.tailCount > 0) {
        // 휘게 함 — 도입부 줄도 같은 곡선을 따라 그린다(직선 하나가 아니라 폴리라인).
        context.beginPath();
        for (let i = 0; i <= 24; i += 1) {
          const world = tailPoint((i / 24) * tailSpan);
          const p = project(world.x, world.y, world.z);
          if (i === 0) context.moveTo(p.x, p.y);
          else context.lineTo(p.x, p.y);
        }
        context.stroke();
      }

      // 화가 알고리즘: 먼 것부터 그려 앞 구슬이 뒤를 가린다.
      placed.sort((a, b) => a.z - b.z);

      const pulse =
        pulseStart.current < 0 || reduceMotion
          ? 0
          : Math.max(0, 1 - (now - pulseStart.current) / PULSE_MS);

      for (const item of placed) {
        const state = progress.current.stateOf(item.bead);
        const isMajor = item.bead.kind === "large";
        const isMedal = item.bead.kind === "medal";
        // 뒷줄(멀리 있는 구슬)은 흐리게 — 앞줄 구슬이 또렷하게 구분된다.
        const depth = (item.z / (radius * Math.cos(TILT)) + 1) / 2;
        const far = 0.34 + 0.66 * Math.max(0, Math.min(1, depth));
        context.globalAlpha = state === "idle" ? 0.28 : far;

        if (item.bead.kind === "crucifix") {
          const size = 1.1 * item.scale * unit;
          context.strokeStyle = state === "current" ? colors.brass : colors.wine;
          context.lineWidth = Math.max(1, 0.16 * item.scale * unit);
          context.lineCap = "round";
          context.beginPath();
          context.moveTo(item.x, item.y - size * 0.55);
          context.lineTo(item.x, item.y + size * 0.75);
          context.moveTo(item.x - size * 0.38, item.y - size * 0.1);
          context.lineTo(item.x + size * 0.38, item.y - size * 0.1);
          context.stroke();
          context.globalAlpha = 1;
          continue;
        }

        let r = beadRadius(item.bead.kind) * item.scale * unit;
        if (state === "current" && pulse > 0) {
          r *= 1 + 0.28 * Math.sin(Math.PI * (1 - pulse));
        }

        let fill = colors.soft;
        let stroke = colors.ghost;
        if (state === "complete") {
          fill = isMajor || isMedal ? colors.brass : colors.ghost;
          stroke = fill;
        } else if (state === "current") {
          fill = colors.brassTint;
          stroke = colors.brass;
        } else if (isMajor || isMedal) {
          fill = colors.brassTint;
          stroke = colors.brass;
        }

        // 현재 구슬 광륜
        if (state === "current") {
          context.beginPath();
          context.arc(item.x, item.y, r * (1.7 + 0.6 * pulse), 0, Math.PI * 2);
          context.fillStyle = colors.brass;
          context.globalAlpha = 0.16 * (0.4 + pulse);
          context.fill();
          context.globalAlpha = 1;
        }

        // 입체감: 왼쪽 위에서 빛이 오는 방사형 그러데이션
        const gradient = context.createRadialGradient(
          item.x - r * 0.35,
          item.y - r * 0.4,
          r * 0.1,
          item.x,
          item.y,
          r,
        );
        gradient.addColorStop(0, "rgba(255,255,255,0.85)");
        gradient.addColorStop(0.35, fill);
        gradient.addColorStop(1, fill);

        context.beginPath();
        if (isMedal) {
          // 마름모(메달) 모양을 그리는 곳.
          context.moveTo(item.x, item.y - r);
          context.lineTo(item.x + r, item.y);
          context.lineTo(item.x, item.y + r);
          context.lineTo(item.x - r, item.y);
          context.closePath();
        } else {
          context.arc(item.x, item.y, r, 0, Math.PI * 2);
        }
        context.fillStyle = gradient;
        context.fill();
        context.strokeStyle = stroke;
        context.lineWidth = Math.max(0.7, r * 0.2);
        context.stroke();
        context.globalAlpha = 1;
      }

      frame.current = window.requestAnimationFrame(draw);
    }

    let lastX = 0;
    const onDown = (event: PointerEvent) => {
      dragging = true;
      returnStart = -1;
      lastX = event.clientX;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) {
        return;
      }
      spinOffset.current += ((event.clientX - lastX) / 140) * Math.PI;
      lastX = event.clientX;
    };
    const onUp = (event: PointerEvent) => {
      dragging = false;
      spinOffset.current = shortestDelta(0, spinOffset.current);
      returnStart = performance.now();
      returnFrom = spinOffset.current;
      canvas.releasePointerCapture(event.pointerId);
      canvas.style.cursor = "grab";
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    frame.current = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(frame.current);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
    // 진행 상태는 progress ref로 읽으므로 모델이 바뀔 때만 루프를 다시 만든다.
  }, [model]);

  return (
    <div className="rosary-shape-wrap">
      <div aria-hidden="true" className="rosary-canvas-frame">
        <canvas className="rosary-canvas" ref={canvasRef} />
      </div>
      {model.lapCount > 1 ? (
        <p className="rosary-lap">
          묵주 {lapLabel + 1} / {model.lapCount}바퀴
        </p>
      ) : null}
    </div>
  );
}
