import { CONFIG } from './config.js?v=19';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=19')
  : await import('./backend-firebase.js?v=19');

export const B = mod.default;
