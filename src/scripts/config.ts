/* ═══════════════════════════════════════════════════════════
   CONFIGURATION — Centralized data for texts, timings, colors
   Edit messages and timing without touching animation logic.
   ═══════════════════════════════════════════════════════════ */

export const TEXTS = {
  act1: 'Todo comenzó un día cualquiera...',
  act2: 'Sentía que me faltaba algo...',
  act3: '...hasta que te encontré a ti.',
  proposal: '¿Quieres ser mi San Valentín?',
  successTitle: '¡Reserva Confirmada!',
  successSubtitle: 'Con mucho amor y cariño para ti, mi vida 💕',
  yesButton: 'Sí',
  noButton: 'No',
} as const;

export const TIMINGS = {
  /** Duration of dawn background transition (ms) */
  dawnFade: 3000,
  /** Time for trees to grow (ms) */
  treeGrowth: 2500,
  /** Delay before narrative text appears in each act (ms) */
  textDelay: 1500,
  /** How long narrative text stays visible (ms) */
  textHold: 2500,
  /** Character walk speed — pixels per animation frame at 60fps */
  walkSpeed: 1.8,
  /** Faster walk when boy runs to girl */
  runSpeed: 3.5,
  /** Pause between acts (ms) */
  actPause: 800,
  /** Letter flight duration (ms) */
  letterFlight: 1500,
  /** Confetti spawn rate (particles per frame) */
  confettiRate: 3,
} as const;

export const COLORS = {
  primary: '#FF4D6D',
  primaryLight: '#FF6B8A',
  primaryDark: '#FF3D5E',
  bgLight: '#FFF0F3',
  bgDark: '#1a0a10',
  bgDawn: '#2d1020',
  gold: '#FFD700',
  white: '#FFFFFF',
  skyTop: '#1A0533',
  skyMid: '#8B2252',
  skyBottom: '#FF6B35',
  sunColor: '#FFD700',
  sunGlow: '#FF8C42',
  groundLight: '#90BE6D',
  groundDark: '#5A9A3C',
  treeTrunk: '#8B6848',
  treeBranch: '#A0785A',
  blossom: ['#FFB5C2', '#FF8FA8', '#FFC2D1', '#FFD1DC'],
  cloud: 'rgba(255, 255, 255, 0.7)',
  petal: ['#FFB5C2', '#FF8FA8', '#FFC2D1'],
  heart: ['#FF4D6D', '#FF6B8A', '#FF3D5E'],
  confetti: ['#FF4D6D', '#FFD700', '#5B8DEE', '#90BE6D', '#FF8FA8', '#A855F7'],
  sparkle: ['#FFD700', '#FFFFFF', '#FFE066'],
} as const;

/** State names for the finite state machine */
export type GameState =
  | 'IDLE'
  | 'ACT1_DAWN'
  | 'ACT2_SEARCH'
  | 'ACT3_FINDING'
  | 'ACT4_PROPOSAL'
  | 'ENVELOPE_WAIT'
  | 'INTERACTION'
  | 'SUCCESS'
  | 'RESTAURANT';

export const STATES: readonly GameState[] = [
  'IDLE',
  'ACT1_DAWN',
  'ACT2_SEARCH',
  'ACT3_FINDING',
  'ACT4_PROPOSAL',
  'ENVELOPE_WAIT',
  'INTERACTION',
  'SUCCESS',
  'RESTAURANT',
] as const;
