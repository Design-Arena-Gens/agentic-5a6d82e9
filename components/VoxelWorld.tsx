"use client";

import { useEffect, useMemo, useRef } from "react";
import { InstancedMesh, Matrix4, Object3D, Vector3 } from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGameStore } from "@/lib/storage";
import { buildInitialTerrain, getKey, parseKey, neighbors, type BlockData } from "@/lib/voxel";

const tempObject = new Object3D();
const tempMatrix = new Matrix4();
const GRAVITY = 20;

export function VoxelWorld() {
  const { camera, gl } = useThree();
  const blocks = useGameStore((s) => s.blocks);
  const setBlocks = useGameStore((s) => s.setBlocks);
  const addBlock = useGameStore((s) => s.addBlock);
  const removeBlock = useGameStore((s) => s.removeBlock);
  const selectedBlock = useGameStore((s) => s.selectedBlock);
  const player = useRef({ position: new Vector3(16, 20, 16), velocity: new Vector3(), onGround: false });

  // Initialize terrain if empty
  useEffect(() => {
    if (blocks.size === 0) {
      const initial = buildInitialTerrain(32, 32, 16);
      setBlocks(initial);
    }
  }, [blocks.size, setBlocks]);

  // Controls
  const pressed = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      pressed.current[e.code] = true;
      if (e.code === "Digit1") useGameStore.getState().setSelectedBlock(1);
      if (e.code === "Digit2") useGameStore.getState().setSelectedBlock(2);
      if (e.code === "Digit3") useGameStore.getState().setSelectedBlock(3);
      if (e.code === "Digit4") useGameStore.getState().setSelectedBlock(4);
      if (e.code === "Digit5") useGameStore.getState().setSelectedBlock(5);
      if (e.code === "KeyP") useGameStore.getState().saveToStorage();
    };
    const onKeyUp = (e: KeyboardEvent) => { pressed.current[e.code] = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); };
  }, []);

  // Mouse interactions: left remove, right place
  useEffect(() => {
    const handleContext = (e: MouseEvent) => e.preventDefault();
    gl.domElement.addEventListener("contextmenu", handleContext);
    const handleMouseDown = (e: MouseEvent) => {
      const res = pickVoxel(camera, blocks);
      if (!res) return;
      const { position, normal, hit } = res;
      if (e.button === 0 && hit) {
        removeBlock(getKey(position.x, position.y, position.z));
      } else if (e.button === 2) {
        const place = position.clone().add(normal);
        addBlock(getKey(place.x, place.y, place.z), selectedBlock);
      }
    };
    gl.domElement.addEventListener("mousedown", handleMouseDown);
    return () => {
      gl.domElement.removeEventListener("mousedown", handleMouseDown);
      gl.domElement.removeEventListener("contextmenu", handleContext);
    };
  }, [gl.domElement, camera, blocks, addBlock, removeBlock, selectedBlock]);

  // Physics & movement
  useFrame((_, dt) => {
    const state = player.current;
    const speed = pressed.current["ShiftLeft"] ? 10 : 5;
    const forward = new Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0; forward.normalize();
    const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).negate();

    const move = new Vector3();
    if (pressed.current["KeyW"]) move.add(forward);
    if (pressed.current["KeyS"]) move.sub(forward);
    if (pressed.current["KeyA"]) move.sub(right);
    if (pressed.current["KeyD"]) move.add(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(speed);

    // gravity and jump
    state.velocity.y -= GRAVITY * dt;
    if (pressed.current["Space"] && state.onGround) {
      state.velocity.y = 7.5;
      state.onGround = false;
    }

    // integrate
    state.velocity.x = move.x;
    state.velocity.z = move.z;
    const nextPos = state.position.clone().addScaledVector(state.velocity, dt);

    // collide with blocks as AABB capsule approximation
    const aabbMin = nextPos.clone().add(new Vector3(-0.3, 0, -0.3));
    const aabbMax = nextPos.clone().add(new Vector3(0.3, 1.8, 0.3));

    // sweep axis by axis
    const current = state.position.clone();

    // X axis
    let test = new Vector3(nextPos.x, current.y, current.z);
    const colX = aabbCollides(test, blocks, 0.3, 1.8, 0.3);
    if (colX) { nextPos.x = current.x; state.velocity.x = 0; }

    // Z axis
    test = new Vector3(nextPos.x, current.y, nextPos.z);
    const colZ = aabbCollides(test, blocks, 0.3, 1.8, 0.3);
    if (colZ) { nextPos.z = current.z; state.velocity.z = 0; }

    // Y axis
    test = new Vector3(nextPos.x, nextPos.y, nextPos.z);
    const colY = aabbCollides(test, blocks, 0.3, 1.8, 0.3);
    if (colY) {
      if (state.velocity.y < 0) state.onGround = true;
      state.velocity.y = 0;
      nextPos.y = Math.floor(current.y);
    } else {
      state.onGround = false;
    }

    state.position.copy(nextPos);
    camera.position.copy(state.position).add(new Vector3(0, 1.6, 0));
  });

  // Render instanced meshes per block type
  const blockTypes = useMemo(() => [1, 2, 3, 4, 5], []);
  const refs = useRef<Record<number, InstancedMesh | null>>({ 1: null, 2: null, 3: null, 4: null, 5: null });

  useEffect(() => {
    // update instances
    const typeToPositions: Record<number, Vector3[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    blocks.forEach((t, key) => { typeToPositions[t]!.push(parseKey(key)); });

    for (const t of blockTypes) {
      const inst = refs.current[t];
      if (!inst) continue;
      const positions = typeToPositions[t]!;
      const count = positions.length;
      inst.count = count;
      for (let i = 0; i < count; i++) {
        tempObject.position.copy(positions[i]!);
        tempObject.updateMatrix();
        inst.setMatrixAt(i, tempObject.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }, [blocks, blockTypes]);

  return (
    <group>
      {/* Ground shadow receiver */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[16, 0, 16]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <shadowMaterial opacity={0.2} />
      </mesh>

      {blockTypes.map((t) => (
        <instancedMesh
          key={t}
          ref={(r) => (refs.current[t] = r)}
          castShadow
          receiveShadow
          args={[undefined as any, undefined as any, 1]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={blockColor(t)} roughness={0.9} metalness={0.0} />
        </instancedMesh>
      ))}
    </group>
  );
}

function blockColor(t: number) {
  switch (t) {
    case 1: return "#7cfc00"; // grass
    case 2: return "#a0522d"; // dirt
    case 3: return "#808080"; // stone
    case 4: return "#B5651D"; // wood
    case 5: return "#b22222"; // brick
    default: return "#ffffff";
  }
}

function aabbCollides(pos: Vector3, blocks: BlockData, hx: number, h: number, hz: number) {
  const minX = Math.floor(pos.x - hx);
  const maxX = Math.floor(pos.x + hx);
  const minY = Math.floor(pos.y);
  const maxY = Math.floor(pos.y + h);
  const minZ = Math.floor(pos.z - hz);
  const maxZ = Math.floor(pos.z + hz);
  for (let x = minX; x <= maxX; x++)
    for (let y = minY; y <= maxY; y++)
      for (let z = minZ; z <= maxZ; z++)
        if (blocks.has(getKey(x, y, z))) return true;
  return false;
}

function pickVoxel(camera: THREE.Camera, blocks: BlockData) {
  // Fast voxel traversal (DDA) for picking
  const origin = new Vector3().copy((camera as any).position);
  const dir = new Vector3();
  (camera as any).getWorldDirection(dir);
  const maxDistance = 8;

  let t = 0;
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x > 0 ? 1 : -1;
  const stepY = dir.y > 0 ? 1 : -1;
  const stepZ = dir.z > 0 ? 1 : -1;

  let tMaxX = intBound(origin.x, dir.x);
  let tMaxY = intBound(origin.y, dir.y);
  let tMaxZ = intBound(origin.z, dir.z);

  const tDeltaX = stepX / dir.x;
  const tDeltaY = stepY / dir.y;
  const tDeltaZ = stepZ / dir.z;

  let face = new Vector3();

  while (t <= maxDistance) {
    const key = getKey(x, y, z);
    if (blocks.has(key)) {
      return { position: new Vector3(x, y, z), normal: face.clone().negate(), hit: true };
    }

    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) { x += stepX; t = tMaxX; tMaxX += tDeltaX; face.set(-stepX, 0, 0); }
      else { z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; face.set(0, 0, -stepZ); }
    } else {
      if (tMaxY < tMaxZ) { y += stepY; t = tMaxY; tMaxY += tDeltaY; face.set(0, -stepY, 0); }
      else { z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; face.set(0, 0, -stepZ); }
    }
  }

  // empty space: return adjacent position for placement
  return { position: new Vector3(x, y, z), normal: face.clone().negate(), hit: false };
}

function intBound(s: number, ds: number) {
  if (ds > 0) return (Math.floor(s + 1) - s) / ds;
  if (ds < 0) return (s - Math.floor(s)) / -ds;
  return Infinity;
}
