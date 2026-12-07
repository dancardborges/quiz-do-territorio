import { CONFIG } from './config.js?v=27';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=27')
  : await import('./backend-firebase.js?v=27');

export const B = mod.default;
