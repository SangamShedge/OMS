/** App-wide constants. */
export const APP_NAME = 'My Office HRMS';
export const DEFAULT_PAGE_SIZE = 15;
export const DATE_FORMAT = 'dd MMM yyyy';
export const TIME_FORMAT = 'hh:mm a';
export const DATETIME_FORMAT = 'dd MMM yyyy, hh:mm a';

/**
 * Optional TRAFFIC layer on the map. Free map tiles do not include live traffic, so it needs a provider key.
 * Example (TomTom): 'https://api.tomtom.com/traffic/map/4/tile/flow/relative/{z}/{x}/{y}.png?key=YOUR_KEY'
 * Leave empty and the "Traffic" switch is simply not shown.
 */
export const MAP_TRAFFIC_TILE_URL: string = '';

/**
 * Database ids are never put in the address bar (no /employees/10). Page links carry a short code instead
 * (core/idcode.ts). The numbers below only scramble that code; change them once for your deployment, and
 * do NOT change them later, or old bookmarked links stop working.
 * Note: this hides ids from the URL, history and shared links. It is not a security feature: access is
 * always enforced by the server on every request.
 */
export const ID_CODE_KEYS = { xor: 0x5a3c91e7, mul: 0x9e3779b1, mask: 0x2f6b1d04 };
