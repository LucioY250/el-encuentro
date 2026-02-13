/* ═══════════════════════════════════════════════════════════
   UI CONTROLLER — Handles interactive elements

   - "No" button: slides away on hover/touch (gamification)
   - "Yes" button: grows with each failed "No" attempt
   - Success transition with confetti
   ═══════════════════════════════════════════════════════════ */

import type { StateMachine } from './state-machine';
import type { CanvasRenderer } from './canvas-renderer';
import type { AudioManager } from './audio-manager';

export class UIController {
  private sm: StateMachine;
  private renderer: CanvasRenderer;
  private audio: AudioManager;

  private yesBtn: HTMLButtonElement;
  private noBtn: HTMLButtonElement;
  private proposalOverlay: HTMLElement;
  private successScreen: HTMLElement;

  /** How many times user tried to click "No" */
  private noDodgeCount = 0;

  /** Current scale of the "Yes" button */
  private yesScale = 1;

  constructor(sm: StateMachine, renderer: CanvasRenderer, audio: AudioManager) {
    this.sm = sm;
    this.renderer = renderer;
    this.audio = audio;

    this.yesBtn = document.getElementById('yes-btn') as HTMLButtonElement;
    this.noBtn = document.getElementById('no-btn') as HTMLButtonElement;
    this.proposalOverlay = document.getElementById('proposal-overlay')!;
    this.successScreen = document.getElementById('success-screen')!;

    this.bindEvents();
  }

  private bindEvents(): void {
    // "Yes" button → success
    this.yesBtn.addEventListener('click', () => this.handleYes());
    this.yesBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.handleYes();
    });

    // "No" button dodge — desktop
    this.noBtn.addEventListener('mouseenter', (e) => this.dodgeNo(e));
    this.noBtn.addEventListener('mousemove', (e) => this.dodgeNo(e));

    // "No" button dodge — mobile (touch)
    this.noBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.dodgeNo(e.touches[0]);
    });

    // Also handle click on "No" just in case they manage to hit it
    this.noBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.dodgeNo(e);
    });
  }

  /* ── "No" button slides away ── */
  private dodgeNo(event: MouseEvent | Touch): void {
    this.noDodgeCount++;

    const card = this.noBtn.closest('.proposal-card') as HTMLElement;
    if (!card) return;

    const cardRect = card.getBoundingClientRect();
    const btnRect = this.noBtn.getBoundingClientRect();

    // Calculate a random position inside the card, away from current
    const padding = 20;
    const maxX = cardRect.width - btnRect.width - padding * 2;
    const maxY = cardRect.height - btnRect.height - padding * 2;

    // Move away from pointer direction
    let newX = Math.random() * maxX + padding;
    let newY = Math.random() * maxY + padding;

    // Ensure it moves meaningfully (at least 60px from current)
    const currentX = btnRect.left - cardRect.left;
    const currentY = btnRect.top - cardRect.top;
    const dx = newX - currentX;
    const dy = newY - currentY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 60) {
      newX = Math.max(padding, Math.min(maxX, currentX + (dx > 0 ? 80 : -80)));
      newY = Math.max(padding, Math.min(maxY, currentY + (dy > 0 ? 60 : -60)));
    }

    // Apply smooth slide (not teleport)
    this.noBtn.style.position = 'absolute';
    this.noBtn.style.left = `${newX}px`;
    this.noBtn.style.top = `${newY}px`;

    // Progressive: "Yes" button grows with each dodge
    this.yesScale = Math.min(1.6, 1 + this.noDodgeCount * 0.06);
    this.yesBtn.style.transform = `scale(${this.yesScale})`;

    // After many dodges, shrink "No" button
    if (this.noDodgeCount > 3) {
      const shrink = Math.max(0.5, 1 - (this.noDodgeCount - 3) * 0.1);
      this.noBtn.style.fontSize = `${shrink}rem`;
      this.noBtn.style.padding = `${12 * shrink}px ${28 * shrink}px`;
    }

    // After too many dodges, fade out "No"
    if (this.noDodgeCount > 8) {
      this.noBtn.style.opacity = `${Math.max(0.2, 1 - (this.noDodgeCount - 8) * 0.15)}`;
    }
  }

  /* ── "Yes" button → success! ── */
  private handleYes(): void {
    if (!this.sm.is('INTERACTION')) return;

    this.sm.transition('SUCCESS');
    this.renderer.setState('SUCCESS');
    this.audio.playSuccess();

    // Spring dismiss animation on proposal card
    this.proposalOverlay.classList.add('dismissing');

    // After dismiss animation completes, hide and show success
    setTimeout(() => {
      this.proposalOverlay.classList.remove('visible');
      this.proposalOverlay.classList.remove('dismissing');

      requestAnimationFrame(() => {
        this.successScreen.classList.add('visible');
      });
    }, 450);

    // Initial burst of confetti (start immediately for excitement)
    for (let i = 0; i < 30; i++) {
      this.renderer.spawnConfetti();
    }

    // Hearts burst
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    for (let i = 0; i < 15; i++) {
      this.renderer.spawnHeart(cx, cy);
    }

    // After showing receipt for 4 seconds, transition to restaurant scene
    setTimeout(() => this.transitionToRestaurant(), 4000);
  }

  /* ── Transition to restaurant scene ── */
  private transitionToRestaurant(): void {
    // Fade out receipt
    this.successScreen.classList.remove('visible');

    // Hide all park characters
    const stage = document.getElementById('stage')!;
    const parkChars = stage.querySelectorAll('#boy-standing, #boy-kneeling, #girl-standing, #butterfly, #flying-letter, #fortune-cookie, #thought-bubble, #excl-boy, #excl-girl');
    for (const el of parkChars) {
      (el as HTMLElement).style.display = 'none';
    }

    // Fade to black, then reveal restaurant
    setTimeout(() => {
      this.sm.transition('RESTAURANT');
      this.renderer.setState('RESTAURANT');

      // Animate restaurant scene in
      const duration = 2000;
      const start = performance.now();
      const animate = (now: number) => {
        const t = Math.min((now - start) / duration, 1);
        // Ease-out cubic
        this.renderer.restaurantProgress = 1 - Math.pow(1 - t, 3);
        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          // Show restaurant characters
          const restaurantScene = document.getElementById('restaurant-scene')!;
          restaurantScene.classList.add('visible');

          // Celebration burst when restaurant scene is fully visible
          for (let i = 0; i < 20; i++) {
            this.renderer.spawnConfetti();
          }
          const cx = window.innerWidth / 2;
          const cy = window.innerHeight * 0.5;
          for (let i = 0; i < 10; i++) {
            this.renderer.spawnHeart(cx, cy);
          }
        }
      };
      requestAnimationFrame(animate);
    }, 800);
  }
}
