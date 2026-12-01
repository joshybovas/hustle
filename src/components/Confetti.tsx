import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/motion";
import type { BurstKind } from "../lib/season";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  spin: number;
  drift: number;
  hue: number;
};

type Plan = {
  count: number;
  gravity: number;
  fromTop: boolean;
  duration: number;
  hue: [number, number];
  saturation: number;
  lightness: number;
  alpha: number;
  size: [number, number];
  speed: [number, number];
};

const PLANS: Record<BurstKind, Plan> = {
  confetti: {
    count: 90,
    gravity: 0.16,
    fromTop: false,
    duration: 2300,
    hue: [42, 54],
    saturation: 72,
    lightness: 58,
    alpha: 0.95,
    size: [3, 8],
    speed: [3, 10],
  },
  sparkles: {
    count: 80,
    gravity: 0.035,
    fromTop: false,
    duration: 2600,
    hue: [330, 370],
    saturation: 70,
    lightness: 72,
    alpha: 0.95,
    size: [2.6, 6],
    speed: [1.6, 5],
  },
  snow: {
    count: 110,
    gravity: 0.022,
    fromTop: true,
    duration: 5200,
    hue: [200, 210],
    saturation: 22,
    lightness: 97,
    alpha: 0.9,
    size: [1.6, 3.8],
    speed: [0.4, 1.1],
  },
  leaves: {
    count: 70,
    gravity: 0.03,
    fromTop: true,
    duration: 5200,
    hue: [16, 44],
    saturation: 62,
    lightness: 48,
    alpha: 0.85,
    size: [3, 7],
    speed: [0.5, 1.4],
  },
  petals: {
    count: 70,
    gravity: 0.026,
    fromTop: true,
    duration: 5200,
    hue: [326, 350],
    saturation: 68,
    lightness: 76,
    alpha: 0.85,
    size: [2.6, 5.4],
    speed: [0.5, 1.3],
  },
};

type Tune = Partial<Pick<Plan, "hue" | "saturation" | "lightness" | "alpha">>;

/** Pale pages swallow the soft versions, so these are deeper and denser. */
const LIGHT_TUNING: Record<BurstKind, Tune> = {
  snow: { hue: [205, 215], saturation: 42, lightness: 78, alpha: 0.85 },
  petals: { hue: [326, 348], saturation: 82, lightness: 64, alpha: 0.9 },
  leaves: { hue: [16, 40], saturation: 74, lightness: 42, alpha: 0.9 },
  sparkles: { hue: [38, 56], saturation: 92, lightness: 50, alpha: 0.95 },
  confetti: {},
};

/** Reads the page colour, so every theme gets the right palette. */
function onLightSurface(): boolean {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (!match) return false;
  const hex = match[1].length === 3 ? match[1].replace(/./g, (c) => c + c) : match[1];
  const channel = (i: number) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance > 0.45;
}

function shapeFor(kind: BurstKind): "dot" | "square" | "leaf" {
  if (kind === "snow") return "dot";
  if (kind === "leaves") return "leaf";
  if (kind === "petals") return "leaf";
  return "square";
}

export function Burst({ kind, onDone }: { kind: BurstKind; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (prefersReducedMotion()) {
      done.current();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      done.current();
      return;
    }

    const light = onLightSurface();
    const plan: Plan = { ...PLANS[kind], ...(light ? LIGHT_TUNING[kind] : {}) };
    if (kind === "sparkles" && !light) {
      // Gold reads as summer on the dark theme too.
      plan.hue = [40, 56];
      plan.saturation = 88;
      plan.lightness = 66;
    }
    const shape = shapeFor(kind);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const random = (range: [number, number]) => range[0] + Math.random() * (range[1] - range[0]);

    const particles: Particle[] = Array.from({ length: plan.count }, () => {
      const hue = random(plan.hue);
      const size = random(plan.size);
      if (plan.fromTop) {
        // Start inside the window, so the drift is visible from the first frame.
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.8,
          vy: random(plan.speed),
          size,
          life: 1,
          spin: Math.random() * Math.PI * 2,
          drift: 0.006 + Math.random() * 0.012,
          hue,
        };
      }
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const speed = random(plan.speed);
      return {
        x: w / 2 + (Math.random() - 0.5) * 40,
        y: h * 0.22 + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
        life: 1,
        spin: Math.random() * Math.PI,
        drift: 0,
        hue,
      };
    });

    let raf = 0;
    const start = performance.now();
    let t = 0;

    const frame = (now: number) => {
      const elapsed = now - start;
      t += 1;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.vy += plan.gravity;
        if (p.drift) {
          p.x += Math.sin(t * p.drift + p.spin) * 0.9;
          p.vx *= 0.995;
          p.spin += 0.01;
        } else {
          p.vx *= 0.995;
          p.spin += 0.08;
        }
        p.x += p.vx;
        p.y += p.vy;

        if (!plan.fromTop) p.life = Math.max(0, 1 - elapsed / plan.duration);
        else if (p.y > h + 30) {
          // Fall back in from the top so the drift keeps filling the window.
          p.y = -20;
          p.x = Math.random() * w;
        }

        if (p.life <= 0) continue;

        ctx.save();
        ctx.globalAlpha = p.life * plan.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillStyle = `hsl(${p.hue} ${plan.saturation}% ${plan.lightness}%)`;

        if (shape === "dot") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === "leaf") {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        }
        ctx.restore();
      }

      if (elapsed < plan.duration) raf = requestAnimationFrame(frame);
      else {
        ctx.clearRect(0, 0, w, h);
        done.current();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kind]);

  return <canvas className="burst" data-kind={kind} ref={canvasRef} aria-hidden="true" />;
}
