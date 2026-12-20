'use client';

import { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const InvestorQuoteCoin = memo(function InvestorQuoteCoin() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let destroyed = false;
    let inView = false;
    let initialized = false;
    let rafId = 0;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let envTex: THREE.Texture | null = null;
    let holder: THREE.Group | null = null;
    let loadedModel: THREE.Group | null = null;
    let resizeObs: ResizeObserver | null = null;

    const resize = () => {
      if (!renderer || !camera || !canvas) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const drawFrame = (sec: number) => {
      if (!renderer || !scene || !camera) return;
      if (holder) {
        holder.rotation.y = Math.sin(sec * 0.72) * 0.4 - 0.28;
        holder.rotation.x = Math.cos(sec * 0.54) * 0.14 + 0.1;
        holder.position.y = Math.sin(sec * 1.1) * 0.04;
      }
      renderer.render(scene, camera);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const startTime = performance.now();
    const tick = (now: number) => {
      rafId = 0;
      if (destroyed || !inView || document.hidden) return;
      drawFrame((now - startTime) * 0.001);
      if (!reduced) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (destroyed || !initialized || !inView || document.hidden) return;
      if (reduced) {
        drawFrame(0);
        return;
      }
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const initScene = () => {
      if (initialized || destroyed) return;
      initialized = true;

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      scene.environment = envTex;

      camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      camera.position.set(0, 0.06, 5.2);
      camera.lookAt(0, 0, 0);

      const keyL = new THREE.DirectionalLight(0xffffff, 2.4);
      keyL.position.set(4.0, 5.0, 5.0);
      const fillL = new THREE.DirectionalLight(0xdbe8ff, 0.9);
      fillL.position.set(-4.0, 2.0, 4.0);
      const rimL = new THREE.DirectionalLight(0xff5a8c, 1.8);
      rimL.position.set(-3.0, -1.5, -4.0);
      scene.add(keyL, fillL, rimL, new THREE.AmbientLight(0x1f0814, 0.35));

      resize();
      resizeObs = new ResizeObserver(() => {
        resize();
        if (inView && !document.hidden) drawFrame((performance.now() - startTime) * 0.001);
      });
      resizeObs.observe(canvas);

      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .load('/assets/models/silver-coin.glb', ({ scene: model }) => {
          if (destroyed || !scene) {
            model.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                mesh.geometry?.dispose();
                const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                mats.forEach((m) => m?.dispose());
              }
            });
            return;
          }

          loadedModel = model;
          model.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
              m.metalness = 0.95;
              m.roughness = 0.3;
              m.envMapIntensity = 1.6;
              m.normalScale?.set(0.35, 0.35);
            }
          });

          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          model.position.copy(center.negate());

          const orient = new THREE.Group();
          orient.add(model);
          if (size.x <= size.y && size.x <= size.z) orient.rotation.y = Math.PI / 2;
          else if (size.y <= size.x && size.y <= size.z) orient.rotation.x = Math.PI / 2;

          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          orient.scale.setScalar(2.3 / maxDim);

          holder = new THREE.Group();
          holder.add(orient);
          scene.add(holder);

          drawFrame((performance.now() - startTime) * 0.001);
          ensureLoop();
        });

      ensureLoop();
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        ensureLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        inView = visible;
        if (visible) {
          if (!initialized) initScene();
          else ensureLoop();
        } else {
          stopLoop();
        }
      },
      { rootMargin: '240px 0px' }
    );
    io.observe(canvas);

    return () => {
      destroyed = true;
      stopLoop();
      io.disconnect();
      resizeObs?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);

      if (loadedModel) {
        loadedModel.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              if (!m) return;
              const std = m as THREE.MeshStandardMaterial;
              std.map?.dispose();
              std.normalMap?.dispose();
              std.roughnessMap?.dispose();
              std.metalnessMap?.dispose();
              std.aoMap?.dispose();
              m.dispose();
            });
          }
        });
      }
      envTex?.dispose();
      renderer?.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="investor-quote-ornament investor-quote-coin"
      aria-hidden="true"
    />
  );
});

export default InvestorQuoteCoin;
