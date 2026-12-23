/** The part of node:fs the tests use. Saves adding @types/node. */
declare module 'node:fs' {
  export function readFileSync(file: URL): Uint8Array<ArrayBuffer>;
  export function readFileSync(file: URL, encoding: 'utf8'): string;
}
