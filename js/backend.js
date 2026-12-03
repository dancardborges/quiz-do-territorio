import { CONFIG } from './config.js?v=17';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=17')
  : await import('./backend-firebase.js?v=17');

export const B = mod.default;
