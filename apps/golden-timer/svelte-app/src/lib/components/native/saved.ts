// What the native feature keeps on this device, under the key the earlier aGoldenTimer used (JSON):
//
//   ff.d.front   boolean: desktop, pop the window up on top while an alarm rings
//
// The host's own switches (keep awake, watchdog, bubble, vibrate-only) are kept by the host, not here.

export const FRONT_KEY = 'ff.d.front';

export const parseFront = (saved: unknown): boolean => saved === true;
