/** The renderer and sprites share a platform-injected offscreen canvas factory. */
let factory = () => document.createElement('canvas');
export function setCanvasFactory(create) { factory = create; }
export function newCanvas() { return factory(); }
