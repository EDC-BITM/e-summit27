"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";

interface ScreenSegment {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number];
  width: number;
  height: number;
  uStart: number;
  uEnd: number;
}

interface SideScreenGroupConfig {
  id: string;
  imageSrc: string;
  canvasWidth: number;
  canvasHeight: number;
  focusX: number;
  focusY: number;
  segments: ScreenSegment[];
}

// Left screen total span = Object351 (66.448) + Object (46.896) = 113.344 (aspect 1.500)
const LEFT_OUTER_W = 66.448;
const LEFT_INNER_W = 46.896;
const LEFT_SPLIT_U = LEFT_OUTER_W / (LEFT_OUTER_W + LEFT_INNER_W);

// Right screen total span = Object360 (46.895) + Object359 (66.448) = 113.343 (aspect 1.500)
const RIGHT_INNER_W = 46.895;
const RIGHT_OUTER_W = 66.448;
const RIGHT_SPLIT_U = RIGHT_INNER_W / (RIGHT_INNER_W + RIGHT_OUTER_W);

const SCREEN_HEIGHT = 75.563;

// One continuous texture per side screen, mapped across each side's two GLB screen panels
// offset 0.18 units along their outward normals to prevent z-fighting.
const SIDE_SCREEN_GROUPS: SideScreenGroupConfig[] = [
  {
    id: "left-stage-screen",
    imageSrc: "/images/speakers/stage-left.jpg",
    canvasWidth: 1800,
    canvasHeight: 1200,
    focusX: 0.5,
    focusY: 0.5,
    segments: [
      {
        id: "left-outer-panel",
        position: [-146.237, 56.636, -19.561],
        rotation: [0, 0, 0],
        width: LEFT_OUTER_W,
        height: SCREEN_HEIGHT,
        uStart: 0,
        uEnd: LEFT_SPLIT_U,
      },
      {
        id: "left-inner-panel",
        position: [-89.855, 56.636, -26.634],
        rotation: [0, 0.261788, 0],
        width: LEFT_INNER_W,
        height: SCREEN_HEIGHT,
        uStart: LEFT_SPLIT_U,
        uEnd: 1,
      },
    ],
  },
  {
    id: "right-stage-screen",
    imageSrc: "/images/speakers/stage-right.jpg",
    canvasWidth: 1800,
    canvasHeight: 1200,
    focusX: 0.5,
    focusY: 0.5,
    segments: [
      {
        id: "right-inner-panel",
        position: [89.894, 56.636, -26.577],
        rotation: [0, -0.261814, 0],
        width: RIGHT_INNER_W,
        height: SCREEN_HEIGHT,
        uStart: 0,
        uEnd: RIGHT_SPLIT_U,
      },
      {
        id: "right-outer-panel",
        position: [146.29, 56.636, -19.561],
        rotation: [0, 0, 0],
        width: RIGHT_OUTER_W,
        height: SCREEN_HEIGHT,
        uStart: RIGHT_SPLIT_U,
        uEnd: 1,
      },
    ],
  },
];

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  focusX: number,
  focusY: number
) {
  ctx.fillStyle = "#07020a";
  ctx.fillRect(0, 0, w, h);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = w / h;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (imgAspect > canvasAspect) {
      sw = sh * canvasAspect;
      sx = (img.naturalWidth - sw) * focusX;
    } else {
      sh = sw / canvasAspect;
      sy = (img.naturalHeight - sh) * focusY;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  }
}

function createSlicedPlaneGeometry(
  width: number,
  height: number,
  uStart: number,
  uEnd: number
): THREE.PlaneGeometry {
  const geom = new THREE.PlaneGeometry(width, height);
  const uv = geom.attributes.uv;
  const span = uEnd - uStart;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, uStart + uv.getX(i) * span);
  }
  uv.needsUpdate = true;
  return geom;
}

function SideScreenSegmentMesh({
  segment,
  onMaterialRef,
}: {
  segment: ScreenSegment;
  onMaterialRef: (mat: THREE.MeshStandardMaterial | null) => void;
}) {
  const geometry = useMemo(
    () =>
      createSlicedPlaneGeometry(
        segment.width,
        segment.height,
        segment.uStart,
        segment.uEnd
      ),
    [segment.height, segment.uEnd, segment.uStart, segment.width]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh
      geometry={geometry}
      position={segment.position}
      rotation={segment.rotation}
    >
      <meshStandardMaterial
        ref={onMaterialRef}
        color="#333333"
        emissive="#ffffff"
        emissiveIntensity={0.94}
        roughness={0.42}
        metalness={0.08}
      />
    </mesh>
  );
}

function SideScreenUnit({ config }: { config: SideScreenGroupConfig }) {
  const { gl, invalidate } = useThree();
  const materialRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  useEffect(() => {
    const mats = materialRefs.current.filter(
      (m): m is THREE.MeshStandardMaterial => m !== null
    );
    if (mats.length === 0) return;

    const canvas = document.createElement("canvas");
    canvas.width = config.canvasWidth;
    canvas.height = config.canvasHeight;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;

    for (const mat of mats) {
      mat.map = tex;
      mat.emissiveMap = tex;
      mat.needsUpdate = true;
    }

    const paint = (img: HTMLImageElement | null) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawCoverImage(
        ctx,
        canvas.width,
        canvas.height,
        img,
        config.focusX,
        config.focusY
      );
      tex.needsUpdate = true;
      invalidate();
    };

    paint(null);

    let active = true;
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => {
      if (active) paint(img);
    };
    img.src = config.imageSrc;

    if (img.complete && img.naturalWidth > 0) {
      paint(img);
    }

    return () => {
      active = false;
      img.onload = null;
      for (const mat of mats) {
        mat.map = null;
        mat.emissiveMap = null;
      }
      tex.dispose();
    };
  }, [
    config.canvasHeight,
    config.canvasWidth,
    config.focusX,
    config.focusY,
    config.imageSrc,
    gl,
    invalidate,
  ]);

  return (
    <group>
      {config.segments.map((segment, index) => (
        <SideScreenSegmentMesh
          key={segment.id}
          segment={segment}
          onMaterialRef={(mat) => {
            materialRefs.current[index] = mat;
          }}
        />
      ))}
    </group>
  );
}

export function SideScreensMesh() {
  return (
    <group>
      {SIDE_SCREEN_GROUPS.map((group) => (
        <SideScreenUnit key={group.id} config={group} />
      ))}
    </group>
  );
}
