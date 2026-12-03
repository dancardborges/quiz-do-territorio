import { CONFIG } from './config.js?v=21';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=21')
  : await import('./backend-firebase.js?v=21');

export const B = mod.default;
