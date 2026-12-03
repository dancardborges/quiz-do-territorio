import { CONFIG } from './config.js?v=23';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=23')
  : await import('./backend-firebase.js?v=23');

export const B = mod.default;
