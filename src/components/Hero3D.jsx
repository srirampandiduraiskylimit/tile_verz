import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createHeroCamera } from '../three/camera';
import { TileParticles } from '../three/tileParticles';
import { createHeroScene, renderHeroFrame } from '../three/scene';

const Hero3D = () => {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const scene = new THREE.Scene();
    const camera = createHeroCamera(Math.max(1, wrap.clientWidth), Math.max(1, wrap.clientHeight));
    const setup = createHeroScene(renderer, scene);
    const particles = new TileParticles(scene, { count: 1000 });

    const mouse = new THREE.Vector2(0, 0);
    const AUTO_FORMATION_STOPS = [0.05, 0.25, 0.45, 0.65, 0.85, 0.98];
    const AUTO_STEP_SECONDS = 3.2;
    let raf = 0;
    let running = true;
    let last = performance.now();

    const onResize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    onResize();

    const onPointer = (e) => {
      const rect = wrap.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      mouse.x = nx;
      mouse.y = ny;
    };

    const tick = (t) => {
      if (!running) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;

      const elapsedSec = t / 1000;
      const stopIndex = Math.floor(elapsedSec / AUTO_STEP_SECONDS) % AUTO_FORMATION_STOPS.length;
      const progress = AUTO_FORMATION_STOPS[stopIndex];

      renderHeroFrame({
        renderer,
        scene,
        camera,
        particles,
        dt,
        elapsed: elapsedSec,
        mouse,
        scrollProgress: progress,
      });

      raf = requestAnimationFrame(tick);
    };

    wrap.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('resize', onResize);
    raf = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      wrap.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      particles.dispose();
      scene.environment = null;
      setup.env.texture.dispose();
      setup.env.dispose();
      setup.pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={wrapRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
};

export default Hero3D;

