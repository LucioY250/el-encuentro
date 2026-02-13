/* ═══════════════════════════════════════════════════════════
   CANVAS RENDERER — Procedural background & particle effects

   Renders on two canvas layers:
   - Scene canvas (z:0): sky, ground, trees, clouds, petals
   - FX canvas (z:100): confetti, sparkles (pointer-events:none)

   Uses requestAnimationFrame for smooth 60fps rendering.
   ═══════════════════════════════════════════════════════════ */

import { COLORS, TIMINGS } from './config';
import type { GameState } from './config';

/* ── Particle types ── */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  color: string;
  type: 'petal' | 'heart' | 'confetti' | 'sparkle' | 'firefly' | 'dustmote';
}

/* ── Firefly (park ambient glow) ── */
interface Firefly {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  size: number;
  brightness: number;
}

/* ── Tree branch structure (pre-computed) ── */
interface Branch {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
  maxDepth: number;
}

interface TreeDef {
  x: number;
  baseY: number;
  branches: Branch[];
  blossomPoints: { x: number; y: number; size: number }[];
  scale: number;
}

/* ── Cloud ── */
interface Cloud {
  x: number;
  y: number;
  width: number;
  speed: number;
  opacity: number;
}

/* ── Utility ── */
function randomRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

/* ════════════════════════════════════════ */

export class CanvasRenderer {
  private scene: HTMLCanvasElement;
  private fx: HTMLCanvasElement;
  private sCtx: CanvasRenderingContext2D;
  private fCtx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;

  /* Animation progress values (0→1) */
  dawnProgress = 0;
  treeGrowth = 0;
  cloudOpacity = 0;
  restaurantProgress = 0;

  private trees: TreeDef[] = [];
  private clouds: Cloud[] = [];
  private stars: { x: number; y: number; size: number; twinkle: number; speed: number }[] = [];
  private fireflies: Firefly[] = [];
  private dustMotes: { x: number; y: number; vx: number; vy: number; size: number; phase: number; speed: number }[] = [];
  private sceneParticles: Particle[] = [];
  private fxParticles: Particle[] = [];

  private animId = 0;
  private state: GameState = 'IDLE';
  private lastTime = 0;
  private frameCount = 0;
  private candleFlicker = 0;

  constructor(sceneCanvas: HTMLCanvasElement, fxCanvas: HTMLCanvasElement) {
    this.scene = sceneCanvas;
    this.fx = fxCanvas;
    this.sCtx = sceneCanvas.getContext('2d')!;
    this.fCtx = fxCanvas.getContext('2d')!;
    this.resize();
    this.generateTrees();
    this.generateClouds();
    this.generateStars();
    this.generateFireflies();
    this.generateDustMotes();
  }

  /* ── Resize handler ── */
  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;

    for (const canvas of [this.scene, this.fx]) {
      canvas.width = this.w * this.dpr;
      canvas.height = this.h * this.dpr;
      canvas.style.width = `${this.w}px`;
      canvas.style.height = `${this.h}px`;
    }

    this.sCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.fCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Regenerate trees for new dimensions
    this.generateTrees();
  }

  /* ── Pre-compute tree geometry ── */
  private generateTrees(): void {
    this.trees = [];
    const groundY = this.h * 0.78;
    const treeCount = this.w < 480 ? 3 : this.w < 768 ? 4 : 5;

    for (let i = 0; i < treeCount; i++) {
      const x = (this.w / (treeCount + 1)) * (i + 1) + randomRange(-30, 30);
      const scale = randomRange(1.0, 1.5);
      const maxDepth = this.w < 480 ? 7 : 9;
      const branches: Branch[] = [];
      const blossomPoints: { x: number; y: number; size: number }[] = [];

      this.computeBranches(
        x, groundY,
        -Math.PI / 2 + randomRange(-0.1, 0.1),
        randomRange(60, 90) * scale,
        0, maxDepth,
        branches, blossomPoints
      );

      this.trees.push({ x, baseY: groundY, branches, blossomPoints, scale });
    }
  }

  private computeBranches(
    x: number, y: number, angle: number, length: number,
    depth: number, maxDepth: number,
    branches: Branch[], blossoms: { x: number; y: number; size: number }[]
  ): void {
    if (depth >= maxDepth) return;

    const endX = x + Math.cos(angle) * length;
    const endY = y + Math.sin(angle) * length;

    branches.push({ x1: x, y1: y, x2: endX, y2: endY, depth, maxDepth });

    if (depth >= maxDepth - 3) {
      blossoms.push({
        x: endX + randomRange(-8, 8),
        y: endY + randomRange(-8, 8),
        size: randomRange(6, 14),
      });
      // Extra heart for fullness on outer branches
      if (depth >= maxDepth - 2 && Math.random() > 0.4) {
        blossoms.push({
          x: endX + randomRange(-12, 12),
          y: endY + randomRange(-12, 12),
          size: randomRange(5, 11),
        });
      }
    }

    const newLength = length * randomRange(0.6, 0.75);
    const spread = randomRange(0.3, 0.5);

    this.computeBranches(endX, endY, angle - spread, newLength, depth + 1, maxDepth, branches, blossoms);
    this.computeBranches(endX, endY, angle + spread, newLength, depth + 1, maxDepth, branches, blossoms);

    // Occasional third branch for fullness
    if (Math.random() > 0.7 && depth < maxDepth - 2) {
      this.computeBranches(
        endX, endY,
        angle + randomRange(-0.2, 0.2),
        newLength * 0.8,
        depth + 1, maxDepth,
        branches, blossoms
      );
    }
  }

  /* ── Generate floating clouds ── */
  private generateClouds(): void {
    this.clouds = [];
    const count = this.w < 480 ? 3 : 5;
    for (let i = 0; i < count; i++) {
      this.clouds.push({
        x: randomRange(-200, this.w + 200),
        y: randomRange(this.h * 0.05, this.h * 0.3),
        width: randomRange(80, 160),
        speed: randomRange(0.15, 0.4),
        opacity: randomRange(0.3, 0.6),
      });
    }
  }

  /* ── Create particles ── */
  spawnPetal(): void {
    this.sceneParticles.push({
      x: randomRange(0, this.w),
      y: randomRange(-20, -5),
      vx: randomRange(-0.5, 0.5),
      vy: randomRange(0.3, 1.2),
      life: 1,
      decay: randomRange(0.002, 0.005),
      size: randomRange(3, 7),
      rotation: randomRange(0, Math.PI * 2),
      rotSpeed: randomRange(-0.03, 0.03),
      color: pickRandom(COLORS.petal),
      type: 'petal',
    });
  }

  spawnHeart(cx: number, cy: number): void {
    this.sceneParticles.push({
      x: cx + randomRange(-30, 30),
      y: cy,
      vx: randomRange(-0.5, 0.5),
      vy: randomRange(-2, -0.5),
      life: 1,
      decay: randomRange(0.008, 0.015),
      size: randomRange(8, 16),
      rotation: 0,
      rotSpeed: randomRange(-0.02, 0.02),
      color: pickRandom(COLORS.heart),
      type: 'heart',
    });
  }

  spawnConfetti(): void {
    for (let i = 0; i < TIMINGS.confettiRate; i++) {
      this.fxParticles.push({
        x: randomRange(0, this.w),
        y: randomRange(-30, -5),
        vx: randomRange(-2, 2),
        vy: randomRange(1, 4),
        life: 1,
        decay: randomRange(0.001, 0.003),
        size: randomRange(4, 10),
        rotation: randomRange(0, Math.PI * 2),
        rotSpeed: randomRange(-0.1, 0.1),
        color: pickRandom(COLORS.confetti),
        type: 'confetti',
      });
    }
  }

  spawnSparkle(x: number, y: number): void {
    this.fxParticles.push({
      x: x + randomRange(-15, 15),
      y: y + randomRange(-15, 15),
      vx: randomRange(-1, 1),
      vy: randomRange(-1, 1),
      life: 1,
      decay: randomRange(0.02, 0.05),
      size: randomRange(3, 8),
      rotation: randomRange(0, Math.PI * 2),
      rotSpeed: 0.1,
      color: pickRandom(COLORS.sparkle),
      type: 'sparkle',
    });
  }

  /* ── Drawing primitives ── */
  private drawSky(ctx: CanvasRenderingContext2D): void {
    const grad = ctx.createLinearGradient(0, 0, 0, this.h * 0.85);
    const topColor = this.lerpColor(COLORS.bgDark, COLORS.skyTop, this.dawnProgress);
    const midColor = this.lerpColor(COLORS.bgDawn, COLORS.skyMid, this.dawnProgress);
    const botColor = this.lerpColor('#1a0a10', COLORS.skyBottom, this.dawnProgress);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    // Sun (half-set at horizon)
    if (this.dawnProgress > 0.2) {
      const sunAlpha = Math.min(1, (this.dawnProgress - 0.2) / 0.5);
      const sunX = this.w * 0.5;
      const sunY = this.h * 0.72;
      const sunR = Math.min(this.w, this.h) * 0.09;

      // Outer glow
      ctx.save();
      ctx.globalAlpha = sunAlpha * 0.3;
      const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 4);
      glow.addColorStop(0, COLORS.sunGlow);
      glow.addColorStop(1, 'rgba(255,140,66,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();

      // Sun disc
      ctx.save();
      ctx.globalAlpha = sunAlpha * 0.9;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
      sunGrad.addColorStop(0, '#FFFFFF');
      sunGrad.addColorStop(0.3, COLORS.sunColor);
      sunGrad.addColorStop(1, COLORS.sunGlow);
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawGround(ctx: CanvasRenderingContext2D): void {
    const groundY = this.h * 0.78;
    const grad = ctx.createLinearGradient(0, groundY, 0, this.h);
    const light = this.lerpColor('#1a1a1a', COLORS.groundLight, this.dawnProgress);
    const dark = this.lerpColor('#0a0a0a', COLORS.groundDark, this.dawnProgress);
    grad.addColorStop(0, light);
    grad.addColorStop(1, dark);

    ctx.beginPath();
    ctx.moveTo(0, groundY);

    // Gentle rolling hills
    const segments = 6;
    for (let i = 0; i <= segments; i++) {
      const sx = (this.w / segments) * i;
      const sy = groundY + Math.sin(i * 1.2) * 8 - 5;
      if (i === 0) {
        ctx.lineTo(sx, sy);
      } else {
        const cpx = sx - this.w / segments / 2;
        const cpy = sy + Math.sin(i * 0.8 + 0.5) * 12;
        ctx.quadraticCurveTo(cpx, cpy, sx, sy);
      }
    }

    ctx.lineTo(this.w, this.h);
    ctx.lineTo(0, this.h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Atmospheric haze at horizon for depth
    if (this.dawnProgress > 0.3) {
      ctx.save();
      ctx.globalAlpha = 0.12 * Math.min(1, (this.dawnProgress - 0.3) / 0.3);
      const haze = ctx.createLinearGradient(0, groundY - 15, 0, groundY + 30);
      haze.addColorStop(0, COLORS.sunGlow);
      haze.addColorStop(1, 'rgba(255, 140, 66, 0)');
      ctx.fillRect(0, groundY - 15, this.w, 45);
      ctx.restore();
    }
  }

  private drawTrees(ctx: CanvasRenderingContext2D): void {
    if (this.treeGrowth <= 0) return;

    for (const tree of this.trees) {
      const visibleBranches = Math.floor(tree.branches.length * this.treeGrowth);

      // Draw branches
      for (let i = 0; i < visibleBranches; i++) {
        const b = tree.branches[i];
        const thickness = Math.max(1, (b.maxDepth - b.depth) * 1.5);
        const trunkColor = this.lerpColor('#2a2a2a', b.depth < 3 ? COLORS.treeTrunk : COLORS.treeBranch, this.dawnProgress);

        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.lineWidth = thickness;
        ctx.strokeStyle = trunkColor;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Draw heart-shaped leaves (only when growth > 0.5)
      if (this.treeGrowth > 0.5) {
        const blossomAlpha = (this.treeGrowth - 0.5) * 2; // 0→1 over second half
        const visibleBlossoms = Math.floor(tree.blossomPoints.length * blossomAlpha);

        // Soft bokeh glow behind blossom clusters
        for (let i = 0; i < visibleBlossoms; i += 3) {
          const bl = tree.blossomPoints[i];
          ctx.save();
          ctx.globalAlpha = blossomAlpha * 0.06;
          const glowR = bl.size * 3;
          const bglow = ctx.createRadialGradient(bl.x, bl.y, 0, bl.x, bl.y, glowR);
          bglow.addColorStop(0, 'rgba(255, 181, 194, 0.6)');
          bglow.addColorStop(1, 'rgba(255, 181, 194, 0)');
          ctx.fillStyle = bglow;
          ctx.fillRect(bl.x - glowR, bl.y - glowR, glowR * 2, glowR * 2);
          ctx.restore();
        }

        for (let i = 0; i < visibleBlossoms; i++) {
          const bl = tree.blossomPoints[i];
          const color = pickRandom(COLORS.blossom);
          const heartSize = bl.size * this.treeGrowth;
          ctx.save();
          ctx.translate(bl.x, bl.y);
          // Slight random rotation for organic feel
          ctx.rotate(((i * 137.5) % 360) * Math.PI / 180);
          ctx.globalAlpha = blossomAlpha * 0.85;
          this.drawHeart(ctx, heartSize, color);
          ctx.restore();
        }
      }
    }
  }

  private drawClouds(ctx: CanvasRenderingContext2D): void {
    if (this.cloudOpacity <= 0) return;

    for (const cloud of this.clouds) {
      ctx.save();
      ctx.globalAlpha = cloud.opacity * this.cloudOpacity;

      const w = cloud.width;
      const h = w * 0.4;

      // Gradient fill for softer cloud appearance
      const grad = ctx.createRadialGradient(
        cloud.x, cloud.y - h * 0.1, 0,
        cloud.x, cloud.y, w * 0.5
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      grad.addColorStop(0.5, 'rgba(255, 240, 230, 0.5)');
      grad.addColorStop(1, 'rgba(255, 220, 200, 0)');
      ctx.fillStyle = grad;

      // Overlapping soft ellipses
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cloud.x - w * 0.25, cloud.y + h * 0.1, w * 0.35, h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cloud.x + w * 0.25, cloud.y + h * 0.05, w * 0.3, h * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Move cloud
      cloud.x -= cloud.speed;
      if (cloud.x < -cloud.width) {
        cloud.x = this.w + cloud.width;
        cloud.y = randomRange(this.h * 0.05, this.h * 0.3);
      }
    }
  }

  /* ── Pre-compute stars ── */
  private generateStars(): void {
    this.stars = [];
    for (let i = 0; i < 120; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.6,
        size: randomRange(0.5, 2.5),
        twinkle: Math.random() * Math.PI * 2,
        speed: randomRange(0.5, 2),
      });
    }
  }

  /* ── Ambient fireflies for park ── */
  private generateFireflies(): void {
    this.fireflies = [];
    const count = this.w < 480 ? 8 : 15;
    for (let i = 0; i < count; i++) {
      const bx = randomRange(0, this.w);
      const by = randomRange(this.h * 0.3, this.h * 0.75);
      this.fireflies.push({
        x: bx, y: by,
        baseX: bx, baseY: by,
        phase: Math.random() * Math.PI * 2,
        speed: randomRange(0.3, 0.8),
        size: randomRange(2, 4),
        brightness: randomRange(0.3, 0.8),
      });
    }
  }

  /* ── Warm dust motes for restaurant ── */
  private generateDustMotes(): void {
    this.dustMotes = [];
    const count = this.w < 480 ? 12 : 25;
    for (let i = 0; i < count; i++) {
      this.dustMotes.push({
        x: randomRange(0, this.w),
        y: randomRange(0, this.h),
        vx: randomRange(-0.1, 0.1),
        vy: randomRange(-0.15, -0.03),
        size: randomRange(1, 3),
        phase: Math.random() * Math.PI * 2,
        speed: randomRange(0.3, 0.7),
      });
    }
  }

  /* ── Draw fireflies (park ambient) ── */
  private drawFireflies(ctx: CanvasRenderingContext2D): void {
    if (this.dawnProgress < 0.3) return;
    const alpha = Math.min(1, (this.dawnProgress - 0.3) / 0.4);

    for (const f of this.fireflies) {
      const t = this.frameCount * 0.01 * f.speed + f.phase;
      f.x = f.baseX + Math.sin(t) * 30;
      f.y = f.baseY + Math.cos(t * 0.7) * 20;
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5));

      ctx.save();
      ctx.globalAlpha = alpha * f.brightness * pulse;

      // Soft outer glow
      const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size * 6);
      glow.addColorStop(0, 'rgba(255, 215, 0, 0.3)');
      glow.addColorStop(1, 'rgba(255, 215, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(f.x - f.size * 6, f.y - f.size * 6, f.size * 12, f.size * 12);

      // Bright center
      ctx.fillStyle = '#FFE680';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /* ── Draw dust motes (restaurant ambient) ── */
  private drawDustMotes(ctx: CanvasRenderingContext2D): void {
    for (const m of this.dustMotes) {
      const t = this.frameCount * 0.008 * m.speed + m.phase;
      const dx = Math.sin(t) * 0.3;
      m.x += m.vx + dx;
      m.y += m.vy;

      // Wrap around
      if (m.y < -5) { m.y = this.h + 5; m.x = randomRange(0, this.w); }
      if (m.x < -5) m.x = this.w + 5;
      if (m.x > this.w + 5) m.x = -5;

      const pulse = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.8));
      ctx.save();
      ctx.globalAlpha = 0.15 * pulse * this.restaurantProgress;
      ctx.fillStyle = '#FFD98E';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* ── Sun light rays ── */
  private drawLightRays(ctx: CanvasRenderingContext2D): void {
    if (this.dawnProgress < 0.4) return;
    const alpha = Math.min(0.08, (this.dawnProgress - 0.4) / 3);
    const sunX = this.w * 0.5;
    const sunY = this.h * 0.72;
    const rayCount = 8;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < rayCount; i++) {
      const angle = (Math.PI / rayCount) * i - Math.PI / 2 + Math.sin(this.frameCount * 0.003 + i) * 0.05;
      const length = this.h * 0.6;
      const spread = 0.06 + Math.sin(this.frameCount * 0.005 + i * 0.7) * 0.02;

      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(
        sunX + Math.cos(angle - spread) * length,
        sunY + Math.sin(angle - spread) * length
      );
      ctx.lineTo(
        sunX + Math.cos(angle + spread) * length,
        sunY + Math.sin(angle + spread) * length
      );
      ctx.closePath();

      const rayGrad = ctx.createLinearGradient(sunX, sunY,
        sunX + Math.cos(angle) * length, sunY + Math.sin(angle) * length);
      rayGrad.addColorStop(0, 'rgba(255, 200, 100, 0.5)');
      rayGrad.addColorStop(1, 'rgba(255, 200, 100, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fill();
    }

    ctx.restore();
  }

  /* ═══════════════════════════════════════
     RESTAURANT SCENE (NIGHT)
     ═══════════════════════════════════════ */

  drawRestaurantScene(ctx: CanvasRenderingContext2D): void {
    const p = this.restaurantProgress;
    if (p <= 0) return;

    ctx.save();
    ctx.globalAlpha = p;

    this.drawNightSky(ctx);
    this.drawOcean(ctx);
    this.drawLarcomar(ctx);
    this.drawRestaurantInterior(ctx);
    this.drawWindowFrames(ctx);
    this.drawCandleGlow(ctx);
    this.drawDustMotes(ctx);
    this.drawRestaurantLighting(ctx);

    ctx.restore();
  }

  private drawNightSky(ctx: CanvasRenderingContext2D): void {
    const winTop = 0;
    const winBot = this.h * 0.55;

    // Sky gradient
    const grad = ctx.createLinearGradient(0, winTop, 0, winBot);
    grad.addColorStop(0, '#0A0A2E');
    grad.addColorStop(0.4, '#0F1040');
    grad.addColorStop(1, '#1A1A3E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, winTop, this.w, winBot - winTop);

    // Stars
    this.frameCount++;
    for (const star of this.stars) {
      const sx = star.x * this.w;
      const sy = star.y * winBot;
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(this.frameCount * 0.02 * star.speed + star.twinkle));
      ctx.globalAlpha = twinkle * this.restaurantProgress;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
      ctx.fill();

      // Cross-hair glint on brighter stars
      if (star.size > 1.8 && twinkle > 0.7) {
        ctx.globalAlpha = (twinkle - 0.7) * 2 * this.restaurantProgress;
        ctx.strokeStyle = 'rgba(200, 220, 255, 0.5)';
        ctx.lineWidth = 0.5;
        const glintLen = star.size * 3;
        ctx.beginPath();
        ctx.moveTo(sx - glintLen, sy);
        ctx.lineTo(sx + glintLen, sy);
        ctx.moveTo(sx, sy - glintLen);
        ctx.lineTo(sx, sy + glintLen);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = this.restaurantProgress;

    // Moon
    const moonX = this.w * 0.8;
    const moonY = this.h * 0.12;
    const moonR = Math.min(this.w, this.h) * 0.04;

    // Moon glow
    ctx.save();
    ctx.globalAlpha = 0.15 * this.restaurantProgress;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR, moonX, moonY, moonR * 6);
    moonGlow.addColorStop(0, '#C8D8FF');
    moonGlow.addColorStop(1, 'rgba(200,216,255,0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, this.w, this.h * 0.55);
    ctx.restore();

    // Moon disc
    ctx.fillStyle = '#E8EEFF';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawOcean(ctx: CanvasRenderingContext2D): void {
    const oceanY = this.h * 0.38;
    const oceanBot = this.h * 0.55;

    const grad = ctx.createLinearGradient(0, oceanY, 0, oceanBot);
    grad.addColorStop(0, '#0A1628');
    grad.addColorStop(1, '#0D1F3C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, oceanY, this.w, oceanBot - oceanY);

    // Moonlight reflection on water
    const moonX = this.w * 0.8;
    ctx.save();
    ctx.globalAlpha = 0.15 * this.restaurantProgress;
    for (let i = 0; i < 8; i++) {
      const ry = oceanY + (oceanBot - oceanY) * (i / 8);
      const rw = 20 + i * 8;
      ctx.fillStyle = '#C8D8FF';
      ctx.fillRect(moonX - rw / 2 + Math.sin(this.frameCount * 0.01 + i) * 3, ry, rw, 1.5);
    }
    ctx.restore();

    // Subtle wave lines
    ctx.save();
    ctx.globalAlpha = 0.1 * this.restaurantProgress;
    ctx.strokeStyle = '#2A4060';
    ctx.lineWidth = 0.8;
    for (let y = oceanY + 5; y < oceanBot; y += 8) {
      ctx.beginPath();
      for (let x = 0; x < this.w; x += 4) {
        const wy = y + Math.sin((x + this.frameCount * 0.3) * 0.03) * 2;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawLarcomar(ctx: CanvasRenderingContext2D): void {
    const cliffTop = this.h * 0.28;
    const cliffBot = this.h * 0.55;
    const cliffMid = (cliffTop + cliffBot) / 2;

    // Cliff face (dark rocky brown)
    const cliffGrad = ctx.createLinearGradient(0, cliffTop, 0, cliffBot);
    cliffGrad.addColorStop(0, '#2A1F15');
    cliffGrad.addColorStop(1, '#1A130D');
    ctx.fillStyle = cliffGrad;

    // Terraced cliff shape
    ctx.beginPath();
    ctx.moveTo(0, cliffBot);
    ctx.lineTo(0, cliffTop + 20);
    ctx.quadraticCurveTo(this.w * 0.1, cliffTop + 5, this.w * 0.2, cliffTop + 10);
    ctx.lineTo(this.w * 0.2, cliffMid - 15);
    ctx.lineTo(this.w * 0.35, cliffMid - 15);
    ctx.lineTo(this.w * 0.35, cliffTop);
    ctx.lineTo(this.w * 0.65, cliffTop);
    ctx.lineTo(this.w * 0.65, cliffMid - 15);
    ctx.lineTo(this.w * 0.8, cliffMid - 15);
    ctx.lineTo(this.w * 0.8, cliffTop + 10);
    ctx.quadraticCurveTo(this.w * 0.9, cliffTop + 5, this.w, cliffTop + 20);
    ctx.lineTo(this.w, cliffBot);
    ctx.closePath();
    ctx.fill();

    // Larcomar buildings on cliff top
    const buildingColor = '#1F1A25';
    const windowLit = '#FFD98E';
    const windowDim = '#4A3A20';

    // Building cluster (Miraflores skyline above Larcomar)
    const buildings = [
      { x: this.w * 0.05, w: this.w * 0.06, h: 50 },
      { x: this.w * 0.12, w: this.w * 0.04, h: 70 },
      { x: this.w * 0.17, w: this.w * 0.05, h: 45 },
      { x: this.w * 0.25, w: this.w * 0.07, h: 80 },
      { x: this.w * 0.33, w: this.w * 0.04, h: 55 },
      { x: this.w * 0.55, w: this.w * 0.06, h: 65 },
      { x: this.w * 0.62, w: this.w * 0.05, h: 90 },
      { x: this.w * 0.68, w: this.w * 0.07, h: 50 },
      { x: this.w * 0.78, w: this.w * 0.04, h: 60 },
      { x: this.w * 0.85, w: this.w * 0.06, h: 75 },
      { x: this.w * 0.92, w: this.w * 0.05, h: 40 },
    ];

    for (const b of buildings) {
      const by = cliffTop - b.h + 20;
      ctx.fillStyle = buildingColor;
      ctx.fillRect(b.x, by, b.w, b.h);

      // Lit windows
      const winSize = 3;
      const winGap = 8;
      for (let wy = by + 6; wy < by + b.h - 6; wy += winGap) {
        for (let wx = b.x + 4; wx < b.x + b.w - 4; wx += winGap) {
          ctx.fillStyle = Math.random() > 0.35 ? windowLit : windowDim;
          ctx.globalAlpha = (Math.random() > 0.35 ? randomRange(0.5, 0.9) : 0.15) * this.restaurantProgress;
          ctx.fillRect(wx, wy, winSize, winSize);
        }
      }
      ctx.globalAlpha = this.restaurantProgress;
    }

    // Larcomar terrace levels (lit walkways in the cliff)
    const terraces = [
      { y: cliffMid - 10, left: this.w * 0.22, right: this.w * 0.78 },
      { y: cliffMid + 8, left: this.w * 0.15, right: this.w * 0.85 },
      { y: cliffMid + 25, left: this.w * 0.1, right: this.w * 0.9 },
    ];

    for (const t of terraces) {
      // Terrace platform
      ctx.fillStyle = '#2E2218';
      ctx.fillRect(t.left, t.y, t.right - t.left, 5);

      // Warm railing lights
      ctx.fillStyle = '#FFD98E';
      for (let lx = t.left + 10; lx < t.right; lx += 18) {
        ctx.globalAlpha = randomRange(0.3, 0.7) * this.restaurantProgress;
        ctx.beginPath();
        ctx.arc(lx, t.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = this.restaurantProgress;

      // Small shop/restaurant lights along terrace
      for (let sx = t.left + 20; sx < t.right - 20; sx += randomRange(25, 45)) {
        const sw = randomRange(12, 22);
        ctx.fillStyle = '#3A2A18';
        ctx.fillRect(sx, t.y - 12, sw, 12);
        // Shop window glow
        ctx.fillStyle = Math.random() > 0.5 ? '#FFD98E' : '#FFB86E';
        ctx.globalAlpha = randomRange(0.2, 0.5) * this.restaurantProgress;
        ctx.fillRect(sx + 2, t.y - 10, sw - 4, 8);
        ctx.globalAlpha = this.restaurantProgress;
      }
    }
  }

  private drawRestaurantInterior(ctx: CanvasRenderingContext2D): void {
    const wallTop = this.h * 0.0;
    const floorY = this.h * 0.65;

    // Ceiling/wall (dark elegant)
    const wallGrad = ctx.createLinearGradient(0, wallTop, 0, floorY);
    wallGrad.addColorStop(0, '#1A120A');
    wallGrad.addColorStop(1, '#2A1E14');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, this.h * 0.55, this.w, floorY - this.h * 0.55);

    // Floor (polished dark wood)
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, this.h);
    floorGrad.addColorStop(0, '#1E150E');
    floorGrad.addColorStop(0.5, '#281C12');
    floorGrad.addColorStop(1, '#1A120A');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, this.w, this.h - floorY);

    // Floor reflection (subtle)
    ctx.save();
    ctx.globalAlpha = 0.04 * this.restaurantProgress;
    const reflGrad = ctx.createLinearGradient(0, floorY, 0, this.h);
    reflGrad.addColorStop(0, '#FFD98E');
    reflGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = reflGrad;
    ctx.fillRect(0, floorY, this.w, this.h - floorY);
    ctx.restore();

    // Wall wainscoting line
    ctx.strokeStyle = '#3A2A18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(this.w, floorY);
    ctx.stroke();

    // Decorative molding at top of wall
    ctx.strokeStyle = '#3A2A18';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, this.h * 0.55);
    ctx.lineTo(this.w, this.h * 0.55);
    ctx.stroke();
  }

  private drawWindowFrames(ctx: CanvasRenderingContext2D): void {
    const frameColor = '#3A2A18';
    const winTop = this.h * 0.03;
    const winBot = this.h * 0.55;
    const frameWidth = 6;

    // Three large arched windows
    const windowCount = 3;
    const totalPadding = this.w * 0.12;
    const gapBetween = this.w * 0.04;
    const availableWidth = this.w - totalPadding - gapBetween * (windowCount - 1);
    const winW = availableWidth / windowCount;

    ctx.strokeStyle = frameColor;
    ctx.lineWidth = frameWidth;
    ctx.fillStyle = frameColor;

    for (let i = 0; i < windowCount; i++) {
      const wx = totalPadding / 2 + i * (winW + gapBetween);
      const archR = winW / 2;

      // Window frame path (rectangle + arch top)
      ctx.beginPath();
      ctx.moveTo(wx, winBot);
      ctx.lineTo(wx, winTop + archR);
      ctx.arc(wx + archR, winTop + archR, archR, Math.PI, 0, false);
      ctx.lineTo(wx + winW, winBot);
      ctx.stroke();

      // Vertical mullion (center divider)
      ctx.beginPath();
      ctx.moveTo(wx + winW / 2, winBot);
      ctx.lineTo(wx + winW / 2, winTop + 10);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.lineWidth = frameWidth;

      // Horizontal mullion
      const mullionY = winBot * 0.55;
      ctx.beginPath();
      ctx.moveTo(wx + 3, mullionY);
      ctx.lineTo(wx + winW - 3, mullionY);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.lineWidth = frameWidth;

      // Pillar between windows
      if (i < windowCount - 1) {
        const pillarX = wx + winW + gapBetween / 2 - 8;
        ctx.fillRect(pillarX, winTop, 16, winBot - winTop);
      }
    }

    // Left and right wall pillars
    ctx.fillRect(0, 0, totalPadding / 2 - 2, winBot);
    ctx.fillRect(this.w - totalPadding / 2 + 2, 0, totalPadding / 2, winBot);
  }

  private drawRestaurantLighting(ctx: CanvasRenderingContext2D): void {
    // Warm ambient glow from above (chandeliers suggested)
    ctx.save();

    // Central warm glow
    ctx.globalAlpha = 0.12 * this.restaurantProgress;
    const centerGlow = ctx.createRadialGradient(
      this.w * 0.5, this.h * 0.5, 0,
      this.w * 0.5, this.h * 0.5, this.h * 0.5
    );
    centerGlow.addColorStop(0, '#FFD98E');
    centerGlow.addColorStop(1, 'rgba(255,217,142,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, this.h * 0.3, this.w, this.h * 0.7);

    // Vignette edges (darker corners for intimacy)
    ctx.globalAlpha = 0.3 * this.restaurantProgress;
    const vignette = ctx.createRadialGradient(
      this.w * 0.5, this.h * 0.5, this.h * 0.25,
      this.w * 0.5, this.h * 0.5, this.h * 0.8
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.restore();
  }

  /* ── Candle glow (pulsing warm light at table center) ── */
  private drawCandleGlow(ctx: CanvasRenderingContext2D): void {
    this.candleFlicker = 0.7 + 0.3 * Math.sin(this.frameCount * 0.06) * Math.sin(this.frameCount * 0.09 + 1.3);
    const cx = this.w * 0.5;
    const cy = this.h * 0.62;

    ctx.save();
    ctx.globalAlpha = 0.18 * this.candleFlicker * this.restaurantProgress;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, this.h * 0.25);
    glow.addColorStop(0, '#FFD98E');
    glow.addColorStop(0.4, 'rgba(255, 185, 100, 0.3)');
    glow.addColorStop(1, 'rgba(255, 185, 100, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, this.h * 0.4, this.w, this.h * 0.6);
    ctx.restore();

    // Small bright point
    ctx.save();
    ctx.globalAlpha = 0.6 * this.candleFlicker * this.restaurantProgress;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy - this.h * 0.06, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = Math.max(0, p.life);

    if (p.type === 'heart') {
      this.drawHeart(ctx, p.size, p.color);
    } else if (p.type === 'sparkle') {
      this.drawStar(ctx, p.size, p.color);
    } else {
      // Petal or confetti = rounded rect
      ctx.fillStyle = p.color;
      const hw = p.size / 2;
      const hh = p.size / 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHeart(ctx: CanvasRenderingContext2D, size: number, color: string): void {
    const s = size / 16;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, s * 4);
    ctx.bezierCurveTo(0, s * 2, -s * 8, -s * 2, -s * 8, s * 2);
    ctx.bezierCurveTo(-s * 8, s * 8, 0, s * 12, 0, s * 16);
    ctx.bezierCurveTo(0, s * 12, s * 8, s * 8, s * 8, s * 2);
    ctx.bezierCurveTo(s * 8, -s * 2, 0, s * 2, 0, s * 4);
    ctx.fill();
  }

  private drawStar(ctx: CanvasRenderingContext2D, size: number, color: string): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 2) * i;
      ctx.lineTo(Math.cos(angle) * size, Math.sin(angle) * size);
      ctx.lineTo(Math.cos(angle + Math.PI / 4) * size * 0.3, Math.sin(angle + Math.PI / 4) * size * 0.3);
    }
    ctx.closePath();
    ctx.fill();
  }

  /* ── Update particles ── */
  private updateParticles(particles: Particle[]): void {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotSpeed;
      p.life -= p.decay;

      if (p.type === 'petal') {
        p.vy += 0.01;
        p.vx += Math.sin(p.y * 0.008) * 0.08;
      } else if (p.type === 'confetti') {
        p.vy += 0.03;
        p.vx += Math.sin(p.y * 0.015) * 0.04;
      } else if (p.type === 'heart') {
        p.vy -= 0.01;
      }

      // Remove dead or off-screen particles
      if (p.life <= 0 || p.y > this.h + 20 || p.x < -50 || p.x > this.w + 50) {
        particles.splice(i, 1);
      }
    }
  }

  /* ── Color interpolation ── */
  private lerpColor(from: string, to: string, t: number): string {
    const f = this.hexToRgb(from);
    const toRgb = this.hexToRgb(to);
    const r = Math.round(lerp(f.r, toRgb.r, t));
    const g = Math.round(lerp(f.g, toRgb.g, t));
    const b = Math.round(lerp(f.b, toRgb.b, t));
    return `rgb(${r},${g},${b})`;
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const h = hex.replace('#', '');
    return {
      r: parseInt(h.substring(0, 2), 16),
      g: parseInt(h.substring(2, 4), 16),
      b: parseInt(h.substring(4, 6), 16),
    };
  }

  /* ── Main render loop ── */
  setState(state: GameState): void {
    this.state = state;
  }

  start(): void {
    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  stop(): void {
    if (this.animId) cancelAnimationFrame(this.animId);
  }

  private tick = (now: number): void => {
    const _dt = (now - this.lastTime) / 1000; // seconds
    this.lastTime = now;

    // Scene canvas
    this.sCtx.clearRect(0, 0, this.w, this.h);

    if (this.state === 'RESTAURANT') {
      // Restaurant scene
      this.drawRestaurantScene(this.sCtx);

      // Scene particles (hearts floating over restaurant)
      this.updateParticles(this.sceneParticles);
      for (const p of this.sceneParticles) {
        this.drawParticle(this.sCtx, p);
      }
    } else {
      // Park scene
      this.drawSky(this.sCtx);
      this.drawLightRays(this.sCtx);
      this.drawGround(this.sCtx);
      this.drawTrees(this.sCtx);
      this.drawClouds(this.sCtx);
      this.drawFireflies(this.sCtx);

      // Scene particles (petals, hearts)
      this.updateParticles(this.sceneParticles);
      for (const p of this.sceneParticles) {
        this.drawParticle(this.sCtx, p);
      }

      // Spawn petals during story
      if (this.treeGrowth > 0.8 && Math.random() > 0.92) {
        this.spawnPetal();
      }
    }

    // FX canvas (confetti, sparkles)
    this.fCtx.clearRect(0, 0, this.w, this.h);
    this.updateParticles(this.fxParticles);
    for (const p of this.fxParticles) {
      this.drawParticle(this.fCtx, p);
    }

    // Continuous confetti in SUCCESS state
    if (this.state === 'SUCCESS') {
      this.spawnConfetti();
    }

    // Celebration continues in RESTAURANT state (lighter confetti + hearts)
    if (this.state === 'RESTAURANT') {
      if (Math.random() > 0.85) {
        this.spawnConfetti();
      }
      if (Math.random() > 0.97) {
        this.spawnHeart(this.w * 0.5 + randomRange(-80, 80), this.h * 0.6);
      }
    }

    this.animId = requestAnimationFrame(this.tick);
  };
}
