import { CONFIG } from './config.js?v=20';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=20')
  : await import('./backend-firebase.js?v=20');

export const B = mod.default;
