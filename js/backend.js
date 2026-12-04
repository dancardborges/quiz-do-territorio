import { CONFIG } from './config.js?v=26';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=26')
  : await import('./backend-firebase.js?v=26');

export const B = mod.default;
