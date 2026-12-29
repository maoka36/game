// Node loader: stub Vite image imports and supply JSON attributes so street modules load without a browser.
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const STUB = 'data:text/javascript,export default ""';

export async function resolve(specifier, context, nextResolve) {
  if (
    specifier.endsWith('.png') ||
    specifier.endsWith('.jpg') ||
    specifier.endsWith('.webp') ||
    specifier.includes('?inline')
  ) {
    return { url: STUB, shortCircuit: true };
  }
  const resolved = await nextResolve(specifier, context);
  if (resolved.url.endsWith('.json')) {
    return { ...resolved, importAttributes: { type: 'json' } };
  }
  return resolved;
}

export function registerLoader() {
  register(pathToFileURL(new URL('./loader.mjs', import.meta.url)));
}
