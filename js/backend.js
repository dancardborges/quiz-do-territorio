import { CONFIG } from './config.js?v=14';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=14')
  : await import('./backend-firebase.js?v=14');

export const B = mod.default;
