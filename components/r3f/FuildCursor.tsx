"use client";

/**
 * FluidCursor: a real-time liquid simulation that follows the mouse.
 * three.js + React Three Fiber + GLSL (stable-fluids: advection,
 * vorticity confinement, pressure projection) rendered as white ink with
 * `mix-blend-mode: difference`, so it inverts whatever it flows over.
 *
 * - The normal arrow cursor stays visible.
 * - Moving the mouse pushes white liquid into the scene; it swirls, then
 *   fades away. When everything is still, nothing is simulated or drawn.
 *
 *   npm i three @react-three/fiber
 *   npm i -D @types/three
 *
 *   <FluidCursor />  // render once at the root of your app
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

// ---- tweak these -----------------------------------------------------------
const SIM_RESOLUTION = 250; // velocity grid (short side). Higher = finer, more detailed flow
const DYE_RESOLUTION = 560; // shape grid (short side). LOWER = chunkier, more pixelated edge
const SPLAT_SIZE = 0.001; // brush radius as a fraction of screen width
const SPLAT_MIN = 24; // brush radius limits in px
const SPLAT_MAX = 55;
const SPLAT_FORCE = 0.3; // how hard the mouse drags the liquid (bigger = flings further)
const INK_FADE = 0.95; // how fast the blob shrinks away (per second). Higher = vanishes sooner
const VELOCITY_FADE = 1; // how fast the flow dies down (per second). Lower = keeps drifting
const CURL = 5; // swirl / torn-edge strength (vorticity confinement)
const PRESSURE = 0.8; // pressure carried between frames (0–1)
const PRESSURE_ITERATIONS = 15; // solver accuracy
const THRESHOLD = 0.5; // ink level that counts as "solid". Higher = thinner blob
const IDLE_SECONDS = 2.5; // stop simulating this long after the last move
const MAX_PUSH = 900; // cap on push speed (sim texels/s) so fast flicks stay stable
const TELEPORT_PX = 350; // jumps bigger than this in one frame (e.g. re-entering the window) are ignored
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

const baseVertex = /* glsl */ `
  uniform vec2 texelSize;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    vL = vUv - vec2(texelSize.x, 0.0);
    vR = vUv + vec2(texelSize.x, 0.0);
    vT = vUv + vec2(0.0, texelSize.y);
    vB = vUv - vec2(0.0, texelSize.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const varyings = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
`;

// Adds a soft line of colour from A to B (a line, not a dot, so fast moves
// don't leave gaps).
const splatFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uTarget;
  uniform vec2  uViewport; // css px
  uniform vec2  uA;        // css px, y-up
  uniform vec2  uB;
  uniform float uRadius;   // css px
  uniform vec3  uColor;
  uniform float uMax;
  void main() {
    vec2 p  = vUv * uViewport;
    vec2 pa = p - uA;
    vec2 ba = uB - uA;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    float d = length(pa - ba * h);
    vec3 splat = exp(-(d * d) / (uRadius * uRadius)) * uColor;
    vec3 base = texture2D(uTarget, vUv).xyz;
    gl_FragColor = vec4(clamp(base + splat, -uMax, uMax), 1.0);
  }
`;

const advectionFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform vec2  velTexelSize;
  uniform float dt;
  uniform vec4  dissipation;
  void main() {
    vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * velTexelSize;
    gl_FragColor = texture2D(uSource, coord) / (1.0 + dissipation * dt);
  }
`;

const curlFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uVelocity;
  void main() {
    float L = texture2D(uVelocity, vL).y;
    float R = texture2D(uVelocity, vR).y;
    float T = texture2D(uVelocity, vT).x;
    float B = texture2D(uVelocity, vB).x;
    gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
  }
`;

const vorticityFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uVelocity;
  uniform sampler2D uCurl;
  uniform float curl;
  uniform float dt;
  void main() {
    float L = texture2D(uCurl, vL).x;
    float R = texture2D(uCurl, vR).x;
    float T = texture2D(uCurl, vT).x;
    float B = texture2D(uCurl, vB).x;
    float C = texture2D(uCurl, vUv).x;
    vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
    force /= length(force) + 1e-4;
    force *= curl * C;
    force.y *= -1.0;
    vec2 vel = texture2D(uVelocity, vUv).xy + force * dt;
    gl_FragColor = vec4(clamp(vel, -1000.0, 1000.0), 0.0, 1.0);
  }
`;

const divergenceFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uVelocity;
  void main() {
    float L = texture2D(uVelocity, vL).x;
    float R = texture2D(uVelocity, vR).x;
    float T = texture2D(uVelocity, vT).y;
    float B = texture2D(uVelocity, vB).y;
    vec2 C = texture2D(uVelocity, vUv).xy;
    if (vL.x < 0.0) L = -C.x;   // walls at the screen edges
    if (vR.x > 1.0) R = -C.x;
    if (vT.y > 1.0) T = -C.y;
    if (vB.y < 0.0) B = -C.y;
    gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
  }
`;

const clearFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uTexture;
  uniform float value;
  void main() {
    gl_FragColor = value * texture2D(uTexture, vUv);
  }
`;

const pressureFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  void main() {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    float div = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
  }
`;

const gradientSubtractFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;
  void main() {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    vec2 vel = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
    gl_FragColor = vec4(vel, 0.0, 1.0);
  }
`;

const displayFrag = /* glsl */ `
  ${varyings}
  uniform sampler2D uDye;
  uniform vec2  uDyeSize;
  uniform float uThreshold;
  void main() {
    // sample at the centre of each coarse cell -> blocky, pixel-edged shape
    vec2 uv = (floor(vUv * uDyeSize) + 0.5) / uDyeSize;
    float ink = texture2D(uDye, uv).r;
    if (ink < uThreshold) discard;
    gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Render-target helpers
// ---------------------------------------------------------------------------

type DoubleTarget = {
  read: THREE.WebGLRenderTarget;
  write: THREE.WebGLRenderTarget;
  swap: () => void;
  texel: THREE.Vector2;
  dispose: () => void;
};

function createTarget(w: number, h: number) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

function createDouble(w: number, h: number): DoubleTarget {
  const t: DoubleTarget = {
    read: createTarget(w, h),
    write: createTarget(w, h),
    texel: new THREE.Vector2(1 / w, 1 / h),
    swap() {
      const tmp = t.read;
      t.read = t.write;
      t.write = tmp;
    },
    dispose() {
      t.read.dispose();
      t.write.dispose();
    },
  };
  return t;
}

function gridSize(base: number, width: number, height: number) {
  const aspect = width / height;
  const long = Math.round(base * Math.max(aspect, 1 / aspect));
  const short = Math.round(base);
  return width > height ? { w: long, h: short } : { w: short, h: long };
}

function makeMaterial(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: baseVertex,
    fragmentShader,
    uniforms: { texelSize: { value: new THREE.Vector2() }, ...uniforms },
    depthTest: false,
    depthWrite: false,
  });
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

function Fluid() {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const displayRef = useRef<THREE.Mesh>(null);

  const mouse = useRef({ x: 0, y: 0, px: 0, py: 0, seen: false, moved: false });
  const lastMove = useRef(-Infinity);
  const cleared = useRef(false);

  // offscreen quad used for every simulation pass
  const pass = useMemo(() => {
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    scene.add(quad);
    return { scene, camera, quad };
  }, []);

  const mats = useMemo(
    () => ({
      splat: makeMaterial(splatFrag, {
        uTarget: { value: null },
        uViewport: { value: new THREE.Vector2() },
        uA: { value: new THREE.Vector2() },
        uB: { value: new THREE.Vector2() },
        uRadius: { value: SPLAT_MIN },
        uColor: { value: new THREE.Vector3() },
        uMax: { value: 1 },
      }),
      advection: makeMaterial(advectionFrag, {
        uVelocity: { value: null },
        uSource: { value: null },
        velTexelSize: { value: new THREE.Vector2() },
        dt: { value: 0 },
        dissipation: { value: new THREE.Vector4() },
      }),
      curl: makeMaterial(curlFrag, { uVelocity: { value: null } }),
      vorticity: makeMaterial(vorticityFrag, {
        uVelocity: { value: null },
        uCurl: { value: null },
        curl: { value: CURL },
        dt: { value: 0 },
      }),
      divergence: makeMaterial(divergenceFrag, { uVelocity: { value: null } }),
      clear: makeMaterial(clearFrag, { uTexture: { value: null }, value: { value: PRESSURE } }),
      pressure: makeMaterial(pressureFrag, {
        uPressure: { value: null },
        uDivergence: { value: null },
      }),
      gradient: makeMaterial(gradientSubtractFrag, {
        uPressure: { value: null },
        uVelocity: { value: null },
      }),
    }),
    []
  );

  const displayMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: baseVertex,
        fragmentShader: displayFrag,
        uniforms: {
          texelSize: { value: new THREE.Vector2() },
          uDye: { value: null },
          uDyeSize: { value: new THREE.Vector2(1, 1) },
          uThreshold: { value: THRESHOLD },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    []
  );

  // (re)create the simulation grids whenever the viewport changes
  const fbos = useMemo(() => {
    const sim = gridSize(SIM_RESOLUTION, size.width, size.height);
    const dye = gridSize(DYE_RESOLUTION, size.width, size.height);
    return {
      velocity: createDouble(sim.w, sim.h),
      pressure: createDouble(sim.w, sim.h),
      dye: createDouble(dye.w, dye.h),
      divergence: createTarget(sim.w, sim.h),
      curl: createTarget(sim.w, sim.h),
      simTexel: new THREE.Vector2(1 / sim.w, 1 / sim.h),
    };
  }, [size.width, size.height]);

  useEffect(
    () => () => {
      fbos.velocity.dispose();
      fbos.pressure.dispose();
      fbos.dye.dispose();
      fbos.divergence.dispose();
      fbos.curl.dispose();
    },
    [fbos]
  );

  useEffect(() => {
    const m = mouse.current;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      // position relative to this canvas (which fills its parent, e.g. the hero)
      const r = gl.domElement.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) {
        // pointer is outside the parent: stop, and start a fresh stroke on return
        m.seen = false;
        m.moved = false;
        return;
      }
      if (!m.seen) {
        m.px = x;
        m.py = y;
        m.seen = true;
      }
      m.x = x;
      m.y = y;
      m.moved = true;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      Object.values(mats).forEach((mt) => mt.dispose());
      displayMat.dispose();
      pass.quad.geometry.dispose();
    };
  }, [mats, displayMat, pass, gl]);

  useFrame(({ clock }, delta) => {
    const now = clock.elapsedTime;
    const m = mouse.current;
    const dt = Math.min(delta, 1 / 30);
    const W = size.width;
    const H = size.height;

    const render = (material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget, texel: THREE.Vector2) => {
      material.uniforms.texelSize.value.copy(texel);
      pass.quad.material = material;
      gl.setRenderTarget(target);
      gl.render(pass.scene, pass.camera);
    };

    const movedPx = Math.hypot(m.x - m.px, m.y - m.py);
    const teleport = movedPx > TELEPORT_PX;
    const hasMove = m.moved && movedPx > 0.5 && !teleport;
    if (hasMove) lastMove.current = now;

    // idle: nothing to simulate or draw
    if (now - lastMove.current > IDLE_SECONDS) {
      m.px = m.x;
      m.py = m.y;
      m.moved = false;
      if (displayRef.current) displayRef.current.visible = false;
      if (!cleared.current) {
        // wipe leftovers so the next move starts from a clean slate
        const prev = gl.getRenderTarget();
        [fbos.velocity, fbos.pressure, fbos.dye].forEach((d) => {
          [d.read, d.write].forEach((t) => {
            gl.setRenderTarget(t);
            gl.clear();
          });
        });
        gl.setRenderTarget(prev);
        cleared.current = true;
      }
      return;
    }
    cleared.current = false;
    if (displayRef.current) displayRef.current.visible = true;

    const { velocity, pressure, dye, divergence, curl, simTexel } = fbos;
    const prevTarget = gl.getRenderTarget();
    const prevAutoClear = gl.autoClear;
    gl.autoClear = false;

    // ---- 1. mouse input: push velocity + add ink along the path ----------
    if (hasMove) {
      const ax = m.px, ay = H - m.py; // y-up css px
      const bx = m.x, by = H - m.y;
      const s = mats.splat.uniforms;
      s.uViewport.value.set(W, H);
      s.uA.value.set(ax, ay);
      s.uB.value.set(bx, by);
      s.uRadius.value = Math.min(SPLAT_MAX, Math.max(SPLAT_MIN, W * SPLAT_SIZE));

      // mouse speed in sim texels / second
      let vx = ((bx - ax) / Math.max(delta, 1e-3)) * (1 / simTexel.x / W) * SPLAT_FORCE;
      let vy = ((by - ay) / Math.max(delta, 1e-3)) * (1 / simTexel.y / H) * SPLAT_FORCE;
      const speed = Math.hypot(vx, vy);
      if (speed > MAX_PUSH) {
        vx *= MAX_PUSH / speed;
        vy *= MAX_PUSH / speed;
      }
      s.uTarget.value = velocity.read.texture;
      s.uColor.value.set(vx, vy, 0);
      s.uMax.value = 1000;
      render(mats.splat, velocity.write, simTexel);
      velocity.swap();

      s.uTarget.value = dye.read.texture;
      s.uColor.value.set(1, 1, 1);
      s.uMax.value = 1;
      render(mats.splat, dye.write, dye.texel);
      dye.swap();
    }
    m.px = m.x;
    m.py = m.y;
    m.moved = false;

    // ---- 2. vorticity confinement (keeps the swirls alive) ---------------
    mats.curl.uniforms.uVelocity.value = velocity.read.texture;
    render(mats.curl, curl, simTexel);

    const v = mats.vorticity.uniforms;
    v.uVelocity.value = velocity.read.texture;
    v.uCurl.value = curl.texture;
    v.dt.value = dt;
    render(mats.vorticity, velocity.write, simTexel);
    velocity.swap();

    // ---- 3. pressure projection (makes it incompressible = liquid) -------
    mats.divergence.uniforms.uVelocity.value = velocity.read.texture;
    render(mats.divergence, divergence, simTexel);

    mats.clear.uniforms.uTexture.value = pressure.read.texture;
    render(mats.clear, pressure.write, simTexel);
    pressure.swap();

    const p = mats.pressure.uniforms;
    p.uDivergence.value = divergence.texture;
    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      p.uPressure.value = pressure.read.texture;
      render(mats.pressure, pressure.write, simTexel);
      pressure.swap();
    }

    const g = mats.gradient.uniforms;
    g.uPressure.value = pressure.read.texture;
    g.uVelocity.value = velocity.read.texture;
    render(mats.gradient, velocity.write, simTexel);
    velocity.swap();

    // ---- 4. advection (move velocity and ink along the flow) -------------
    const a = mats.advection.uniforms;
    a.dt.value = dt;
    a.velTexelSize.value.copy(simTexel);

    a.uVelocity.value = velocity.read.texture;
    a.uSource.value = velocity.read.texture;
    a.dissipation.value.set(VELOCITY_FADE, VELOCITY_FADE, VELOCITY_FADE, VELOCITY_FADE);
    render(mats.advection, velocity.write, simTexel);
    velocity.swap();

    a.uVelocity.value = velocity.read.texture;
    a.uSource.value = dye.read.texture;
    a.dissipation.value.set(INK_FADE, INK_FADE, INK_FADE, INK_FADE);
    render(mats.advection, dye.write, dye.texel);
    dye.swap();

    gl.setRenderTarget(prevTarget);
    gl.autoClear = prevAutoClear;

    // ---- 5. show the ink --------------------------------------------------
    displayMat.uniforms.uDye.value = dye.read.texture;
    displayMat.uniforms.uDyeSize.value.set(dye.read.width, dye.read.height);
  });

  return (
    <mesh ref={displayRef} frustumCulled={false} material={displayMat} visible={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

type FluidCursorProps = {
  /**
   * "normal": always pure white, on any background (default).
   * "difference": inverts what it passes over (white on black, black on white).
   */
  blend?: "normal" | "difference";
};

export default function FluidCursor({ blend = "normal" }: FluidCursorProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  // only on devices with a mouse/trackpad, and not for reduced-motion users
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(fine.matches && !reduce.matches);
    update();
    fine.addEventListener("change", update);
    reduce.addEventListener("change", update);
    return () => {
      fine.removeEventListener("change", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  // the layer fills its parent (e.g. the hero): make sure the parent can hold it,
  // and stop rendering whenever the parent is off screen
  useEffect(() => {
    const el = wrap.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0 });
    io.observe(parent);
    return () => io.disconnect();
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={wrap}
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 50,
        overflow: "hidden",
        pointerEvents: "none",
        mixBlendMode: blend,
      }}
    >
      <Canvas
        flat
        linear
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: false, powerPreference: "high-performance" }}
        // R3F turns pointer events back on for its wrapper; keep the page clickable
        frameloop={inView ? "always" : "never"}
        style={{ pointerEvents: "none" }}
      >
        <Fluid />
      </Canvas>
    </div>
  );
}