import { CONFIG } from './config.js?v=18';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=18')
  : await import('./backend-firebase.js?v=18');

export const B = mod.default;
