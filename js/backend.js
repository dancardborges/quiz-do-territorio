import { CONFIG } from './config.js?v=25';

const mod = CONFIG.backend === 'mock'
  ? await import('./backend-mock.js?v=25')
  : await import('./backend-firebase.js?v=25');

export const B = mod.default;
