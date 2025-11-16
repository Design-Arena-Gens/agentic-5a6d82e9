"use client";

import { Canvas } from "@react-three/fiber";
import { Sky, PointerLockControls, StatsGl } from "@react-three/drei";
import { Suspense, useEffect } from "react";
import { VoxelWorld } from "@/components/VoxelWorld";
import { BlockPalette } from "@/components/BlockPalette";
import { useGameStore } from "@/lib/storage";

export default function Page() {
  const loadSaved = useGameStore((s) => s.loadFromStorage);
  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  return (
    <main style={{ height: "100vh", width: "100vw" }}>
      <div className="ui-overlay">
        <BlockPalette />
        <div className="hint">
          WASD move ? Space jump ? Shift sprint ? Left click remove ? Right click place ? 1-5 select block ? P save
        </div>
      </div>
      <div className="crosshair" />
      <Canvas shadows camera={{ fov: 75, position: [16, 10, 16] }}>
        <Suspense fallback={null}>
          <Sky sunPosition={[100, 40, 100]} turbidity={8} rayleigh={1.2} mieCoefficient={0.02} mieDirectionalG={0.9} />
          <ambientLight intensity={0.4} />
          <directionalLight castShadow intensity={1.0} position={[50, 80, 30]} shadow-mapSize={[2048, 2048]} />
          <VoxelWorld />
          <PointerLockControls makeDefault selector="#lock-area" />
          <StatsGl />
        </Suspense>
      </Canvas>
      <div id="lock-area" style={{ position: "fixed", inset: 0 }} />
      <div className="footer">Mindcraft 3D ? Built with Next.js + R3F</div>
    </main>
  );
}
