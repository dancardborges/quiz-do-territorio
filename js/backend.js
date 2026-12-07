import { CONFIG } from './config.js?v=28';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=28')
  : await import('./backend-firebase.js?v=28');

export const B = mod.default;
