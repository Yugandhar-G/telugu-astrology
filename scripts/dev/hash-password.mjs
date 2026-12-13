#!/usr/bin/env node
// Prints AUTH_PASSWORD_HASH=scrypt:<N>:<r>:<p>:<saltB64url>:<keyB64url> for the
// password read from stdin (never from argv, which leaks into shell history and
// process lists). Interactive: `npm run -s auth:hash` prompts with hidden input.
// Piped: `npm run -s auth:hash < file-containing-password` (one trailing newline is dropped).
//
// Parameters must match DEFAULT_SCRYPT_PARAMS in src/lib/auth/password.ts
// (duplicated because this is plain JS run by node); tests/security/hash-script.test.ts
// checks that the output verifies there.

import { randomBytes, scrypt } from 'node:crypto';

const N = 16384;
const r = 8;
const p = 1;
const SALT_BYTES = 16;
const KEY_BYTES = 32;
const MIN_RECOMMENDED_LENGTH = 12;

function b64url(buf) {
  return Buffer.from(buf).toString('base64url');
}

function readPiped() {
  return new Promise((resolve, reject) => {
    const chunks = [];
    process.stdin.on('data', (c) => chunks.push(c));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '')));
    process.stdin.on('error', reject);
  });
}

function readHidden(prompt) {
  return new Promise((resolve) => {
    process.stderr.write(prompt);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (ch) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stderr.write('\n');
          resolve(value);
          return;
        }
        if (c === '\u0003') {
          stdin.setRawMode(false);
          process.stderr.write('\n');
          process.exit(130);
        }
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on('data', onData);
  });
}

const password = process.stdin.isTTY ? await readHidden('Password (input hidden): ') : await readPiped();
if (!password) {
  process.stderr.write('No password given.\n');
  process.exit(1);
}
if (password.length < MIN_RECOMMENDED_LENGTH) {
  process.stderr.write(`Warning: passwords shorter than ${MIN_RECOMMENDED_LENGTH} characters are weak.\n`);
}

const salt = randomBytes(SALT_BYTES);
const key = await new Promise((resolve, reject) =>
  scrypt(password, salt, KEY_BYTES, { N, r, p, maxmem: 256 * N * r + 1024 * 1024 }, (err, k) => (err ? reject(err) : resolve(k)))
);
process.stdout.write(`AUTH_PASSWORD_HASH=scrypt:${N}:${r}:${p}:${b64url(salt)}:${b64url(key)}\n`);
