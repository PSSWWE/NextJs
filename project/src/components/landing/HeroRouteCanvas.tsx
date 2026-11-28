"use client";

import { useEffect, useRef } from "react";

type NodePoint = {
  code: string;
  xRatio: number;
  yRatio: number;
};

type Corridor = {
  from: number;
  to: number;
  arcLift: number;
  speed: number;
  offset: number;
  accent?: boolean;
};

const HUBS: NodePoint[] = [
  { code: "LHR", xRatio: 0.44, yRatio: 0.24 },
  { code: "FRA", xRatio: 0.56, yRatio: 0.28 },
  { code: "JFK", xRatio: 0.22, yRatio: 0.34 },
  { code: "DXB", xRatio: 0.72, yRatio: 0.42 },
  { code: "LHE", xRatio: 0.84, yRatio: 0.33 },
  { code: "SIN", xRatio: 0.92, yRatio: 0.54 },
];

const CORRIDORS: Corridor[] = [
  { from: 4, to: 3, arcLift: 0.08, speed: 0.14, offset: 0.1, accent: true },
  { from: 3, to: 1, arcLift: 0.11, speed: 0.11, offset: 0.45 },
  { from: 1, to: 0, arcLift: 0.06, speed: 0.16, offset: 0.72 },
  { from: 0, to: 2, arcLift: 0.13, speed: 0.09, offset: 0.28, accent: true },
  { from: 4, to: 5, arcLift: 0.1, speed: 0.12, offset: 0.6 },
  { from: 3, to: 0, arcLift: 0.15, speed: 0.08, offset: 0.85 },
];

function quadPoint(
  t: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number
) {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

export default function HeroRouteCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let pointerX = 0;
    let pointerY = 0;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reduceMotion) return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 14;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 10;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = reduceMotion ? 0 : (now - startTime) / 1000;
      ctx.clearRect(0, 0, width, height);

      const isDesktop = width >= 768;
      const ox = isDesktop ? pointerX : 0;
      const oy = isDesktop ? pointerY : 0;

      // Subtle architectural meridian arcs in upper sky
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        const radius = width * (0.28 + i * 0.14);
        ctx.arc(
          width * 0.68 + ox * 0.4,
          height * 0.72 + oy * 0.4,
          radius,
          Math.PI * 1.05,
          Math.PI * 1.92
        );
        ctx.stroke();
      }
      ctx.restore();

      if (!isDesktop) {
        // Keep mobile hero sky uncluttered behind headline
        return;
      }

      // Geodesic air-cargo corridors
      for (const corridor of CORRIDORS) {
        const a = HUBS[corridor.from];
        const b = HUBS[corridor.to];
        const x0 = a.xRatio * width + ox;
        const y0 = a.yRatio * height + oy;
        const x1 = b.xRatio * width + ox;
        const y1 = b.yRatio * height + oy;
        const cx = (x0 + x1) * 0.5;
        const cy = Math.min(y0, y1) - height * corridor.arcLift;

        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.strokeStyle = corridor.accent
          ? "rgba(201, 52, 18, 0.34)"
          : "rgba(212, 223, 234, 0.14)";
        ctx.lineWidth = corridor.accent ? 1.3 : 1;
        ctx.stroke();

        // Moving transit pulse
        const progress = (elapsed * corridor.speed + corridor.offset) % 1;
        const pt = quadPoint(progress, x0, y0, cx, cy, x1, y1);

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, corridor.accent ? 3 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = corridor.accent
          ? "rgba(201, 52, 18, 0.95)"
          : "rgba(244, 245, 247, 0.8)";
        ctx.fill();
      }

      // Hub anchors
      ctx.font = "600 11px Inter, system-ui, sans-serif";
      for (const hub of HUBS) {
        const hx = hub.xRatio * width + ox;
        const hy = hub.yRatio * height + oy;

        ctx.beginPath();
        ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(244, 245, 247, 0.55)";
        ctx.fill();

        ctx.fillStyle = "rgba(159, 176, 194, 0.48)";
        ctx.fillText(hub.code, hx + 7, hy + 4);
      }

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw(startTime);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
