"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Center, Text3D } from "@react-three/drei";

export function StageText3D() {
  const materials = useMemo(() => {
    const front = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#ffffff"),
      emissive: new THREE.Color("#fff2f8"),
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.1,
    });

    const side = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#9e83a6"),
      emissive: new THREE.Color("#ff4fa3"),
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.6,
    });

    return [front, side];
  }, []);

  useEffect(() => {
    return () => {
      materials.forEach((m) => m.dispose());
    };
  }, [materials]);

  return (
    <Center top position={[0, 18.9, 18]}>
      <Text3D
        font="/fonts/saira-condensed-800.typeface.json"
        size={7.2}
        height={2.2}
        curveSegments={4}
        bevelEnabled
        bevelThickness={0.36}
        bevelSize={0.22}
        bevelSegments={2}
        letterSpacing={0.18}
        castShadow
        material={materials}
      >
        {"WHO'S TAKING THE STAGE?"}
      </Text3D>
    </Center>
  );
}
