"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { Remaining } from "@/lib/useCountdown";
import { LedScreenMesh } from "@/components/stage/LedScreenMesh";
import { SideScreensMesh } from "@/components/stage/SideScreensMesh";
import { StageText3D } from "@/components/stage/StageText3D";

const MODEL_PATH = "/assets/models/event_stage_screens_off.glb";
const SCREEN_Z = -69.37;
const DRONE_DURATION_SEC = 4.5;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface AuditoriumSceneProps {
  remainingRef: React.MutableRefObject<Remaining | null>;
  onTextureReady: (redraw: (r: Remaining | null) => void) => void;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  isMobile: boolean;
  reducedMotion: boolean;
  onFirstFrame: () => void;
}

function StageGlbModel({ isMobile }: { isMobile: boolean }) {
  const { scene } = useGLTF(MODEL_PATH);

  const clonedScene = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        const isScreen = mat?.name === "ScreenOff";
        obj.castShadow = !isMobile && !isScreen;
        obj.receiveShadow = !isScreen;
      }
    });
    return copy;
  }, [scene, isMobile]);

  return <primitive object={clonedScene} />;
}

export function AuditoriumScene({
  remainingRef,
  onTextureReady,
  pointerRef,
  isMobile,
  reducedMotion,
  onFirstFrame,
}: AuditoriumSceneProps) {
  const hasSignaledReady = useRef(false);

  const centerSpotRef = useRef<THREE.SpotLight | null>(null);
  const leftSpotRef = useRef<THREE.SpotLight | null>(null);
  const rightSpotRef = useRef<THREE.SpotLight | null>(null);

  const centerTargetRef = useRef<THREE.Object3D | null>(null);
  const leftTargetRef = useRef<THREE.Object3D | null>(null);
  const rightTargetRef = useRef<THREE.Object3D | null>(null);

  const leftConeRef = useRef<THREE.Mesh | null>(null);
  const centerConeRef = useRef<THREE.Mesh | null>(null);
  const rightConeRef = useRef<THREE.Mesh | null>(null);

  const baseEyeRef = useRef(new THREE.Vector3(0, 60, 185));
  const lookTargetRef = useRef(new THREE.Vector3(0, 56, -52));
  const lastSizeRef = useRef({ w: 0, h: 0 });
  const droneElapsedRef = useRef(0);
  const entranceDoneRef = useRef(reducedMotion);
  const posCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const lookCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const scratchPosRef = useRef(new THREE.Vector3());
  const scratchLookRef = useRef(new THREE.Vector3());
  const smoothPointerRef = useRef({ x: 0, y: 0 });
  const elapsedRef = useRef(0);

  // Attach spotlight targets once mounted
  useEffect(() => {
    if (centerSpotRef.current && centerTargetRef.current) {
      centerSpotRef.current.target = centerTargetRef.current;
    }
    if (leftSpotRef.current && leftTargetRef.current) {
      leftSpotRef.current.target = leftTargetRef.current;
    }
    if (rightSpotRef.current && rightTargetRef.current) {
      rightSpotRef.current.target = rightTargetRef.current;
    }
  }, []);

  useFrame((state, rawDelta) => {
    const persp = state.camera as THREE.PerspectiveCamera;
    const { width, height } = state.size;

    // Keep camera framing responsive across desktop, tablet, and mobile
    if (lastSizeRef.current.w !== width || lastSizeRef.current.h !== height) {
      lastSizeRef.current = { w: width, h: height };
      const aspect = width / Math.max(height, 1);
      const fov = aspect < 0.72 ? 52 : aspect < 1.1 ? 45 : 38;
      persp.fov = fov;
      persp.aspect = aspect;

      const minHalfWidth = aspect < 0.85 ? 84 : 138;
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
      const neededDistToScreen = minHalfWidth / (tanHalfV * Math.max(aspect, 0.42));
      const clampedZ = Math.max(182, Math.min(SCREEN_Z + neededDistToScreen, 315));

      const eyeY = aspect < 0.85 ? 68 : 60;
      const lookY = aspect < 0.85 ? 58 : 56;

      baseEyeRef.current.set(0, eyeY, clampedZ);
      lookTargetRef.current.set(0, lookY, -52);

      // 3-phase drone entrance curve: Aerial Hover -> Cinematic Descent -> Audience-Level Arrival
      posCurveRef.current = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-24, eyeY + 155, clampedZ + 110),
        new THREE.Vector3(-12, eyeY + 78, clampedZ + 58),
        new THREE.Vector3(-3, eyeY + 22, clampedZ + 18),
        new THREE.Vector3(0, eyeY, clampedZ),
      ]);
      lookCurveRef.current = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 40, -20),
        new THREE.Vector3(0, 48, -34),
        new THREE.Vector3(0, lookY - 1, -46),
        new THREE.Vector3(0, lookY, -52),
      ]);

      if (entranceDoneRef.current) {
        persp.position.copy(baseEyeRef.current);
        persp.lookAt(lookTargetRef.current);
      } else {
        persp.position.copy(posCurveRef.current.getPoint(0));
        persp.lookAt(lookCurveRef.current.getPoint(0));
      }
      persp.updateProjectionMatrix();
    }

    if (!hasSignaledReady.current) {
      hasSignaledReady.current = true;
      onFirstFrame();
      return;
    }

    if (reducedMotion) return;

    const dt = Math.min(rawDelta, 0.05);

    if (!entranceDoneRef.current && posCurveRef.current && lookCurveRef.current) {
      droneElapsedRef.current += dt;
      const rawT = Math.min(droneElapsedRef.current / DRONE_DURATION_SEC, 1);
      const easedT = easeInOutCubic(rawT);

      posCurveRef.current.getPoint(easedT, scratchPosRef.current);
      lookCurveRef.current.getPoint(easedT, scratchLookRef.current);

      persp.position.copy(scratchPosRef.current);
      persp.lookAt(scratchLookRef.current);

      if (rawT >= 1) {
        entranceDoneRef.current = true;
        smoothPointerRef.current = { x: 0, y: 0 };
      }
      return;
    }

    elapsedRef.current += dt;

    let targetX = pointerRef.current.x;
    let targetY = pointerRef.current.y;

    if (isMobile) {
      // Subtle automatic cinematic breathing drift on mobile
      targetX = Math.sin(elapsedRef.current * 0.42) * 0.35;
      targetY = Math.cos(elapsedRef.current * 0.28) * 0.22;
    }

    smoothPointerRef.current.x = THREE.MathUtils.damp(
      smoothPointerRef.current.x,
      targetX,
      3.2,
      dt
    );
    smoothPointerRef.current.y = THREE.MathUtils.damp(
      smoothPointerRef.current.y,
      targetY,
      3.2,
      dt
    );

    const nx = smoothPointerRef.current.x;
    const ny = smoothPointerRef.current.y;

    // Subtle parallax camera movement without excessive rotation or zoom
    const baseEye = baseEyeRef.current;
    const lookTarget = lookTargetRef.current;
    persp.position.set(baseEye.x + nx * 13, baseEye.y - ny * 5.5, baseEye.z);
    persp.lookAt(lookTarget.x + nx * 3.5, lookTarget.y - ny * 1.8, lookTarget.z);

    // Subtle mouse-responsive aim on the three overhead spotlights
    if (centerTargetRef.current) {
      centerTargetRef.current.position.x = nx * 18;
      centerTargetRef.current.position.y = 58 - ny * 6;
    }
    if (leftTargetRef.current) {
      leftTargetRef.current.position.x = -72 + nx * 14;
    }
    if (rightTargetRef.current) {
      rightTargetRef.current.position.x = 72 + nx * 14;
    }

    if (centerConeRef.current) {
      centerConeRef.current.rotation.z = nx * 0.06;
    }
    if (leftConeRef.current) {
      leftConeRef.current.rotation.z = -0.22 + nx * 0.05;
    }
    if (rightConeRef.current) {
      rightConeRef.current.rotation.z = 0.22 + nx * 0.05;
    }
  });

  const fogNear = isMobile ? 420 : 340;
  const fogFar = isMobile ? 760 : 660;

  return (
    <>
      <color attach="background" args={["#07020a"]} />
      <fog attach="fog" args={["#07020a", fogNear, fogFar]} />

      {/* Auditorium base ambient & hemisphere fill */}
      <ambientLight color="#1d1122" intensity={0.75} />
      <hemisphereLight color="#eadce6" groundColor="#07020a" intensity={0.62} />

      {/* Overhead Stage Spotlight Targets */}
      <object3D ref={centerTargetRef} position={[0, 58, -62]} />
      <object3D ref={leftTargetRef} position={[-72, 42, -38]} />
      <object3D ref={rightTargetRef} position={[72, 42, -38]} />

      {/* Central white key spotlight illuminating 3D text and main stage */}
      <spotLight
        ref={centerSpotRef}
        position={[0, 175, 42]}
        angle={0.44}
        penumbra={0.72}
        intensity={2.8}
        decay={0}
        color="#ffffff"
        castShadow={!isMobile}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />

      {/* Left soft white/pink rim spotlight */}
      <spotLight
        ref={leftSpotRef}
        position={[-125, 165, 36]}
        angle={0.48}
        penumbra={0.78}
        intensity={2.1}
        decay={0}
        color="#ffd4e8"
      />

      {/* Right soft white/pink rim spotlight */}
      <spotLight
        ref={rightSpotRef}
        position={[125, 165, 36]}
        angle={0.48}
        penumbra={0.78}
        intensity={2.1}
        decay={0}
        color="#ffd4e8"
      />

      {/* Subtle screen light bounce onto stage floor */}
      <pointLight
        position={[0, 48, -28]}
        intensity={1.1}
        distance={210}
        decay={1.2}
        color="#ffe3f1"
      />

      {/* Subtle desktop-only volumetric beam cones originating from overhead rig */}
      {!isMobile && (
        <group>
          <mesh ref={centerConeRef} position={[0, 108, -12]}>
            <coneGeometry args={[72, 165, 24, 1, true]} />
            <meshBasicMaterial
              color="#ffffff"
              transparent
              opacity={0.028}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh ref={leftConeRef} position={[-92, 106, -4]} rotation={[0, 0, -0.22]}>
            <coneGeometry args={[62, 165, 24, 1, true]} />
            <meshBasicMaterial
              color="#ff8ec3"
              transparent
              opacity={0.022}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh ref={rightConeRef} position={[92, 106, -4]} rotation={[0, 0, 0.22]}>
            <coneGeometry args={[62, 165, 24, 1, true]} />
            <meshBasicMaterial
              color="#ff8ec3"
              transparent
              opacity={0.022}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      )}

      {/* Extended dark auditorium ground beneath the stage */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 40]} receiveShadow>
        <planeGeometry args={[1200, 900]} />
        <meshStandardMaterial color="#07020a" roughness={0.68} metalness={0.25} />
      </mesh>

      {/* Attached GLB Virtual Auditorium Stage */}
      <StageGlbModel isMobile={isMobile} />

      {/* Actual 3D Stage Heading integrated on the upper header fascia */}
      <StageText3D />

      {/* Live Countdown rendered directly onto the central LED screen */}
      <LedScreenMesh remainingRef={remainingRef} onTextureReady={onTextureReady} />

      {/* Mystery speaker visuals on the left and right angled stage LED screens */}
      <SideScreensMesh />
    </>
  );
}

useGLTF.preload(MODEL_PATH);
