"use client";

import { Edges, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { apart, meantPlace, quarterTurns, reach, solids, type PartId, type Slot, type StoolDef } from "@/lib/wood";
import { LIT, REFUSED, ROOM, TIMBER } from "./timber";

/** Distance between the two benches, in millimetres like everything else here. */
const GAP = 540;
const SLAB = 450;
/** Where the camera looks, and the direction it looks from. */
const AIM: THREE.Vector3Tuple = [GAP / 2, 150, 0];
const FROM = new THREE.Vector3(0.34, 0.4, 0.85).normalize();

export interface SceneProps {
  stool: StoolDef;
  /** Places the engine reports as filled, on the main bench and on the side bench. */
  onA: readonly string[];
  onB: readonly string[];
  bench: "A" | "B";
  part: PartId | null;
  turn: number;
  exploded: boolean;
  /** The last move the engine refused, shown for a moment where it was tried. */
  refused: { n: number; slot: string; bench: "A" | "B"; part: PartId; turn: number } | null;
  inspect: string | null;
  night: boolean;
  labels: { A: string; B: string };
  onPlace: (slot: string) => void;
  onInspect: (slot: string | null) => void;
}

/** Long, uneven streaks: enough to read the direction of the grain. */
function grain(): THREE.CanvasTexture {
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 256, 256);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 150; i++) {
    const y = random() * 256;
    ctx.strokeStyle = `rgba(70,35,10,${0.05 + random() * 0.2})`;
    ctx.lineWidth = 0.6 + random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(80, y + (random() - 0.5) * 10, 170, y + (random() - 0.5) * 10, 256, y + (random() - 0.5) * 6);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/**
 * A name plate drawn into the scene itself: always facing the viewer, always the same size on screen.
 * It is a texture, not a DOM node, so the scene stays one canvas with nothing floating over it.
 */
function Plate({ text, at, lit, night }: { text: string; at: THREE.Vector3Tuple; lit: boolean; night: boolean }) {
  const height = useThree((s) => s.size.height);
  const fov = useThree((s) => (s.camera as THREE.PerspectiveCamera).fov);
  const invalidate = useThree((s) => s.invalidate);
  const [plate, setPlate] = useState<{ texture: THREE.CanvasTexture; w: number; h: number } | null>(null);
  useEffect(() => {
    let alive = true;
    let made: THREE.CanvasTexture | null = null;
    const room = night ? ROOM.night : ROOM.day;
    const draw = () => {
      if (!alive) return;
      const k = 3;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d")!;
      const font = `600 ${12 * k}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(text).width / k) + 18;
      const h = 24;
      canvas.width = w * k;
      canvas.height = h * k;
      ctx.fillStyle = lit ? LIT : room.plate;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = lit ? ROOM.lit.rim : room.rim;
      ctx.lineWidth = k * 2;
      ctx.strokeRect(0, 0, canvas.width, canvas.height);
      ctx.font = font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = lit ? ROOM.lit.ink : room.ink;
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + k);
      made?.dispose();
      made = new THREE.CanvasTexture(canvas);
      made.colorSpace = THREE.SRGBColorSpace;
      made.minFilter = THREE.LinearFilter;
      made.generateMipmaps = false;
      setPlate({ texture: made, w, h });
      invalidate();
    };
    draw();
    // the page's own typeface may still be on its way the first time a bench opens
    void document.fonts?.ready.then(draw);
    return () => {
      alive = false;
      made?.dispose();
    };
  }, [text, lit, night, invalidate]);
  if (!plate) return null;
  const px = (2 * Math.tan((fov * Math.PI) / 360)) / Math.max(1, height);
  return (
    <sprite position={at} scale={[plate.w * px, plate.h * px, 1]} center={[0, 0.5]} renderOrder={5}>
      <spriteMaterial map={plate.texture} sizeAttenuation={false} depthTest={false} toneMapped={false} />
    </sprite>
  );
}

/** Eases a group towards a position, and keeps asking for frames until it gets there. */
function useGlide(target: THREE.Vector3Tuple, from?: THREE.Vector3Tuple) {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const started = useRef(false);
  const [tx, ty, tz] = target;
  useEffect(() => {
    invalidate();
  }, [tx, ty, tz, invalidate]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    if (!started.current) {
      started.current = true;
      g.position.set(...(from ?? target));
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 11);
    g.position.x += (tx - g.position.x) * k;
    g.position.y += (ty - g.position.y) * k;
    g.position.z += (tz - g.position.z) * k;
    if (Math.abs(tx - g.position.x) + Math.abs(ty - g.position.y) + Math.abs(tz - g.position.z) > 0.2) invalidate();
    else g.position.set(tx, ty, tz);
  });
  return ref;
}

/** One part, made of its solids. `flat` draws it as a see-through shape (a place, a preview, a refusal). */
function Timber({
  kind,
  stool,
  wood,
  flat,
  edge,
}: {
  kind: PartId;
  stool: StoolDef;
  wood?: THREE.Texture;
  flat?: { color: string; opacity: number };
  edge?: string;
}) {
  const parts = useMemo(() => solids(kind, stool), [kind, stool]);
  return (
    <>
      {parts.map((s, i) => (
        <mesh key={i} position={s.at}>
          <boxGeometry args={s.size} />
          {flat ? (
            <meshBasicMaterial
              color={flat.color}
              transparent
              opacity={s.tone === "dark" ? Math.min(1, flat.opacity * 3) : flat.opacity}
              depthWrite={false}
            />
          ) : (
            <meshStandardMaterial
              color={s.tone === "dark" ? TIMBER.hollow : s.tone === "end" ? TIMBER.end : TIMBER[kind]}
              map={s.tone === "wood" ? wood : undefined}
              roughness={0.82}
              metalness={0}
            />
          )}
          {i === 0 && (
            <Edges threshold={20} color={edge ?? (flat ? flat.color : TIMBER.edge)} lineWidth={edge ? 2.5 : 1} />
          )}
        </mesh>
      ))}
    </>
  );
}

function Placed({
  slot,
  bench,
  stool,
  exploded,
  wood,
  upright,
  selected,
  onInspect,
}: {
  slot: Slot;
  bench: "A" | "B";
  stool: StoolDef;
  exploded: boolean;
  wood: THREE.Texture;
  upright: THREE.Texture;
  selected: boolean;
  onInspect: (slot: string | null) => void;
}) {
  const off = apart(slot, exploded ? 1 : 0);
  const base = bench === "B" ? GAP : 0;
  const target: THREE.Vector3Tuple = [slot.at[0] + off[0] + base, slot.at[1] + off[1], slot.at[2] + off[2]];
  const ref = useGlide(target, [target[0], target[1] + 150, target[2]]);
  // the mortise for the stretcher is cut on the face that looks along the front or the back
  const inner = Math.sign(slot.at[0]) || 1;
  const stretcher = stool.slots.find((s) => s.part === "stretcher");
  const cut = stool.parts.stretcher;
  return (
    <group
      ref={ref}
      // what is behind a part cannot be pointed at
      onPointerMove={(e: ThreeEvent<PointerEvent>) => e.stopPropagation()}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onInspect(selected ? null : slot.id);
      }}
    >
      <group rotation={[0, (quarterTurns(slot) * Math.PI) / 2, 0]}>
        <Timber
          kind={slot.part}
          stool={stool}
          wood={slot.part === "leg" ? upright : wood}
          edge={selected ? LIT : undefined}
        />
      </group>
      {slot.part === "leg" && stretcher && (
        <mesh position={[-inner * (stool.parts.leg.size[0] / 2 + 0.2), stretcher.at[1] - slot.at[1], 0]}>
          <boxGeometry args={[1.6, cut.size[1] * 0.66, cut.size[2] / 3 + 1]} />
          <meshStandardMaterial color={TIMBER.hollow} roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

/** The empty places the pointer goes through, nearest first, up to the first part that is there and hides the rest. */
function placesUnder({ intersections }: ThreeEvent<PointerEvent | MouseEvent>): Slot[] {
  const places: Slot[] = [];
  for (const { eventObject } of intersections) {
    if (!eventObject.userData.place) break;
    places.push(eventObject.userData.place as Slot);
  }
  return places;
}

/** A place that is still empty. Hovering it shows the part in hand as it would sit there. */
function Place({
  slot,
  bench,
  stool,
  part,
  turn,
  onPlace,
}: {
  slot: Slot;
  bench: "A" | "B";
  stool: StoolDef;
  part: PartId;
  turn: number;
  onPlace: (slot: string) => void;
}) {
  const [over, setOver] = useState(false);
  const at: THREE.Vector3Tuple = [slot.at[0] + (bench === "B" ? GAP : 0), slot.at[1], slot.at[2]];
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );
  return (
    <group position={at}>
      <group
        rotation={[0, (quarterTurns(slot) * Math.PI) / 2, 0]}
        userData={{ place: slot }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          setOver(meantPlace(placesUnder(e), part) === slot);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setOver(false);
          document.body.style.cursor = "";
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onPlace(meantPlace(placesUnder(e), part)!.id);
        }}
      >
        <mesh>
          <boxGeometry args={stool.parts[slot.part].size} />
          <meshBasicMaterial color={LIT} transparent opacity={over ? 0.06 : 0.1} depthWrite={false} />
          <Edges color={LIT} lineWidth={over ? 2 : 1} />
        </mesh>
      </group>
      {over && (
        // the part in hand, with its own size and its own turn: a misfit can be seen before it is tried
        <group rotation={[0, (quarterTurns({ ...slot, part }, turn) * Math.PI) / 2, 0]}>
          <Timber kind={part} stool={stool} flat={{ color: LIT, opacity: 0.3 }} />
        </group>
      )}
    </group>
  );
}

/** A refused move: the part shows red where it was tried, then is gone. */
function Refusal({
  slot,
  bench,
  part,
  turn,
  stool,
}: {
  slot: Slot;
  bench: "A" | "B";
  part: PartId;
  turn: number;
  stool: StoolDef;
}) {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const age = useRef(0);
  useEffect(() => {
    invalidate();
  }, [invalidate]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    age.current += Math.min(dt, 0.05);
    const t = age.current;
    g.visible = t < 1.1;
    g.position.x = slot.at[0] + (bench === "B" ? GAP : 0) + Math.sin(t * 38) * 7 * Math.max(0, 1 - t * 1.6);
    if (t < 1.1) invalidate();
  });
  return (
    <group
      ref={ref}
      position={[slot.at[0] + (bench === "B" ? GAP : 0), slot.at[1], slot.at[2]]}
      rotation={[0, (quarterTurns({ ...slot, part }, turn) * Math.PI) / 2, 0]}
    >
      <Timber kind={part} stool={stool} flat={{ color: REFUSED, opacity: 0.38 }} />
    </group>
  );
}

type Eye = { target: THREE.Vector3; distance: number };

/**
 * Stands the camera far enough back for both benches to be in view, whatever the shape of the screen. When the stool is
 * drawn apart it comes to the middle of what there is to see, and goes back to where it was afterwards.
 */
function Fit({ subject }: { subject: { middle: THREE.Vector3Tuple; radius: number } | null }) {
  const camera = useThree((s) => s.camera as THREE.PerspectiveCamera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const controls = useThree((s) => s.controls as unknown as { target: THREE.Vector3; update: () => void } | null);
  const invalidate = useThree((s) => s.invalidate);
  const before = useRef<Eye | null>(null);
  const going = useRef<Eye | null>(null);
  const half = Math.tan((camera.fov * Math.PI) / 360);
  const aspect = width / Math.max(1, height);

  useEffect(() => {
    const across = ((GAP + SLAB) * 0.93 + SLAB * 0.37) / 2;
    const distance = Math.max(across / (half * aspect), 430 / half) * 1.1;
    camera.position.set(AIM[0] + FROM.x * distance, AIM[1] + FROM.y * distance, AIM[2] + FROM.z * distance);
    controls?.target.set(...AIM);
    camera.lookAt(...AIM);
    camera.updateProjectionMatrix();
    controls?.update();
    before.current = going.current = null;
    invalidate();
  }, [camera, half, aspect, controls, invalidate]);

  useEffect(() => {
    if (!controls) return;
    if (subject) {
      before.current ??= { target: controls.target.clone(), distance: camera.position.distanceTo(controls.target) };
      const narrow = Math.atan(half * Math.min(1, aspect));
      going.current = { target: new THREE.Vector3(...subject.middle), distance: subject.radius / Math.sin(narrow) };
    } else {
      going.current = before.current;
      before.current = null;
    }
    invalidate();
  }, [subject, camera, half, aspect, controls, invalidate]);

  useFrame((_, dt) => {
    const to = going.current;
    if (!to || !controls) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const k = still ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 6);
    // the direction it looks from stays in the hands of the learner
    const from = camera.position.clone().sub(controls.target);
    const far = from.length();
    controls.target.lerp(to.target, k);
    camera.position.copy(controls.target).addScaledVector(from.divideScalar(far), far + (to.distance - far) * k);
    controls.update();
    if (controls.target.distanceTo(to.target) + Math.abs(to.distance - far) < 1) going.current = null;
    else invalidate();
  });
  return null;
}

function Stage({
  stool,
  onA,
  onB,
  bench,
  part,
  turn,
  exploded,
  refused,
  inspect,
  night,
  labels,
  onPlace,
  onInspect,
}: SceneProps) {
  const wood = useMemo(() => grain(), []);
  const upright = useMemo(() => {
    const t = wood.clone();
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI / 2;
    t.needsUpdate = true;
    return t;
  }, [wood]);
  useEffect(
    () => () => {
      wood.dispose();
      upright.dispose();
    },
    [wood, upright],
  );
  const slots = useMemo(() => new Map(stool.slots.map((s) => [s.id, s])), [stool]);
  const filled = new Set([...onA, ...onB]);
  const subject = useMemo(() => {
    if (!exploded) return null;
    const on = (bench: readonly string[], shift: number) =>
      bench.flatMap((id) => {
        const slot = slots.get(id);
        return slot ? { slot, shift } : [];
      });
    return reach([...on(onA, 0), ...on(onB, GAP)], stool);
  }, [exploded, slots, onA, onB, stool]);
  const room = night ? ROOM.night : ROOM.day;
  return (
    <>
      <ambientLight intensity={night ? 0.75 : 1.25} />
      <hemisphereLight args={[room.sky, ROOM.ground, night ? 0.55 : 0.8]} />
      <directionalLight position={[500, 1300, 900]} intensity={night ? 1.5 : 2.1} />
      <directionalLight position={[-700, 500, -600]} intensity={0.5} />
      {(["A", "B"] as const).map((id) => (
        <group key={id} position={[id === "B" ? GAP : 0, 0, 0]}>
          <mesh position={[0, -20, 0]}>
            <boxGeometry args={[SLAB, 40, SLAB]} />
            <meshStandardMaterial color={room.slab} roughness={0.95} />
            <Edges color={bench === id ? LIT : room.edge} lineWidth={bench === id ? 2.5 : 1} />
          </mesh>
          <Plate text={labels[id]} at={[-SLAB / 2, -52, SLAB / 2 + 6]} lit={bench === id} night={night} />
        </group>
      ))}
      {onA.map(
        (id) =>
          slots.get(id) && (
            <Placed
              key={id}
              slot={slots.get(id)!}
              bench="A"
              stool={stool}
              exploded={exploded}
              wood={wood}
              upright={upright}
              selected={inspect === id}
              onInspect={onInspect}
            />
          ),
      )}
      {onB.map(
        (id) =>
          slots.get(id) && (
            <Placed
              key={id}
              slot={slots.get(id)!}
              bench="B"
              stool={stool}
              exploded={exploded}
              wood={wood}
              upright={upright}
              selected={inspect === id}
              onInspect={onInspect}
            />
          ),
      )}
      {part &&
        !exploded &&
        stool.slots
          .filter((s) => !filled.has(s.id))
          .map((s) => (
            <Place
              key={`${bench}:${s.id}`}
              slot={s}
              bench={bench}
              stool={stool}
              part={part}
              turn={turn}
              onPlace={onPlace}
            />
          ))}
      {refused && slots.get(refused.slot) && (
        <Refusal
          key={refused.n}
          slot={slots.get(refused.slot)!}
          bench={refused.bench}
          part={refused.part}
          turn={refused.turn}
          stool={stool}
        />
      )}
      <OrbitControls
        makeDefault
        target={AIM}
        enablePan={false}
        minDistance={600}
        maxDistance={6000}
        maxPolarAngle={Math.PI / 2 - 0.04}
      />
      <Fit subject={subject} />
    </>
  );
}

export function WoodScene(props: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{
        position: [AIM[0] + FROM.x * 2600, AIM[1] + FROM.y * 2600, AIM[2] + FROM.z * 2600],
        fov: 30,
        near: 20,
        far: 16000,
      }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onPointerMissed={() => props.onInspect(null)}
    >
      <Stage {...props} />
    </Canvas>
  );
}
