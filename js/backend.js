import { CONFIG } from './config.js?v=12';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=12')
  : await import('./backend-firebase.js?v=12');

export const B = mod.default;
