import { CONFIG } from './config.js?v=10';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=10')
  : await import('./backend-firebase.js?v=10');

export const B = mod.default;
