import { CONFIG } from './config.js?v=29';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=29')
  : await import('./backend-firebase.js?v=29');

export const B = mod.default;
