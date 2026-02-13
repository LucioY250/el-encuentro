/* ═══════════════════════════════════════════════════════════
   NARRATIVE ENGINE — Orchestrates the 4-act story

   Uses async/await instead of nested setTimeout (no callback hell).
   Each act is a clean async function that resolves when done.
   The engine coordinates canvas renderer, DOM characters, and text.
   ═══════════════════════════════════════════════════════════ */

import { TEXTS, TIMINGS } from './config';
import type { StateMachine } from './state-machine';
import type { CanvasRenderer } from './canvas-renderer';
import type { AudioManager } from './audio-manager';

/** Promise-based wait — replaces setTimeout chains */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Animate a value from→to over duration using requestAnimationFrame */
function animateValue(
  from: number,
  to: number,
  duration: number,
  onUpdate: (value: number) => void
): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    function step(now: number) {
      const elapsed = now - start;
      const t = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      onUpdate(from + (to - from) * eased);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

/** Smoothly move a DOM element via translateX using rAF interpolation */
function moveCharacter(
  el: HTMLElement,
  fromX: number,
  toX: number,
  duration: number
): Promise<void> {
  return animateValue(fromX, toX, duration, (x) => {
    el.style.transform = `translateX(${x}px)`;
  });
}

/* ── DOM helpers ── */
function showText(textEl: HTMLElement, text: string): void {
  textEl.textContent = text;
  textEl.classList.add('visible');
}

function hideText(textEl: HTMLElement): void {
  textEl.classList.remove('visible');
}

function showBubble(el: HTMLElement, x: number, bottomOffset: number): void {
  el.style.left = `${x}px`;
  el.style.bottom = `${bottomOffset}px`;
  el.classList.add('visible');
}

function hideBubble(el: HTMLElement): void {
  el.classList.remove('visible');
}

/* ═══════════════════════════════════════
   MAIN NARRATIVE CLASS
   ═══════════════════════════════════════ */

export class NarrativeEngine {
  private sm: StateMachine;
  private renderer: CanvasRenderer;
  private audio: AudioManager;

  /* DOM references */
  private boyStanding: HTMLElement;
  private boyKneeling: HTMLElement;
  private girlStanding: HTMLElement;
  private narrativeText: HTMLElement;
  private thoughtBubble: HTMLElement;
  private exclBoy: HTMLElement;
  private exclGirl: HTMLElement;
  private butterfly: HTMLElement;
  private flyingCookie: HTMLElement;
  private cookie: HTMLElement;
  private proposalOverlay: HTMLElement;

  /* Position tracking (px from left edge) */
  private boyX = 0;
  private girlX = 0;

  constructor(sm: StateMachine, renderer: CanvasRenderer, audio: AudioManager) {
    this.sm = sm;
    this.renderer = renderer;
    this.audio = audio;

    this.boyStanding = document.getElementById('boy-standing')!;
    this.boyKneeling = document.getElementById('boy-kneeling')!;
    this.girlStanding = document.getElementById('girl-standing')!;
    this.narrativeText = document.getElementById('narrative-text')!;
    this.thoughtBubble = document.getElementById('thought-bubble')!;
    this.exclBoy = document.getElementById('excl-boy')!;
    this.exclGirl = document.getElementById('excl-girl')!;
    this.butterfly = document.getElementById('butterfly')!;
    this.flyingCookie = document.getElementById('flying-letter')!;
    this.cookie = document.getElementById('fortune-cookie')!;
    this.proposalOverlay = document.getElementById('proposal-overlay')!;
  }

  /** Run the full 4-act narrative sequentially */
  async play(): Promise<void> {
    await this.act1Dawn();
    await wait(TIMINGS.actPause);

    this.sm.transition('ACT2_SEARCH');
    await this.act2Search();
    await wait(TIMINGS.actPause);

    this.sm.transition('ACT3_FINDING');
    await this.act3Finding();
    await wait(TIMINGS.actPause);

    this.sm.transition('ACT4_PROPOSAL');
    await this.act4Proposal();
  }

  /** Animate the boy's eyes left → right → center to simulate looking around */
  private async lookAround(): Promise<void> {
    const svg = this.boyStanding.querySelector('svg')!;
    const eyeLeft = svg.querySelector('.eye-left') as SVGCircleElement;
    const eyeRight = svg.querySelector('.eye-right') as SVGCircleElement;
    const shineLeft = svg.querySelector('.eye-shine-left') as SVGCircleElement;
    const shineRight = svg.querySelector('.eye-shine-right') as SVGCircleElement;

    if (!eyeLeft || !eyeRight) return;

    // Base positions
    const baseLX = 46, baseRX = 74;
    const baseSLX = 48, baseSRX = 76;
    const offset = 4;

    // Look left
    await animateValue(0, -offset, 400, (v) => {
      eyeLeft.setAttribute('cx', String(baseLX + v));
      eyeRight.setAttribute('cx', String(baseRX + v));
      shineLeft?.setAttribute('cx', String(baseSLX + v));
      shineRight?.setAttribute('cx', String(baseSRX + v));
    });
    await wait(500);

    // Look right
    await animateValue(-offset, offset, 600, (v) => {
      eyeLeft.setAttribute('cx', String(baseLX + v));
      eyeRight.setAttribute('cx', String(baseRX + v));
      shineLeft?.setAttribute('cx', String(baseSLX + v));
      shineRight?.setAttribute('cx', String(baseSRX + v));
    });
    await wait(500);

    // Back to center
    await animateValue(offset, 0, 400, (v) => {
      eyeLeft.setAttribute('cx', String(baseLX + v));
      eyeRight.setAttribute('cx', String(baseRX + v));
      shineLeft?.setAttribute('cx', String(baseSLX + v));
      shineRight?.setAttribute('cx', String(baseSRX + v));
    });
  }

  /** Wait for user to crack the fortune cookie in 3 clicks */
  private waitForCookieCracks(): Promise<void> {
    return new Promise((resolve) => {
      let clickCount = 0;
      let lastClickTime = 0;
      const DEBOUNCE_MS = 300;

      const handleCrack = (e: Event) => {
        e.preventDefault();

        // Debounce to prevent double-fire on touch
        const now = Date.now();
        if (now - lastClickTime < DEBOUNCE_MS) return;
        lastClickTime = now;

        clickCount++;

        if (clickCount === 1) {
          // First crack — hairline crack, gentle shake (stop float but stay visible)
          this.cookie.classList.add('crack-1');
          this.audio.playCrack(0.3);
          // Spawn 2 sparkles
          const rect = this.cookie.getBoundingClientRect();
          for (let i = 0; i < 2; i++) {
            this.renderer.spawnSparkle(rect.left + rect.width / 2, rect.top + rect.height / 2);
          }
        } else if (clickCount === 2) {
          // Second crack — branching cracks + paper peek, stronger shake
          this.cookie.classList.remove('crack-1');
          this.cookie.classList.add('crack-2');
          this.audio.playCrack(0.6);
          this.audio.playSparkle();
          const rect = this.cookie.getBoundingClientRect();
          for (let i = 0; i < 5; i++) {
            this.renderer.spawnSparkle(
              rect.left + rect.width * (0.3 + Math.random() * 0.4),
              rect.top + rect.height * (0.3 + Math.random() * 0.4)
            );
          }
        } else if (clickCount === 3) {
          // Third crack — cookie splits open
          this.cookie.classList.remove('crack-2');
          this.cookie.classList.add('crack-3');
          this.audio.playCrack(1.0);
          this.audio.playSparkle();
          // Sparkle burst
          const rect = this.cookie.getBoundingClientRect();
          for (let i = 0; i < 15; i++) {
            this.renderer.spawnSparkle(
              rect.left + rect.width * (0.2 + Math.random() * 0.6),
              rect.top + rect.height * (0.2 + Math.random() * 0.6)
            );
          }
          // Clean up listeners
          this.cookie.removeEventListener('click', handleCrack);
          this.cookie.removeEventListener('touchend', handleCrack);
          this.cookie.removeEventListener('keydown', keyHandler);
          resolve();
        }
      };

      const keyHandler = (e: Event) => {
        const key = (e as KeyboardEvent).key;
        if (key === 'Enter' || key === ' ') {
          handleCrack(e);
        }
      };

      this.cookie.addEventListener('click', handleCrack);
      this.cookie.addEventListener('touchend', handleCrack);
      this.cookie.addEventListener('keydown', keyHandler);
    });
  }

  /* ═══ ACT 1: DAWN ═══ */
  private async act1Dawn(): Promise<void> {
    const vw = window.innerWidth;

    // Animate dawn (background transition)
    const dawnPromise = animateValue(0, 1, TIMINGS.dawnFade, (v) => {
      this.renderer.dawnProgress = v;
    });

    // Trees grow slightly after dawn starts
    await wait(800);
    const treePromise = animateValue(0, 1, TIMINGS.treeGrowth, (v) => {
      this.renderer.treeGrowth = v;
    });

    // Clouds fade in
    await wait(500);
    animateValue(0, 1, 2000, (v) => {
      this.renderer.cloudOpacity = v;
    });

    // Show text
    await wait(TIMINGS.textDelay);
    showText(this.narrativeText, TEXTS.act1);

    // Wait for dawn and trees to finish
    await Promise.all([dawnPromise, treePromise]);

    await wait(TIMINGS.textHold);
    hideText(this.narrativeText);
    await wait(600);
  }

  /* ═══ ACT 2: THE SEARCH ═══ */
  private async act2Search(): Promise<void> {
    const vw = window.innerWidth;
    const charWidth = this.boyStanding.offsetWidth || 80;
    const targetX = vw * 0.32;

    // Boy walks in from left
    this.boyStanding.classList.add('walking');
    this.boyX = -charWidth - 20;
    this.boyStanding.style.transform = `translateX(${this.boyX}px)`;
    this.boyStanding.style.left = '0px';

    const walkDuration = Math.abs(targetX - this.boyX) / TIMINGS.walkSpeed * (1000 / 60);
    await moveCharacter(this.boyStanding, this.boyX, targetX, Math.min(walkDuration, 3500));
    this.boyX = targetX;
    this.boyStanding.classList.remove('walking');

    // Boy looks around searching
    await wait(300);
    await this.lookAround();

    // Thought bubble with "?"
    await wait(400);
    const bubbleX = targetX + charWidth / 2 - 15;
    const charEl = this.boyStanding;
    const charBottom = parseFloat(getComputedStyle(charEl).bottom) || (window.innerHeight * 0.18);
    const bubbleBottom = charBottom + charEl.offsetHeight + 10;
    showBubble(this.thoughtBubble, bubbleX, bubbleBottom);

    // Show narrative text
    await wait(600);
    showText(this.narrativeText, TEXTS.act2);

    await wait(TIMINGS.textHold);
    hideBubble(this.thoughtBubble);
    hideText(this.narrativeText);
    await wait(600);
  }

  /* ═══ ACT 3: THE FINDING ═══ */
  private async act3Finding(): Promise<void> {
    const vw = window.innerWidth;
    const charWidth = this.girlStanding.offsetWidth || 80;
    const girlTarget = vw * 0.58;
    const butterflyStartX = vw + 40;

    // Butterfly enters
    this.butterfly.classList.add('visible');
    this.butterfly.style.left = `${butterflyStartX}px`;
    this.butterfly.style.bottom = `${window.innerHeight * 0.35}px`;

    // Girl walks in from right (following butterfly)
    this.girlStanding.style.right = 'auto';
    this.girlStanding.style.left = '0px';
    this.girlX = vw + 20;
    this.girlStanding.style.transform = `translateX(${this.girlX}px)`;
    this.girlStanding.classList.add('walking');

    // Animate butterfly and girl together
    const girlWalkDuration = 3200;
    const butterflyPromise = moveCharacter(
      this.butterfly, butterflyStartX, girlTarget + charWidth + 20, girlWalkDuration
    );
    const girlWalkPromise = moveCharacter(
      this.girlStanding, this.girlX, girlTarget, girlWalkDuration
    );

    await Promise.all([butterflyPromise, girlWalkPromise]);
    this.girlX = girlTarget;
    this.girlStanding.classList.remove('walking');

    // Butterfly flutters away
    this.butterfly.style.transition = 'opacity 1s, transform 1s';
    this.butterfly.style.opacity = '0';
    this.butterfly.style.transform = `translateX(${girlTarget + 200}px) translateY(-100px)`;

    // They see each other! Exclamation marks
    await wait(300);
    const boyExclX = this.boyX + charWidth / 2 - 10;
    const girlExclX = girlTarget + charWidth / 2 - 10;
    const exclBottom = parseFloat(getComputedStyle(this.boyStanding).bottom) || (window.innerHeight * 0.18);
    const exclY = exclBottom + this.boyStanding.offsetHeight + 10;

    showBubble(this.exclBoy, boyExclX, exclY);
    showBubble(this.exclGirl, girlExclX, exclY);

    // Hearts float up between them
    const heartCenterX = (this.boyX + girlTarget) / 2 + charWidth / 2;
    const heartCenterY = window.innerHeight * 0.5;
    for (let i = 0; i < 8; i++) {
      this.renderer.spawnHeart(heartCenterX, heartCenterY);
      await wait(150);
    }

    // Boy runs towards girl
    await wait(300);
    hideBubble(this.exclBoy);
    hideBubble(this.exclGirl);

    this.boyStanding.classList.add('walking');
    const meetX = girlTarget - charWidth - 10;
    const runDuration = Math.abs(meetX - this.boyX) / TIMINGS.runSpeed * (1000 / 60);
    await moveCharacter(this.boyStanding, this.boyX, meetX, Math.min(runDuration, 1800));
    this.boyX = meetX;
    this.boyStanding.classList.remove('walking');

    // More hearts
    for (let i = 0; i < 5; i++) {
      this.renderer.spawnHeart(
        (this.boyX + girlTarget) / 2 + charWidth / 2,
        heartCenterY
      );
    }

    // Narrative text
    showText(this.narrativeText, TEXTS.act3);
    await wait(TIMINGS.textHold + 500);
    hideText(this.narrativeText);
    await wait(600);
  }

  /* ═══ ACT 4: THE PROPOSAL ═══ */
  private async act4Proposal(): Promise<void> {
    const charWidth = this.boyStanding.offsetWidth || 80;

    // Boy kneels — swap SVGs
    this.boyStanding.style.display = 'none';
    this.boyKneeling.style.display = 'block';
    this.boyKneeling.style.left = '0px';
    this.boyKneeling.style.transform = `translateX(${this.boyX - 10}px)`;
    this.audio.playHeartbeat();

    await wait(600);

    // Letter appears at boy's hands and flies to center
    const letterStartX = this.boyX + charWidth / 2;
    const letterStartY = window.innerHeight * 0.55;
    const letterEndX = window.innerWidth / 2 - 25;
    const letterEndY = window.innerHeight / 2 - 20;

    this.flyingCookie.style.left = `${letterStartX}px`;
    this.flyingCookie.style.top = `${letterStartY}px`;
    this.flyingCookie.style.opacity = '1';
    this.audio.playWhoosh();

    // Fly the letter to center with rotation and scale
    const flightDuration = TIMINGS.letterFlight;
    const flightStart = performance.now();

    await new Promise<void>((resolve) => {
      const fly = (now: number) => {
        const t = Math.min((now - flightStart) / flightDuration, 1);
        const eased = 1 - Math.pow(1 - t, 3);

        const x = letterStartX + (letterEndX - letterStartX) * eased;
        const y = letterStartY + (letterEndY - letterStartY) * eased - Math.sin(t * Math.PI) * 80;
        const rotation = t * 720; // 2 full spins
        const scale = 1 + t * 1.5;

        this.flyingCookie.style.left = `${x}px`;
        this.flyingCookie.style.top = `${y}px`;
        this.flyingCookie.style.transform = `rotate(${rotation}deg) scale(${scale})`;

        // Sparkle trail
        if (Math.random() > 0.4) {
          this.renderer.spawnSparkle(x + 25, y + 20);
        }

        if (t < 1) {
          requestAnimationFrame(fly);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(fly);
    });

    // Letter "explodes" — fade out, sparkle burst
    this.flyingCookie.style.transition = 'opacity 0.3s, transform 0.3s';
    this.flyingCookie.style.opacity = '0';
    this.flyingCookie.style.transform = `rotate(720deg) scale(4)`;

    for (let i = 0; i < 20; i++) {
      this.renderer.spawnSparkle(letterEndX + 25, letterEndY + 20);
    }

    await wait(400);

    // ── Fortune cookie appears ──
    this.sm.transition('ENVELOPE_WAIT');
    this.cookie.classList.add('visible');

    // Wait for user to crack the cookie in 3 clicks
    await this.waitForCookieCracks();

    // Cookie splits open
    this.cookie.classList.add('opening');
    await wait(800);

    // Fade out cookie
    this.cookie.style.transition = 'opacity 0.4s var(--ease-out-soft)';
    this.cookie.style.opacity = '0';
    this.cookie.classList.remove('visible');
    await wait(400);

    // Show proposal card
    this.sm.transition('INTERACTION');
    this.proposalOverlay.classList.add('visible');
    this.renderer.setState('INTERACTION');
  }
}
