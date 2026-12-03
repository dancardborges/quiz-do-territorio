import { CONFIG } from './config.js?v=22';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=22')
  : await import('./backend-firebase.js?v=22');

export const B = mod.default;
