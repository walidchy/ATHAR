"use client";

import { Edges, Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { solid, type Box, type Mm3, type Stock } from "@/lib/joinery";
import { LIT, REFUSED, ROOM, TIMBER } from "@/lib/timber";
import {
  benches,
  corners,
  held,
  meantPlace,
  moved,
  reach,
  standBack,
  stocks,
  type Bench,
  type Benches,
  type Slot,
  type Work,
} from "@/lib/wood";

/** The direction a piece is seen from, and one that is put together lying down. */
const FROM = new THREE.Vector3(0.34, 0.4, 0.85).normalize();
const FROM_ABOVE = new THREE.Vector3(0.2, 1, 0.72).normalize();
const FIELD = 30;
/** How far a part is from its place when it starts on its way there. */
const WAY = 150;

export interface SceneProps {
  work: Work;
  /** Places the engine reports as filled, on the main bench and on the side bench. */
  onA: readonly string[];
  onB: readonly string[];
  /** The side the last part came from. */
  way: Mm3 | null;
  bench: Bench;
  part: string | null;
  turn: number;
  exploded: boolean;
  /** The last move the engine refused, shown for a moment where it was tried. */
  refused: { n: number; slot: string; bench: Bench; part: string; turn: number } | null;
  /** The parts that were in its way. */
  blamed: readonly string[];
  inspect: string | null;
  night: boolean;
  labels: Record<Bench, string>;
  onPlace: (slot: string) => void;
  onInspect: (slot: string | null) => void;
}

const HERE: Mm3 = [0, 0, 0];
/** Whether things should be where they go at once, without travelling there. */
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shiftOf = (bench: Bench, { side }: Benches): Mm3 => (bench === "B" ? side : HERE);
const plus = (...all: Mm3[]) => all.reduce<Mm3>((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);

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
function Plate({ text, at, lit, night }: { text: string; at: Mm3; lit: boolean; night: boolean }) {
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
function useGlide(target: Mm3, from: Mm3) {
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
      g.position.set(...from);
    }
    const k = still() ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 11);
    g.position.x += (tx - g.position.x) * k;
    g.position.y += (ty - g.position.y) * k;
    g.position.z += (tz - g.position.z) * k;
    if (Math.abs(tx - g.position.x) + Math.abs(ty - g.position.y) + Math.abs(tz - g.position.z) > 0.2) invalidate();
    else g.position.set(tx, ty, tz);
  });
  return ref;
}

/** One part with its joints cut. `flat` draws it as a see-through shape: a preview, or a refusal. */
function Timber({
  stock,
  wood,
  flat,
  edge,
}: {
  stock: Stock;
  wood?: THREE.Texture;
  flat?: { color: string; opacity: number };
  edge?: string;
}) {
  const [geometry, lines] = useMemo(() => {
    const made = solid(stock);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(made.position, 3));
    shape.setAttribute("normal", new THREE.BufferAttribute(made.normal, 3));
    shape.setAttribute("uv", new THREE.BufferAttribute(made.uv, 2));
    made.groups.forEach(({ start, count }, skin) => shape.addGroup(start, count, skin));
    const ends = Array.from({ length: made.lines.length / 3 }, (_, i) => made.lines.subarray(3 * i, 3 * i + 3));
    return [shape, ends.map(([x, y, z]): Mm3 => [x, y, z])] as const;
  }, [stock]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // the faces stand back a little, so that the lines on them are whole
  const behind = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  return (
    <>
      <mesh geometry={geometry}>
        {[TIMBER[stock.tone], TIMBER.end, TIMBER.hollow].map((color, skin) =>
          flat ? (
            <meshBasicMaterial
              key={skin}
              attach={`material-${skin}`}
              color={flat.color}
              transparent
              opacity={flat.opacity}
              depthWrite={false}
            />
          ) : (
            <meshStandardMaterial
              key={skin}
              attach={`material-${skin}`}
              color={color}
              map={skin === 0 ? wood : null}
              roughness={skin === 2 ? 0.95 : 0.82}
              metalness={0}
              {...behind}
            />
          ),
        )}
      </mesh>
      <Line
        segments
        points={lines}
        color={edge ?? flat?.color ?? TIMBER.edge}
        lineWidth={edge ? 2.5 : 1}
        raycast={() => null}
      />
    </>
  );
}

function Placed({
  slot,
  stock,
  shift,
  way,
  exploded,
  wood,
  edge,
  selected,
  onInspect,
}: {
  slot: Slot;
  stock: Stock;
  shift: Mm3;
  way: Mm3;
  exploded: boolean;
  wood: THREE.Texture;
  edge?: string;
  selected: boolean;
  onInspect: (slot: string | null) => void;
}) {
  const target = plus(slot.at, shift, exploded ? slot.apart : HERE);
  // only the part that has just been placed starts from somewhere else
  const ref = useGlide(target, plus(target, way.map((v) => v * WAY) as Mm3));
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
      <Timber stock={stock} wood={wood} edge={edge} />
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
  shift,
  work,
  part,
  turn,
  onPlace,
}: {
  slot: Slot;
  shift: Mm3;
  work: Work;
  part: string;
  turn: number;
  onPlace: (slot: string) => void;
}) {
  const [over, setOver] = useState(false);
  const hand = useMemo(() => held(work, part, slot, turn), [work, part, slot, turn]);
  // the places made for the part in hand are the ones to look at
  const meant = slot.part === part;
  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );
  return (
    <group position={plus(slot.at, shift)}>
      <group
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
          <boxGeometry args={slot.size} />
          <meshBasicMaterial color={LIT} transparent opacity={over ? 0.05 : meant ? 0.13 : 0.03} depthWrite={false} />
          <Edges color={LIT} lineWidth={over ? 2 : 1} transparent opacity={over || meant ? 1 : 0.35} />
        </mesh>
      </group>
      {over && <Timber stock={hand} flat={{ color: LIT, opacity: 0.3 }} />}
    </group>
  );
}

/** A refused move: the part shows red where it was tried, then is gone. */
function Refusal({ stock, at }: { stock: Stock; at: Mm3 }) {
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
    if (!still()) g.position.x = at[0] + Math.sin(t * 38) * 7 * Math.max(0, 1 - t * 1.6);
    if (t < 1.1) invalidate();
  });
  return (
    <group ref={ref} position={at}>
      <Timber stock={stock} flat={{ color: REFUSED, opacity: 0.38 }} />
    </group>
  );
}

type Eye = { target: THREE.Vector3; distance: number };

/**
 * Stands the camera far enough back for both benches to be in view, whatever the shape of the screen. When the piece is
 * drawn apart it comes to the middle of what there is to see, and goes back to where it was afterwards.
 */
function Fit({ set, subject }: { set: Benches; subject: { middle: Mm3; radius: number } | null }) {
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
    const [w, d] = set.slab.map((v) => v / 2);
    // under the front edge there is room for the name of the bench
    const one: Box = [-w, -90, -d, w, set.height, d];
    const from = set.low ? FROM_ABOVE : FROM;
    const aim = aimOf(set);
    const distance = 1.06 * standBack([one, moved(one, set.side)].flatMap(corners), aim, from.toArray(), half, aspect);
    camera.position.set(...aim).addScaledVector(from, distance);
    controls?.target.set(...aim);
    camera.lookAt(...aim);
    camera.updateProjectionMatrix();
    controls?.update();
    before.current = going.current = null;
    invalidate();
  }, [camera, half, aspect, controls, set, invalidate]);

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
    const k = still() ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 6);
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

/** Where the camera looks: between the two benches, a little above them. */
const aimOf = ({ side, height }: Benches): Mm3 => [side[0] / 2, height / 3, side[2] / 2];

function Stage({
  work,
  onA,
  onB,
  way,
  bench,
  part,
  turn,
  exploded,
  refused,
  blamed,
  inspect,
  night,
  labels,
  onPlace,
  onInspect,
}: SceneProps) {
  const wood = useMemo(() => grain(), []);
  useEffect(() => () => wood.dispose(), [wood]);
  const set = useMemo(() => benches(work), [work]);
  const stock = useMemo(() => stocks(work), [work]);
  const slots = useMemo(() => new Map(work.slots.map((slot) => [slot.id, slot])), [work]);
  const placed = useMemo(
    () =>
      [...onA.map((id) => [id, "A"] as const), ...onB.map((id) => [id, "B"] as const)].flatMap(([id, on]) => {
        const slot = slots.get(id);
        return slot ? [{ slot, shift: shiftOf(on, set) }] : [];
      }),
    [slots, onA, onB, set],
  );
  const filled = new Set(placed.map(({ slot }) => slot.id));
  const subject = useMemo(() => (exploded ? reach(placed) : null), [exploded, placed]);
  const tried = useMemo(() => {
    const slot = refused && slots.get(refused.slot);
    return slot ? held(work, refused.part, slot, refused.turn) : null;
  }, [work, slots, refused]);
  const room = night ? ROOM.night : ROOM.day;
  const size = Math.max(...set.slab);
  const [w, d] = set.slab;
  return (
    <>
      <ambientLight intensity={night ? 0.75 : 1.25} />
      <hemisphereLight args={[room.sky, ROOM.ground, night ? 0.55 : 0.8]} />
      <directionalLight position={[500, 1300, 900]} intensity={night ? 1.5 : 2.1} />
      <directionalLight position={[-700, 500, -600]} intensity={0.5} />
      {(["A", "B"] as const).map((id) => (
        <group key={id} position={shiftOf(id, set)}>
          <mesh position={[0, -20, 0]}>
            <boxGeometry args={[w, 40, d]} />
            <meshStandardMaterial color={room.slab} roughness={0.95} />
            <Edges color={bench === id ? LIT : room.edge} lineWidth={bench === id ? 2.5 : 1} />
          </mesh>
          <Plate text={labels[id]} at={[-w / 2, -52, d / 2 + 6]} lit={bench === id} night={night} />
        </group>
      ))}
      {placed.map(({ slot, shift }) => (
        <Placed
          key={slot.id}
          slot={slot}
          stock={stock.get(slot.id)!}
          shift={shift}
          way={way ?? [0, 1, 0]}
          exploded={exploded}
          wood={wood}
          edge={blamed.includes(slot.id) ? REFUSED : inspect === slot.id ? LIT : undefined}
          selected={inspect === slot.id}
          onInspect={onInspect}
        />
      ))}
      {part &&
        !exploded &&
        work.slots
          .filter((slot) => !filled.has(slot.id))
          .map((slot) => (
            <Place
              key={`${bench}:${slot.id}`}
              slot={slot}
              shift={shiftOf(bench, set)}
              work={work}
              part={part}
              turn={turn}
              onPlace={onPlace}
            />
          ))}
      {refused && tried && <Refusal key={refused.n} stock={tried} at={plus(tried.at, shiftOf(refused.bench, set))} />}
      <OrbitControls
        makeDefault
        target={aimOf(set)}
        enablePan={false}
        minDistance={1.3 * size}
        maxDistance={13 * size}
        maxPolarAngle={Math.PI / 2 - 0.04}
      />
      <Fit set={set} subject={subject} />
    </>
  );
}

export function WoodScene(props: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ position: [900, 1200, 2200], fov: FIELD, near: 20, far: 20000 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onPointerMissed={() => props.onInspect(null)}
    >
      <Stage {...props} />
    </Canvas>
  );
}
