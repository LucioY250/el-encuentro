/* ═══════════════════════════════════════════════════════════
   APP — Main bootstrap module

   Initializes the state machine, canvas renderer, narrative
   engine, and UI controller. Wires everything together.
   ═══════════════════════════════════════════════════════════ */

import { StateMachine } from './state-machine';
import { CanvasRenderer } from './canvas-renderer';
import { NarrativeEngine } from './narrative-engine';
import { UIController } from './ui-controller';
import { AudioManager } from './audio-manager';

class App {
  private sm: StateMachine;
  private renderer: CanvasRenderer;
  private narrative: NarrativeEngine;
  private ui: UIController;
  private audio: AudioManager;

  constructor() {
    /* 1. State Machine */
    this.sm = new StateMachine();
    this.sm.onTransition((from, to) => {
      this.renderer.setState(to);
    });

    /* 2. Audio Manager */
    this.audio = new AudioManager();

    /* 3. Canvas Renderer (background + fx layers) */
    const sceneCanvas = document.getElementById('scene-canvas') as HTMLCanvasElement;
    const fxCanvas = document.getElementById('fx-canvas') as HTMLCanvasElement;
    this.renderer = new CanvasRenderer(sceneCanvas, fxCanvas);

    /* 4. Narrative Engine */
    this.narrative = new NarrativeEngine(this.sm, this.renderer, this.audio);

    /* 5. UI Controller */
    this.ui = new UIController(this.sm, this.renderer, this.audio);

    /* 6. Event bindings */
    this.bindGlobalEvents();

    /* 7. Start render loop (always running for background) */
    this.renderer.start();
  }

  private bindGlobalEvents(): void {
    /* Resize handler */
    let resizeTimer: number;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        this.renderer.resize();
      }, 150);
    });

    /* Play button → start narrative */
    const playBtn = document.getElementById('play-btn')!;
    const startScreen = document.getElementById('start-screen')!;

    const startHandler = () => {
      if (!this.sm.is('IDLE')) return;

      // Initialize audio on first user gesture
      this.audio.init();
      this.audio.startMusic();

      this.sm.transition('ACT1_DAWN');
      startScreen.classList.add('hidden');

      // Remove start screen from DOM after fade
      setTimeout(() => {
        startScreen.style.display = 'none';
      }, 1200);

      // Begin the story
      this.narrative.play();
    };

    playBtn.addEventListener('click', startHandler);
    playBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      startHandler();
    });
  }
}

/* ── Initialize when DOM is ready ── */
document.addEventListener('DOMContentLoaded', () => {
  new App();
});
