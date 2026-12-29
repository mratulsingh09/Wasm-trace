'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useWasmStore } from '@/store/useWasmStore';

const GRID_SIZE = 32;
const SPACING = 1.1;

export const CameraManager: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const cameraTargetAddress = useWasmStore((s) => s.cameraTargetAddress);
  const targetLookAt = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    if (cameraTargetAddress !== null && cameraTargetAddress >= 0 && cameraTargetAddress < 1024) {
      const row = Math.floor(cameraTargetAddress / GRID_SIZE);
      const col = cameraTargetAddress % GRID_SIZE;
      const halfGrid = (GRID_SIZE * SPACING) / 2;
      const tx = col * SPACING - halfGrid;
      const tz = row * SPACING - halfGrid;
      targetLookAt.current.set(tx, 0.5, tz);
    }
  }, [cameraTargetAddress]);

  useFrame(() => {
    if (controlsRef.current && cameraTargetAddress !== null) {
      controlsRef.current.target.lerp(targetLookAt.current, 0.05);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2.05}
      minDistance={5}
      maxDistance={80}
    />
  );
};
