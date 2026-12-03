import { CONFIG } from './config.js?v=11';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=11')
  : await import('./backend-firebase.js?v=11');

export const B = mod.default;
