import { CONFIG } from './config.js?v=16';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=16')
  : await import('./backend-firebase.js?v=16');

export const B = mod.default;
