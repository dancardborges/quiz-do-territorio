import { CONFIG } from './config.js?v=15';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=15')
  : await import('./backend-firebase.js?v=15');

export const B = mod.default;
