/**
 * Light motion for heroes and slides. On the web these are CSS keyframe animations (react-native-web's
 * animationKeyframes), so the browser runs them on the compositor and they cost no JavaScript per frame.
 * On phones' native builds they return nothing and the layout stays still. Everyone who asks their device
 * for reduced motion gets no animation either.
 */
import { Platform } from 'react-native';

const WEB = Platform.OS === 'web';
const REDUCED = WEB && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ON = WEB && !REDUCED;

type Frames = Record<string, Record<string, unknown>>;
type Opts = { delay?: number; loop?: boolean; alt?: boolean; ease?: string };

export function anim(frames: Frames, ms: number, o: Opts = {}): any {
  if (!ON) return null;
  return {
    animationKeyframes: [frames],
    animationDuration: `${ms}ms`,
    animationDelay: `${o.delay ?? 0}ms`,
    animationTimingFunction: o.ease ?? 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    animationIterationCount: o.loop ? 'infinite' : 1,
    animationDirection: o.alt ? 'alternate' : 'normal',
    animationFillMode: 'both',
  };
}

/** slow zoom and drift across a photo, back and forth */
export const kenBurns = (delay = 0, dir = 1) =>
  anim({ '0%': { transform: [{ scale: 1.02 }, { translateX: 0 }] }, '100%': { transform: [{ scale: 1.13 }, { translateX: -12 * dir }] } }, 9000, { loop: true, alt: true, ease: 'ease-in-out', delay });
/** fades in while sliding up */
export const rise = (delay = 0, by = 26) =>
  anim({ '0%': { opacity: 0, transform: [{ translateY: by }] }, '100%': { opacity: 1, transform: [{ translateY: 0 }] } }, 720, { delay });
/** fades in while sliding in from one side */
export const slideIn = (delay = 0, by = -40) =>
  anim({ '0%': { opacity: 0, transform: [{ translateX: by }] }, '100%': { opacity: 1, transform: [{ translateX: 0 }] } }, 760, { delay });
/** grows from a little smaller, for big type */
export const pop = (delay = 0) =>
  anim({ '0%': { opacity: 0, transform: [{ scale: 0.86 }] }, '70%': { opacity: 1, transform: [{ scale: 1.03 }] }, '100%': { opacity: 1, transform: [{ scale: 1 }] } }, 760, { delay });
/** drops in from above and lands at an angle */
export const dropIn = (delay = 0, rot = '-6deg') =>
  anim({ '0%': { opacity: 0, transform: [{ translateY: -70 }, { rotate: '0deg' }] }, '100%': { opacity: 1, transform: [{ translateY: 0 }, { rotate: rot }] } }, 820, { delay, ease: 'cubic-bezier(0.25, 1.4, 0.4, 1)' });
/** floats gently up and down */
export const bob = (delay = 0, by = 7, ms = 3200) =>
  anim({ '0%': { transform: [{ translateY: 0 }] }, '100%': { transform: [{ translateY: -by }] } }, ms, { loop: true, alt: true, ease: 'ease-in-out', delay });
/** rocks a little from side to side */
export const wiggle = (delay = 0) =>
  anim({ '0%': { transform: [{ rotate: '-7deg' }] }, '100%': { transform: [{ rotate: '7deg' }] } }, 1400, { loop: true, alt: true, ease: 'ease-in-out', delay });
/** turns round slowly */
export const spin = (ms = 9000) =>
  anim({ '0%': { transform: [{ rotate: '0deg' }] }, '100%': { transform: [{ rotate: '360deg' }] } }, ms, { loop: true, ease: 'linear' });
/** drifts in a slow loop, for soft background shapes */
export const drift = (delay = 0, x = 40, y = 30, ms = 7000) =>
  anim({ '0%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] }, '100%': { transform: [{ translateX: x }, { translateY: y }, { scale: 1.15 }] } }, ms, { loop: true, alt: true, ease: 'ease-in-out', delay });
/** fills from left to right over the given time, for slide progress */
export const fillBar = (ms: number) =>
  anim({ '0%': { width: '0%' }, '100%': { width: '100%' } }, ms, { ease: 'linear' });
/** a soft light that sweeps across */
export const sheen = (delay = 0) =>
  anim({ '0%': { transform: [{ translateX: -320 }, { rotate: '18deg' }] }, '100%': { transform: [{ translateX: 1400 }, { rotate: '18deg' }] } }, 3600, { loop: true, ease: 'ease-in-out', delay });
/** opens like a curtain: a panel that slides away */
export const reveal = (delay = 0, to = '-101%') =>
  anim({ '0%': { transform: [{ translateX: '0%' }] }, '100%': { transform: [{ translateX: to }] } }, 900, { delay, ease: 'cubic-bezier(0.7, 0, 0.2, 1)' });

export const MOTION_ON = ON;
