import type { WaveId } from './WaveStrategy.js';

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">';

/** The four wave icons as inline SVG that take the color of the text. */
export const WAVE_ICONS: Record<WaveId, string> = {
  'still-water': `${OPEN}<path d="M2.7 6.7h10.7"/><path d="M4.7 10h6.7"/></svg>`,
  ripple: `${OPEN}<path d="M2 8.7q2-2.7 4 0t4 0t4 0"/></svg>`,
  swell: `${OPEN}<path d="M2 6q2-3.3 4 0t4 0t4 0"/><path d="M2 10.7q2-3.3 4 0t4 0t4 0"/></svg>`,
  'breaking-wave': `${OPEN}<path d="M2 13.3c3 0 4.7-2 4.7-5C6.7 5.3 8.7 3.3 11 3.3 13 3.3 14 4.7 14 6c0 1.2-.9 2-2 2-.9 0-1.6-.7-1.6-1.5"/><path d="M2 13.7h12"/><circle cx="13" cy="9.7" r=".4"/><circle cx="11.7" cy="11.3" r=".4"/></svg>`,
};
