import { useEffect, useRef } from 'react';

interface Point {
  x: number;
  y: number;
}

interface Trace {
  points: Point[];
  totalLen: number;
  segmentLens: number[];
  hasPadStart: boolean;
  hasPadEnd: boolean;
}

interface Pulse {
  traceIdx: number;
  progress: number; // 0..1
  speed: number; // normalized units per sec
  length: number; // trail length in px
  color: string;
  glow: string;
}

function buildTraces(w: number, h: number): Trace[] {
  const step = 48;
  const cols = Math.max(8, Math.ceil(w / step));
  const rows = Math.max(6, Math.ceil(h / step));
  const traces: Trace[] = [];

  // Deterministic pseudo-random helper for balanced layout
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const count = Math.min(34, Math.max(16, Math.floor((w * h) / 48000)));
  for (let i = 0; i < count; i++) {
    let gx = Math.floor(rand() * cols);
    let gy = Math.floor(rand() * rows);
    const pts: Point[] = [{ x: gx * step, y: gy * step }];
    const segments = 3 + Math.floor(rand() * 4);
    let dirX = rand() > 0.5 ? 1 : -1;
    let dirY = rand() > 0.5 ? 1 : -1;

    for (let s = 0; s < segments; s++) {
      const mode = rand();
      const len = 1 + Math.floor(rand() * 4);
      if (mode < 0.4) {
        gx += dirX * len;
      } else if (mode < 0.78) {
        gy += dirY * len;
      } else {
        // 45-degree chamfered PCB routing
        const d = Math.min(2, len);
        gx += dirX * d;
        gy += dirY * d;
      }
      if (rand() < 0.35) dirX = -dirX;
      if (rand() < 0.35) dirY = -dirY;
      gx = Math.max(0, Math.min(cols, gx));
      gy = Math.max(0, Math.min(rows, gy));
      const last = pts[pts.length - 1];
      const next = { x: gx * step, y: gy * step };
      if (next.x !== last.x || next.y !== last.y) {
        pts.push(next);
      }
    }

    if (pts.length >= 2) {
      const segmentLens: number[] = [];
      let totalLen = 0;
      for (let k = 1; k < pts.length; k++) {
        const dx = pts[k].x - pts[k - 1].x;
        const dy = pts[k].y - pts[k - 1].y;
        const d = Math.hypot(dx, dy);
        segmentLens.push(d);
        totalLen += d;
      }
      if (totalLen > step * 1.5) {
        traces.push({
          points: pts,
          totalLen,
          segmentLens,
          hasPadStart: rand() > 0.25,
          hasPadEnd: rand() > 0.2,
        });
      }
    }
  }
  return traces;
}

function pointAtDistance(trace: Trace, dist: number): Point {
  const clamped = Math.max(0, Math.min(trace.totalLen, dist));
  let acc = 0;
  for (let i = 0; i < trace.segmentLens.length; i++) {
    const segLen = trace.segmentLens[i];
    if (acc + segLen >= clamped || i === trace.segmentLens.length - 1) {
      const t = segLen > 0 ? (clamped - acc) / segLen : 0;
      const a = trace.points[i];
      const b = trace.points[i + 1];
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    acc += segLen;
  }
  return trace.points[0];
}

export function CircuitBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let traces: Trace[] = [];
    let pulses: Pulse[] = [];
    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      traces = buildTraces(width, height);
      pulses = [];
      for (let i = 0; i < Math.min(12, traces.length); i++) {
        spawnPulse(Math.random());
      }
    };

    const spawnPulse = (initialProgress = 0) => {
      if (traces.length === 0) return;
      const traceIdx = Math.floor(Math.random() * traces.length);
      const isCyan = Math.random() > 0.36;
      pulses.push({
        traceIdx,
        progress: initialProgress,
        speed: 0.14 + Math.random() * 0.18,
        length: 68 + Math.random() * 72,
        color: isCyan ? '#06B6D4' : '#10B981',
        glow: isCyan ? 'rgba(6, 182, 212, 0.7)' : 'rgba(16, 185, 129, 0.7)',
      });
    };

    const renderStatic = () => {
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric radial depth wash
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.12,
        60,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.78
      );
      grad.addColorStop(0, 'rgba(6, 182, 212, 0.065)');
      grad.addColorStop(0.5, 'rgba(16, 185, 129, 0.02)');
      grad.addColorStop(1, 'rgba(6, 9, 15, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Faint PCB micro-grid dots
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      const step = 48;
      for (let x = step; x < width; x += step) {
        for (let y = step; y < height; y += step) {
          ctx.fillRect(x - 0.5, y - 0.5, 1.2, 1.2);
        }
      }

      // Draw traces
      ctx.lineWidth = 1;
      for (const trace of traces) {
        ctx.beginPath();
        ctx.moveTo(trace.points[0].x, trace.points[0].y);
        for (let i = 1; i < trace.points.length; i++) {
          ctx.lineTo(trace.points[i].x, trace.points[i].y);
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.085)';
        ctx.stroke();

        // Solder vias / pads
        const drawPad = (pt: Point) => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#070b12';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.22)';
          ctx.stroke();
        };
        if (trace.hasPadStart) drawPad(trace.points[0]);
        if (trace.hasPadEnd) drawPad(trace.points[trace.points.length - 1]);
      }
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      renderStatic();

      if (!prefersReduced) {
        const nextPulses: Pulse[] = [];
        for (const p of pulses) {
          p.progress += p.speed * dt;
          if (p.progress > 1.25) continue;

          const trace = traces[p.traceIdx];
          if (!trace) continue;
          const headDist = p.progress * trace.totalLen;
          const tailDist = Math.max(0, headDist - p.length);
          const steps = 10;

          if (headDist > 0 && tailDist < trace.totalLen) {
            for (let i = 0; i < steps; i++) {
              const t0 = tailDist + ((headDist - tailDist) * i) / steps;
              const t1 = tailDist + ((headDist - tailDist) * (i + 1)) / steps;
              if (t1 <= 0 || t0 >= trace.totalLen) continue;
              const p0 = pointAtDistance(trace, t0);
              const p1 = pointAtDistance(trace, t1);
              const alpha = ((i + 1) / steps) * 0.65;
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.strokeStyle =
                p.color === '#06B6D4'
                  ? `rgba(6, 182, 212, ${alpha.toFixed(3)})`
                  : `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 1.6 + (i / steps) * 0.8;
              ctx.stroke();
            }

            if (headDist <= trace.totalLen) {
              const head = pointAtDistance(trace, headDist);
              ctx.save();
              ctx.beginPath();
              ctx.arc(head.x, head.y, 2.5, 0, Math.PI * 2);
              ctx.fillStyle = p.color;
              ctx.shadowColor = p.glow;
              ctx.shadowBlur = 10;
              ctx.fill();
              ctx.restore();
            }
          }
          nextPulses.push(p);
        }
        pulses = nextPulses;

        while (pulses.length < Math.min(11, traces.length) && Math.random() < 0.08) {
          spawnPulse(0);
        }

        rafId = requestAnimationFrame(drawFrame);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    if (prefersReduced) {
      renderStatic();
    } else {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-85"
    />
  );
}
