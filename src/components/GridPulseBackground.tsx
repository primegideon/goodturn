"use client";

import { useEffect, useRef } from "react";

interface ActiveCell {
  alpha: number;
  r: number;
  g: number;
  b: number;
  decay: number;
}

interface TapRipple {
  col: number;
  row: number;
  radius: number;
  maxRadius: number;
  speed: number;
  colorPhase: number;
}

type RGB = [number, number, number];

// Curated GoodTurn light-mode palette:
// acid lime -> mint -> sunny gold -> tangerine -> GoodTurn vermilion -> coral rose
const PRISM_STOPS: RGB[] = [
  [216, 249, 68],  // acid lime (#D8FF3E)
  [185, 242, 72],  // bright lime-spark
  [250, 204, 21],  // sunny gold
  [251, 146, 60],  // vibrant amber
  [255, 75, 31],   // electric tangerine (#FF4B1F)
  [214, 54, 13],   // GoodTurn vermilion (#E5390D)
  [244, 63, 94],   // playful coral rose
];

const AMBIENT_COLORS: RGB[] = [
  [216, 249, 68],  // acid lime
  [255, 75, 31],   // tangerine
  [214, 54, 13],   // vermilion
  [250, 204, 21],  // gold
  [244, 63, 94],   // coral rose
  [52, 211, 153],  // fresh mint
  [24, 24, 27],    // crisp ink dot
];

function samplePrismColor(t: number): RGB {
  const wrapped = ((t % 1) + 1) % 1;
  // Ping-pong along the vibrant spectrum so it never jumps abruptly or hits muddy hues
  const pingPong = wrapped < 0.5 ? wrapped * 2 : (1 - wrapped) * 2;
  const scaled = pingPong * (PRISM_STOPS.length - 1);
  const idx = Math.floor(scaled);
  const next = Math.min(PRISM_STOPS.length - 1, idx + 1);
  const f = scaled - idx;
  const a = PRISM_STOPS[idx];
  const b = PRISM_STOPS[next];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

interface GridPulseBackgroundProps {
  className?: string;
}

export function GridPulseBackground({ className = "" }: GridPulseBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );
    let reducedMotion = reducedMotionQuery.matches;
    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
    };
    reducedMotionQuery.addEventListener("change", onMotionChange);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let cellSize = 26;
    let cols = 0;
    let rows = 0;

    // Pre-rendered static fine grid backdrop for ultra-low per-frame overhead
    const gridCanvas = document.createElement("canvas");
    const gridCtx = gridCanvas.getContext("2d", { alpha: false });

    const activeCells = new Map<number, ActiveCell>();
    const ripples: TapRipple[] = [];

    const cellKey = (col: number, row: number) => row * cols + col;

    function rebuildGridBackdrop() {
      const rect = canvas!.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cellSize = width < 640 ? 22 : 26;
      cols = Math.ceil(width / cellSize);
      rows = Math.ceil(height / cellSize);

      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      gridCanvas.width = Math.round(width * dpr);
      gridCanvas.height = Math.round(height * dpr);
      if (gridCtx) {
        gridCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        gridCtx.fillStyle = "#FCFBF9";
        gridCtx.fillRect(0, 0, width, height);

        // Crisp subtle warm-stone hairline gridlines
        gridCtx.strokeStyle = "rgba(17, 17, 17, 0.065)";
        gridCtx.lineWidth = 1;
        gridCtx.beginPath();
        for (let x = 0; x <= width; x += cellSize) {
          const px = x + 0.5;
          gridCtx.moveTo(px, 0);
          gridCtx.lineTo(px, height);
        }
        for (let y = 0; y <= height; y += cellSize) {
          const py = y + 0.5;
          gridCtx.moveTo(0, py);
          gridCtx.lineTo(width, py);
        }
        gridCtx.stroke();

        // Whisper-soft warm edge vignette
        const vignette = gridCtx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.28,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.85
        );
        vignette.addColorStop(0, "rgba(248, 247, 243, 0)");
        vignette.addColorStop(1, "rgba(218, 212, 200, 0.28)");
        gridCtx.fillStyle = vignette;
        gridCtx.fillRect(0, 0, width, height);
      }

      activeCells.clear();
      ripples.length = 0;
    }

    function igniteCell(
      col: number,
      row: number,
      alpha: number,
      color: RGB,
      decay: number
    ) {
      if (col < 0 || col >= cols || row < 0 || row >= rows) return;
      const key = cellKey(col, row);
      const existing = activeCells.get(key);
      if (existing) {
        if (alpha >= existing.alpha * 0.92) {
          existing.alpha = Math.min(1, alpha);
          existing.r = color[0];
          existing.g = color[1];
          existing.b = color[2];
          existing.decay = decay;
        }
        return;
      }
      activeCells.set(key, {
        alpha: Math.min(1, alpha),
        r: color[0],
        g: color[1],
        b: color[2],
        decay,
      });
    }

    function paintBrush(
      px: number,
      py: number,
      timeSec: number,
      intensity = 1,
      spread = 2.8
    ) {
      const centerCol = Math.floor(px / cellSize);
      const centerRow = Math.floor(py / cellSize);
      const rCeil = Math.ceil(spread);

      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dx = -rCeil; dx <= rCeil; dx++) {
          const dist = Math.hypot(dx, dy);
          if (dist > spread) continue;
          const col = centerCol + dx;
          const row = centerRow + dy;
          if (col < 0 || col >= cols || row < 0 || row >= rows) continue;

          // Distinct scattered pixel cluster matching the video's chunky grid pulses
          const falloff = 1 - dist / spread;
          if (dist > 0.9 && Math.random() > 0.16 + falloff * 0.72) continue;

          const nx = cols > 0 ? col / cols : 0;
          const ny = rows > 0 ? row / rows : 0;
          const colorPhase =
            ny * 0.42 + (1 - nx) * 0.18 + timeSec * 0.08 + (Math.random() - 0.5) * 0.05;
          const color = samplePrismColor(colorPhase);

          // Crisp varied brightness per square so clusters look sparkling and pixelated
          const alpha = Math.min(
            1,
            intensity * (0.58 + falloff * 0.42) * (0.82 + Math.random() * 0.22)
          );
          const decay = 1.45 + (1 - falloff) * 1.45 + Math.random() * 0.45;
          igniteCell(col, row, alpha, color, decay);
        }
      }
    }

    function spawnRipple(px: number, py: number, timeSec: number) {
      const col = Math.floor(px / cellSize);
      const row = Math.floor(py / cellSize);
      const nx = cols > 0 ? col / cols : 0;
      const ny = rows > 0 ? row / rows : 0;
      const colorPhase = ny * 0.4 + (1 - nx) * 0.2 + timeSec * 0.08;

      paintBrush(px, py, timeSec, 1, 2.2);
      if (!reducedMotion) {
        ripples.push({
          col,
          row,
          radius: 0.6,
          maxRadius: width < 640 ? 6.2 : 8.2,
          speed: 15,
          colorPhase,
        });
      }
    }

    let lastPointerX: number | null = null;
    let lastPointerY: number | null = null;
    let lastPointerTime = 0;

    function toLocalCoords(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion) return;
      const { x, y } = toLocalCoords(event.clientX, event.clientY);
      if (x < 0 || x > width || y < 0 || y > height) {
        lastPointerX = null;
        lastPointerY = null;
        return;
      }
      const nowSec = performance.now() / 1000;
      const isTouch = event.pointerType === "touch";

      if (
        lastPointerX !== null &&
        lastPointerY !== null &&
        nowSec - lastPointerTime < 0.25
      ) {
        const dx = x - lastPointerX;
        const dy = y - lastPointerY;
        const dist = Math.hypot(dx, dy);
        const step = cellSize * 0.8;
        const steps = Math.max(1, Math.min(14, Math.ceil(dist / step)));
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          paintBrush(
            lastPointerX + dx * t,
            lastPointerY + dy * t,
            nowSec,
            1,
            isTouch ? 2.4 : 2.85
          );
        }
      } else {
        paintBrush(x, y, nowSec, 1, isTouch ? 2.4 : 2.85);
      }

      lastPointerX = x;
      lastPointerY = y;
      lastPointerTime = nowSec;
    };

    const handlePointerDown = (event: PointerEvent) => {
      const { x, y } = toLocalCoords(event.clientX, event.clientY);
      if (x < 0 || x > width || y < 0 || y > height) return;
      const nowSec = performance.now() / 1000;
      spawnRipple(x, y, nowSec);
      lastPointerX = x;
      lastPointerY = y;
      lastPointerTime = nowSec;
    };

    const handlePointerLeave = () => {
      lastPointerX = null;
      lastPointerY = null;
    };

    rebuildGridBackdrop();

    // Seed a couple of calm ambient squares immediately
    for (let i = 0; i < 3; i++) {
      const col = Math.floor(Math.random() * Math.max(1, cols));
      const row = Math.floor(Math.random() * Math.max(1, rows));
      const color =
        AMBIENT_COLORS[Math.floor(Math.random() * AMBIENT_COLORS.length)];
      igniteCell(col, row, 0.88, color, 0.85);
    }

    const resizeObserver = new ResizeObserver(rebuildGridBackdrop);
    resizeObserver.observe(canvas);

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    document.addEventListener("pointerleave", handlePointerLeave);

    let rafId = 0;
    let lastFrameMs = performance.now();
    let ambientTimer = 0.5;

    const render = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      // Ambient autonomous single-cell pulses matching the video's calm idle rhythm
      if (!reducedMotion) {
        ambientTimer -= dt;
        if (ambientTimer <= 0) {
          const burst = Math.random() < 0.25 ? 2 : 1;
          for (let i = 0; i < burst; i++) {
            const col = Math.floor(Math.random() * Math.max(1, cols));
            const row = Math.floor(Math.random() * Math.max(1, rows));
            const color =
              AMBIENT_COLORS[Math.floor(Math.random() * AMBIENT_COLORS.length)];
            igniteCell(
              col,
              row,
              0.78 + Math.random() * 0.22,
              color,
              0.7 + Math.random() * 0.45
            );
          }
          ambientTimer = 0.48 + Math.random() * 0.65;
        }
      }

      // Advance tap ripples cleanly through the curated jewel color ramp
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        const prevRadius = rip.radius;
        rip.radius += rip.speed * dt;
        const life = 1 - rip.radius / rip.maxRadius;

        if (life <= 0) {
          ripples.splice(i, 1);
          continue;
        }

        const rCeil = Math.ceil(rip.radius + 1);
        for (let dy = -rCeil; dy <= rCeil; dy++) {
          for (let dx = -rCeil; dx <= rCeil; dx++) {
            const dist = Math.hypot(dx, dy);
            if (dist >= prevRadius - 0.35 && dist <= rip.radius + 0.35) {
              if (Math.random() > 0.72) continue;
              const color = samplePrismColor(rip.colorPhase + dist * 0.055);
              const alpha = (0.48 + life * 0.5) * (0.85 + Math.random() * 0.15);
              igniteCell(
                rip.col + dx,
                rip.row + dy,
                alpha,
                color,
                2.0 + (1 - life) * 0.9
              );
            }
          }
        }
      }

      // Blit pre-rendered fine grid backdrop in one fast draw call
      ctx.drawImage(gridCanvas, 0, 0, width, height);

      // Draw razor-sharp individual lit squares with crisp 1px grid gap
      const innerSize = cellSize - 1;
      for (const [key, cell] of activeCells) {
        cell.alpha *= Math.exp(-dt * cell.decay);
        if (cell.alpha < 0.02) {
          activeCells.delete(key);
          continue;
        }

        const col = key % cols;
        const row = (key - col) / cols;
        const x = col * cellSize;
        const y = row * cellSize;

        // Sharp, vibrant square inside its exact grid cell (no muddy neighbor bleed!)
        ctx.fillStyle = `rgba(${cell.r}, ${cell.g}, ${cell.b}, ${cell.alpha.toFixed(3)})`;
        ctx.fillRect(x + 1, y + 1, innerSize, innerSize);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      reducedMotionQuery.removeEventListener("change", onMotionChange);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="grid-pulse-canvas"
      aria-hidden="true"
      className={`block h-full w-full select-none ${className}`}
    />
  );
}
