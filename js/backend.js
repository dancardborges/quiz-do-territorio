import { CONFIG } from './config.js?v=8';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=8')
  : await import('./backend-firebase.js?v=8');

export const B = mod.default;
