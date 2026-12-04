import { CONFIG } from './config.js?v=24';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=24')
  : await import('./backend-firebase.js?v=24');

export const B = mod.default;
