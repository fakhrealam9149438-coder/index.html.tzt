import React, { useEffect, useRef } from 'react';
import { MinimapBlip } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  wantedStars: number;
  timeSec: number;
}

export const Minimap: React.FC<MinimapProps> = ({
  playerX,
  playerZ,
  playerYaw,
  blips,
  wantedStars,
  timeSec,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.52; // pixels per world meter

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Deep radar green base
    const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, '#0a3a22');
    grad.addColorStop(1, '#051f13');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle radar rings & crosshairs
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.2)';
    ctx.lineWidth = 1;
    [half * 0.35, half * 0.68].forEach((r) => {
      ctx.beginPath();
      ctx.arc(half, half, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(0, half);
    ctx.lineTo(size, half);
    ctx.moveTo(half, 0);
    ctx.lineTo(half, size);
    ctx.stroke();

    // Rotating sweep arc
    const sweep = (timeSec * 1.9) % (Math.PI * 2);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, half, sweep - 0.55, sweep);
    ctx.closePath();
    ctx.fill();

    // Draw Ocean zone east of x = 152
    const oceanScreenX = half + (152 - playerX) * scale;
    if (oceanScreenX < size) {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.26)';
      ctx.fillRect(Math.max(0, oceanScreenX), 0, size - Math.max(0, oceanScreenX), size);
    }

    // Draw Main Roads
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 4;
    const roadX = half + (0 - playerX) * scale;
    ctx.beginPath();
    ctx.moveTo(roadX, 0);
    ctx.lineTo(roadX, size);
    ctx.stroke();
    const roadZ1 = half + (-24 - playerZ) * scale;
    ctx.beginPath();
    ctx.moveTo(0, roadZ1);
    ctx.lineTo(size, roadZ1);
    ctx.stroke();
    const roadZ2 = half + (70 - playerZ) * scale;
    ctx.beginPath();
    ctx.moveTo(0, roadZ2);
    ctx.lineTo(size, roadZ2);
    ctx.stroke();

    // Plot blips
    const blinkRed = Math.floor(timeSec * 6) % 2 === 0;
    blips.forEach((b) => {
      const dx = (b.x - playerX) * scale;
      const dz = (b.z - playerZ) * scale;
      const dist = Math.hypot(dx, dz);
      const maxR = half - 8;
      let bx = half + dx;
      let by = half + dz;
      // Clamp important landmarks (mansion, rocket) to edge
      if (dist > maxR) {
        if (b.type === 'mansion' || b.type === 'rocket' || b.type === 'police') {
          bx = half + (dx / dist) * maxR;
          by = half + (dz / dist) * maxR;
        } else {
          return;
        }
      }

      if (b.type === 'mansion') {
        // Home icon
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(bx, by - 5);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx + 3.5, by);
        ctx.lineTo(bx + 3.5, by + 4.5);
        ctx.lineTo(bx - 3.5, by + 4.5);
        ctx.lineTo(bx - 3.5, by);
        ctx.lineTo(bx - 5, by);
        ctx.closePath();
        ctx.fill();
      } else if (b.type === 'rocket') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(bx, by - 5.5);
        ctx.lineTo(bx + 3.5, by + 4);
        ctx.lineTo(bx - 3.5, by + 4);
        ctx.closePath();
        ctx.fill();
      } else if (b.type === 'police') {
        ctx.fillStyle = wantedStars > 0 ? (blinkRed ? '#ef4444' : '#3b82f6') : '#3b82f6';
        ctx.beginPath();
        ctx.arc(bx, by, wantedStars > 0 ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'indiagate') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      } else if (b.type === 'jet') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
      } else if (b.type === 'boat') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'cash') {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.beginPath();
        ctx.arc(bx, by, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Player arrow at center
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Outer crisp green ring
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(half, half, half - 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }, [playerX, playerZ, playerYaw, blips, wantedStars, timeSec]);

  return (
    <canvas
      ref={canvasRef}
      width={108}
      height={108}
      className="w-[84px] h-[84px] sm:w-[96px] sm:h-[96px] rounded-full shadow-lg shrink-0"
    />
  );
};
