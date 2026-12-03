import { CONFIG } from './config.js?v=9';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=9')
  : await import('./backend-firebase.js?v=9');

export const B = mod.default;
