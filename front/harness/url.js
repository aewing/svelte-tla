// The parts of node:url that Svelte's tests use.
export const fileURLToPath = (url) => decodeURIComponent(String(url).replace(/^file:\/\//, ''));
export const pathToFileURL = (path) => ({ href: `file://${encodeURI(path)}` });
