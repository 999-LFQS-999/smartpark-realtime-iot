import { DemoAdapter } from './DemoAdapter.js';
import { ApiAdapter } from './ApiAdapter.js';

export const APP_MODE = (import.meta.env?.VITE_APP_MODE || 'showcase').toLowerCase();
export const IS_SHOWCASE = APP_MODE !== 'production';

export const demoAdapter = new DemoAdapter();
export const apiAdapter = new ApiAdapter();
