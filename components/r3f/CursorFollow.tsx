
"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform vec2 uDot;
  uniform vec2 uVelocity;
  uniform float uRadius;
  uniform float uPixelRatio;

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);

    // Stretch cursor in the direction of movement
    vec2 d = p - uMouse;
    float speed = length(uVelocity);
    vec2 dir = speed > 0.001 ? uVelocity / speed : vec2(1.0, 0.0);

    float stretch = clamp(speed * 0.02, 0.0, 0.6);
    float along = dot(d, dir);
    vec2 perp = d - along * dir;

    vec2 q = dir * along / (1.0 + stretch) +
             perp * (1.0 + stretch * 0.3);

    float circle = length(q) - uRadius;
    float dot_ = length(p - uDot) - 2.0 * uPixelRatio;

    float shape = smin(circle, dot_, 8.0 * uPixelRatio);

    float alpha = 1.0 - smoothstep(
      -uPixelRatio,
      uPixelRatio,
      shape
    );

    gl_FragColor = vec4(1.0, 1.0, 1.0, alpha);
  }
`;

function CursorMesh() {
  const { gl } = useThree();

  const mouse = useRef({ x: -500, y: -500 });
  const follow = useRef(new THREE.Vector2(-500, -500));
  const radius = useRef(5);
  const hovering = useRef(false);

  const size = useMemo(() => new THREE.Vector2(), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uResolution: { value: new THREE.Vector2() },
          uMouse: { value: new THREE.Vector2() },
          uDot: { value: new THREE.Vector2() },
          uVelocity: { value: new THREE.Vector2() },
          uRadius: { value: 5 },
          uPixelRatio: { value: 1 },
        },
      }),
    [],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;

      const el = e.target as Element | null;

      hovering.current = !!el?.closest?.(
        "a, button, [data-cursor-hover]"
      );
    };

    window.addEventListener("pointermove", onMove);

    return () => {
      window.removeEventListener("pointermove", onMove);
      material.dispose();
    };
  }, [material]);

  useFrame((_, delta) => {
    const dpr = gl.getPixelRatio();

    gl.getDrawingBufferSize(size);

    const t =
      1 - Math.pow(0.85, Math.min(delta, 0.1) * 60);

    const prevX = follow.current.x;
    const prevY = follow.current.y;

    follow.current.x +=
      (mouse.current.x - follow.current.x) * t;

    follow.current.y +=
      (mouse.current.y - follow.current.y) * t;

    // 5px normal and 11px hover radius
    radius.current +=
      ((hovering.current ? 11 : 5) - radius.current) * t;

    const u = material.uniforms;

    u.uResolution.value.copy(size);

    u.uMouse.value.set(
      follow.current.x * dpr,
      follow.current.y * dpr
    );

    u.uDot.value.set(
      mouse.current.x * dpr,
      mouse.current.y * dpr
    );

    u.uVelocity.value.set(
      follow.current.x - prevX,
      follow.current.y - prevY
    );

    u.uRadius.value = radius.current * dpr;
    u.uPixelRatio.value = dpr;
  });

  return (
    <mesh frustumCulled={false} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

export default function CursorFollow() {
  useEffect(() => {
    const style = document.createElement("style");

    style.textContent = "* { cursor: none !important; }";

    document.head.appendChild(style);

    return () => style.remove();
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        pointerEvents: "none",
        mixBlendMode: "difference",
      }}
    >
      <Canvas
        flat
        linear
        dpr={[1, 2]}
        gl={{ alpha: true }}
        style={{ pointerEvents: "none" }}
      >
        <CursorMesh />
      </Canvas>
    </div>
  );
}
