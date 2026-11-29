import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "../lib/motion";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  spin: number;
  hue: number;
  soft: boolean;
};

export function Burst({
  kind,
  onDone,
}: {
  kind: "confetti" | "sparkles";
  onDone: () => void;
}) {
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

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const soft = kind === "sparkles";
    const originX = w / 2;
    const originY = h * 0.22;
    const count = soft ? 46 : 90;

    const particles: Particle[] = Array.from({ length: count }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const speed = soft ? 1.4 + Math.random() * 3 : 3 + Math.random() * 7;
      return {
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: soft ? 2 + Math.random() * 3 : 3 + Math.random() * 5,
        life: 1,
        spin: Math.random() * Math.PI,
        hue: soft ? 330 + Math.random() * 40 : 42 + Math.random() * 12,
        soft,
      };
    });

    let raf = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.vy += p.soft ? 0.035 : 0.16;
        p.vx *= 0.995;
        p.x += p.vx;
        p.y += p.vy;
        p.spin += 0.08;
        p.life = Math.max(0, 1 - elapsed / 2200);

        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        if (p.soft) {
          ctx.fillStyle = `hsla(${p.hue}, 70%, 72%, 0.95)`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.life * 0.35;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `hsla(${p.hue}, 72%, 58%, 0.95)`;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        }
        ctx.restore();
      }

      if (elapsed < 2300) raf = requestAnimationFrame(frame);
      else {
        ctx.clearRect(0, 0, w, h);
        done.current();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kind]);

  return <canvas className="burst" ref={canvasRef} aria-hidden="true" />;
}
