import { CONFIG } from './config.js?v=13';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=13')
  : await import('./backend-firebase.js?v=13');

export const B = mod.default;
