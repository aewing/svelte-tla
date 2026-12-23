// node:fs/promises, over the same files.
import * as files from './files.js';

export const writeFile = async (path, text) => files.writeFileSync(path, text);
export const readFile = async (path, encoding) => files.readFileSync(path, encoding);
export const mkdir = async (path, options) => files.mkdirSync(path, options);
