'use client';

import React, { useRef, useMemo, useEffect, useState } from 'react';
import * as THREE from 'three';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { useWasmStore, MemoryCell } from '@/store/useWasmStore';

const GRID_SIZE = 32; // 32 x 32 = 1024 cells
const SPACING = 1.1; // Cube spacing
const CELL_SIZE = 0.9;

const tempObject = new THREE.Object3D();
const tempColor = new THREE.Color();

// Color definitions
const COLOR_DEFAULT = new THREE.Color('#141d2e');
const COLOR_HAS_VALUE = new THREE.Color('#253552');
const COLOR_READ = new THREE.Color('#00f0ff');
const COLOR_WRITE = new THREE.Color('#10b981');
const COLOR_OOB = new THREE.Color('#f43f5e');

export const InstancedMemoryGrid: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  
  const memoryCells = useWasmStore((s) => s.memoryCells);
  const hoveredAddress = useWasmStore((s) => s.hoveredAddress);
  const selectedAddress = useWasmStore((s) => s.selectedAddress);
  const heatmapMode = useWasmStore((s) => s.heatmapMode);
  const setHoveredAddress = useWasmStore((s) => s.setHoveredAddress);
  const setSelectedAddress = useWasmStore((s) => s.setSelectedAddress);

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Geometry & Material
  const boxGeometry = useMemo(() => new THREE.BoxGeometry(CELL_SIZE, 0.4, CELL_SIZE), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.25,
        metalness: 0.65,
        toneMapped: false,
      }),
    []
  );

  // Compute positions once
  const positions = useMemo(() => {
    const pos: [number, number, number][] = [];
    const halfGrid = (GRID_SIZE * SPACING) / 2;
    for (let i = 0; i < 1024; i++) {
      const row = Math.floor(i / GRID_SIZE);
      const col = i % GRID_SIZE;
      const x = col * SPACING - halfGrid;
      const z = row * SPACING - halfGrid;
      pos.push([x, 0, z]);
    }
    return pos;
  }, []);

  // Update instance transformations and colors
  useEffect(() => {
    if (!meshRef.current) return;

    for (let i = 0; i < 1024; i++) {
      const cell: MemoryCell = memoryCells[i] || {
        address: i,
        value: 0,
        accessType: 'none',
        accessCount: 0,
        lastStep: -1,
      };

      const [x, , z] = positions[i];
      let y = 0.2;
      let scaleY = 1.0;

      // Color calculation
      if (heatmapMode) {
        // Heatmap: gradient from dark blue (0 accesses) -> cyan -> orange -> intense red
        if (cell.accessCount === 0) {
          tempColor.set('#0d1527');
        } else {
          const ratio = Math.min(1.0, cell.accessCount / 10);
          tempColor.setHSL(0.66 - ratio * 0.66, 0.95, 0.35 + ratio * 0.25);
          scaleY = 1.0 + ratio * 2.5;
          y = 0.2 + (scaleY - 1) * 0.2;
        }
      } else {
        if (cell.accessType === 'write') {
          tempColor.copy(COLOR_WRITE);
          scaleY = 2.0;
          y = 0.5;
        } else if (cell.accessType === 'read') {
          tempColor.copy(COLOR_READ);
          scaleY = 1.6;
          y = 0.4;
        } else if (cell.accessType === 'oob') {
          tempColor.copy(COLOR_OOB);
          scaleY = 2.4;
          y = 0.6;
        } else if (cell.value > 0) {
          tempColor.copy(COLOR_HAS_VALUE);
          scaleY = 1.1;
        } else {
          tempColor.copy(COLOR_DEFAULT);
        }
      }

      // Selected or hovered cell enhancement
      if (selectedAddress === i) {
        tempColor.set('#e0e7ff');
        scaleY = Math.max(scaleY, 2.2);
        y = 0.6;
      } else if (hoveredAddress === i) {
        tempColor.lerp(new THREE.Color('#ffffff'), 0.45);
        scaleY = Math.max(scaleY, 1.4);
      }

      tempObject.position.set(x, y, z);
      tempObject.scale.set(1, scaleY, 1);
      tempObject.updateMatrix();

      meshRef.current.setMatrixAt(i, tempObject.matrix);
      meshRef.current.setColorAt(i, tempColor);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [memoryCells, hoveredAddress, selectedAddress, heatmapMode, positions]);

  // Subtle breathing animation for active/pulsing write cells
  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.getElapsedTime();

    // Pulse active cells
    let needsUpdate = false;
    for (let i = 0; i < 1024; i++) {
      const cell = memoryCells[i];
      if (cell && (cell.accessType === 'write' || cell.accessType === 'oob')) {
        meshRef.current.getMatrixAt(i, tempObject.matrix);
        const pulse = 1 + Math.sin(time * 8) * 0.15;
        tempObject.scale.y = 2.0 * pulse;
        tempObject.updateMatrix();
        meshRef.current.setMatrixAt(i, tempObject.matrix);
        needsUpdate = true;
      }
    }
    if (needsUpdate) {
      meshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined && e.instanceId >= 0 && e.instanceId < 1024) {
      setHoveredIndex(e.instanceId);
      setHoveredAddress(e.instanceId);
    }
  };

  const handlePointerOut = () => {
    setHoveredIndex(null);
    setHoveredAddress(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined && e.instanceId >= 0 && e.instanceId < 1024) {
      setSelectedAddress(e.instanceId === selectedAddress ? null : e.instanceId);
    }
  };

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[boxGeometry, material, 1024]}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
        castShadow
        receiveShadow
      />

      {/* Grid Floor Base Plate */}
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[GRID_SIZE * SPACING + 2, 0.4, GRID_SIZE * SPACING + 2]} />
        <meshStandardMaterial color="#080c14" roughness={0.8} metalness={0.2} />
      </mesh>
    </group>
  );
};
