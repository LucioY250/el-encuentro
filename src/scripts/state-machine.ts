/* ═══════════════════════════════════════════════════════════
   STATE MACHINE — Finite state machine for game flow control

   Prevents logic errors like showing the card before the
   character arrives. Each state transition is explicit.
   ═══════════════════════════════════════════════════════════ */

import type { GameState } from './config';

type StateListener = (from: GameState, to: GameState) => void;

/** Valid transitions map — each state lists which states it can move to */
const VALID_TRANSITIONS: Record<GameState, GameState[]> = {
  IDLE: ['ACT1_DAWN'],
  ACT1_DAWN: ['ACT2_SEARCH'],
  ACT2_SEARCH: ['ACT3_FINDING'],
  ACT3_FINDING: ['ACT4_PROPOSAL'],
  ACT4_PROPOSAL: ['ENVELOPE_WAIT'],
  ENVELOPE_WAIT: ['INTERACTION'],
  INTERACTION: ['SUCCESS'],
  SUCCESS: ['RESTAURANT'],
  RESTAURANT: [],
};

export class StateMachine {
  private _state: GameState = 'IDLE';
  private listeners: StateListener[] = [];

  get state(): GameState {
    return this._state;
  }

  /** Register a callback for every state transition */
  onTransition(fn: StateListener): void {
    this.listeners.push(fn);
  }

  /** Attempt to transition to a new state. Throws if invalid. */
  transition(to: GameState): void {
    const allowed = VALID_TRANSITIONS[this._state];
    if (!allowed.includes(to)) {
      console.warn(
        `[StateMachine] Invalid transition: ${this._state} → ${to}. ` +
        `Allowed: ${allowed.join(', ') || 'none'}`
      );
      return;
    }

    const from = this._state;
    this._state = to;

    for (const fn of this.listeners) {
      fn(from, to);
    }
  }

  /** Check if currently in a specific state */
  is(state: GameState): boolean {
    return this._state === state;
  }

  /** Check if the current state is any of the scene-playing states */
  isPlaying(): boolean {
    return (
      this._state === 'ACT1_DAWN' ||
      this._state === 'ACT2_SEARCH' ||
      this._state === 'ACT3_FINDING' ||
      this._state === 'ACT4_PROPOSAL' ||
      this._state === 'ENVELOPE_WAIT'
    );
  }
}
