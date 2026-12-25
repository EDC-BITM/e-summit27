"use client";

import { Center, Text3D } from "@react-three/drei";

export function StageText3D() {
  return (
    <Center position={[0, 97.6, -67.6]}>
      <Text3D
        font="/fonts/saira-condensed-800.typeface.json"
        size={6.7}
        height={1.4}
        curveSegments={4}
        bevelEnabled
        bevelThickness={0.28}
        bevelSize={0.18}
        bevelSegments={2}
        letterSpacing={0.16}
        castShadow
      >
        {"WHO'S TAKING THE STAGE?"}
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.45}
          roughness={0.25}
          metalness={0.14}
        />
      </Text3D>
    </Center>
  );
}
