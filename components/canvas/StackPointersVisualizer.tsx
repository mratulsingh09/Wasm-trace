'use client';

import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text, Float } from '@react-three/drei';
import { useWasmStore } from '@/store/useWasmStore';

const GRID_SIZE = 32;
const SPACING = 1.1;

function getCoordinatesForAddress(address: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1023, address));
  const row = Math.floor(clamped / GRID_SIZE);
  const col = clamped % GRID_SIZE;
  const halfGrid = (GRID_SIZE * SPACING) / 2;
  return [col * SPACING - halfGrid, 1.2, row * SPACING - halfGrid];
}

export const StackPointersVisualizer: React.FC = () => {
  const pointers = useWasmStore((s) => s.pointers);
  const callStack = useWasmStore((s) => s.callStack);
  const selectedAddress = useWasmStore((s) => s.selectedAddress);

  const spCoords = getCoordinatesForAddress(pointers.sp % 1024);
  const fpCoords = getCoordinatesForAddress(pointers.fp % 1024);

  const spPinRef = useRef<THREE.Group>(null);
  const fpPinRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (spPinRef.current) {
      spPinRef.current.position.y = spCoords[1] + Math.sin(t * 4) * 0.2;
    }
    if (fpPinRef.current) {
      fpPinRef.current.position.y = fpCoords[1] + Math.cos(t * 3.5) * 0.2;
    }
  });

  return (
    <group>
      {/* Stack Pointer ($SP) Visual Marker */}
      <group position={[spCoords[0], 0, spCoords[2]]}>
        {/* Vertical beam */}
        <mesh position={[0, 1.5, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 3, 16]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.6} />
        </mesh>
        
        {/* Floating SP Head */}
        <group ref={spPinRef}>
          <mesh position={[0, 1.8, 0]}>
            <octahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial
              color="#c084fc"
              emissive="#9333ea"
              emissiveIntensity={0.8}
              roughness={0.2}
            />
          </mesh>
          <Text
            position={[0, 2.5, 0]}
            fontSize={0.4}
            color="#e9d5ff"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.04}
            outlineColor="#3b0764"
          >
            $SP (0x{pointers.sp.toString(16)})
          </Text>
        </group>
      </group>

      {/* Frame Pointer ($FP) Visual Marker */}
      <group position={[fpCoords[0], 0, fpCoords[2]]}>
        {/* Vertical beam */}
        <mesh position={[0, 1.5, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 3, 16]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.6} />
        </mesh>

        {/* Floating FP Head */}
        <group ref={fpPinRef}>
          <mesh position={[0, 1.8, 0]}>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#d97706"
              emissiveIntensity={0.8}
              roughness={0.2}
            />
          </mesh>
          <Text
            position={[0, 2.5, 0]}
            fontSize={0.4}
            color="#fef3c7"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.04}
            outlineColor="#78350f"
          >
            $FP (0x{pointers.fp.toString(16)})
          </Text>
        </group>
      </group>

      {/* Selected Address Beacon */}
      {selectedAddress !== null && (
        <group position={getCoordinatesForAddress(selectedAddress)}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 0.1, 32]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={0.6}
              wireframe
            />
          </mesh>
          <Text
            position={[0, 1.8, 0]}
            fontSize={0.35}
            color="#38bdf8"
            anchorX="center"
            anchorY="middle"
          >
            0x{selectedAddress.toString(16).padStart(4, '0')}
          </Text>
        </group>
      )}

      {/* 3D Visual Call Stack Pedestal at corner of grid */}
      {callStack.length > 0 && (
        <group position={[-20, 0, -20]}>
          <Text
            position={[0, 0.5 + callStack.length * 0.9, 0]}
            fontSize={0.5}
            color="#67e8f9"
            anchorX="center"
          >
            CALL STACK ({callStack.length})
          </Text>

          {callStack.map((frame, index) => (
            <group key={frame.id} position={[0, index * 0.8 + 0.4, 0]}>
              <mesh>
                <boxGeometry args={[4.5, 0.6, 4.5]} />
                <meshStandardMaterial
                  color={index === callStack.length - 1 ? '#0284c7' : '#1e293b'}
                  emissive={index === callStack.length - 1 ? '#0369a1' : '#0f172a'}
                  roughness={0.3}
                  metalness={0.7}
                />
              </mesh>
              <Text
                position={[0, 0, 2.4]}
                fontSize={0.32}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
              >
                ${frame.funcName} [SP: 0x{frame.sp.toString(16)}]
              </Text>
            </group>
          ))}
        </group>
      )}
    </group>
  );
};
