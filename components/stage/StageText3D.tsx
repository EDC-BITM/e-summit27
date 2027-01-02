"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { TTFLoader } from "three-stdlib";
import type { FontData } from "@react-three/drei/core/useFont";
import { Center, Text3D } from "@react-three/drei";

// Text3D expects Three.js glyph metrics. TTFLoader.load returns a raw
// OpenType font, while its parse method provides the metrics Text3D uses.
class StageFontLoader extends THREE.Loader<FontData> {
  load(
    url: string,
    onLoad: (font: FontData) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void
  ) {
    const loader = new THREE.FileLoader(this.manager).setResponseType("arraybuffer");
    loader.load(url, buffer => {
      try {
        onLoad(new TTFLoader().parse(buffer as ArrayBuffer) as FontData);
      } catch (error) {
        onError?.(error);
      }
    }, onProgress, onError);
  }
}

export function StageText3D() {
  const font = useLoader(StageFontLoader, "/fonts/ClashDisplay-Bold.ttf");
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
        font={font}
        size={4.88}
        height={2.2}
        curveSegments={4}
        bevelEnabled
        bevelThickness={0.36}
        bevelSize={0.08}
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
