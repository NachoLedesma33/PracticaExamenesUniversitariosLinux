import type { CommandHandler } from '../../types';
import { readTextInputs, splitLines } from './text-input';

/*
 * MD5 y SHA-256 puros (síncronos): el simulador necesita hashes reales
 * (p. ej. `md5sum` de un archivo debe coincidir con el de GNU) y
 * `crypto.subtle` es asíncrono e incompatible con los handlers.
 */

function hexWord(word: number, littleEndian: boolean): string {
  const bytes = [
    (word >>> 24) & 0xff, (word >>> 16) & 0xff, (word >>> 8) & 0xff, word & 0xff,
  ];
  if (littleEndian) bytes.reverse();
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function padMessage(data: Uint8Array, littleEndianLength: boolean): Uint8Array {
  const bitLenLo = (data.length << 3) >>> 0;
  const bitLenHi = Math.floor(data.length / 0x20000000) >>> 0;
  const withOne = data.length + 1;
  const paddedLen = (((withOne + 8 + 63) >> 6) << 6);
  const msg = new Uint8Array(paddedLen);
  msg.set(data);
  msg[data.length] = 0x80;
  const viewLen = paddedLen;
  if (littleEndianLength) {
    msg[viewLen - 8] = bitLenLo & 0xff;
    msg[viewLen - 7] = (bitLenLo >>> 8) & 0xff;
    msg[viewLen - 6] = (bitLenLo >>> 16) & 0xff;
    msg[viewLen - 5] = (bitLenLo >>> 24) & 0xff;
    msg[viewLen - 4] = bitLenHi & 0xff;
    msg[viewLen - 3] = (bitLenHi >>> 8) & 0xff;
    msg[viewLen - 2] = (bitLenHi >>> 16) & 0xff;
    msg[viewLen - 1] = (bitLenHi >>> 24) & 0xff;
  } else {
    msg[viewLen - 8] = (bitLenHi >>> 24) & 0xff;
    msg[viewLen - 7] = (bitLenHi >>> 16) & 0xff;
    msg[viewLen - 6] = (bitLenHi >>> 8) & 0xff;
    msg[viewLen - 5] = bitLenHi & 0xff;
    msg[viewLen - 4] = (bitLenLo >>> 24) & 0xff;
    msg[viewLen - 3] = (bitLenLo >>> 16) & 0xff;
    msg[viewLen - 2] = (bitLenLo >>> 8) & 0xff;
    msg[viewLen - 1] = bitLenLo & 0xff;
  }
  return msg;
}

const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const MD5_K = Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

function md5(bytes: Uint8Array): string {
  const msg = padMessage(bytes, true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const words = new Uint32Array(16);
  for (let off = 0; off < msg.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      words[i] = (msg[j]! | (msg[j + 1]! << 8) | (msg[j + 2]! << 16) | (msg[j + 3]! << 24)) >>> 0;
    }
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const sum = (a + f + MD5_K[i]! + words[g]!) >>> 0;
      const rotated = ((sum << MD5_S[i]!) | (sum >>> (32 - MD5_S[i]!))) >>> 0;
      a = d; d = c; c = b;
      b = (b + rotated) >>> 0;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  return hexWord(a0, true) + hexWord(b0, true) + hexWord(c0, true) + hexWord(d0, true);
}

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

function sha256(bytes: Uint8Array): string {
  const msg = padMessage(bytes, false);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  for (let off = 0; off < msg.length; off += 64) {
    for (let i = 0; i < 16; i++) {
      const j = off + i * 4;
      w[i] = ((msg[j]! << 24) | (msg[j + 1]! << 16) | (msg[j + 2]! << 8) | msg[j + 3]!) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h as unknown as number[];
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e!, 6) ^ rotr(e!, 11) ^ rotr(e!, 25);
      const ch = (e! & f!) ^ (~e! & g!);
      const t1 = (hh! + s1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const s0 = rotr(a!, 2) ^ rotr(a!, 13) ^ rotr(a!, 22);
      const maj = (a! & b!) ^ (a! & c!) ^ (b! & c!);
      const t2 = (s0 + maj) >>> 0;
      hh = g!; g = f!; f = e!;
      e = (d + t1) >>> 0;
      d = c!; c = b!; b = a!;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a!) >>> 0; h[1] = (h[1]! + b!) >>> 0;
    h[2] = (h[2]! + c!) >>> 0; h[3] = (h[3]! + d!) >>> 0;
    h[4] = (h[4]! + e!) >>> 0; h[5] = (h[5]! + f!) >>> 0;
    h[6] = (h[6]! + g!) >>> 0; h[7] = (h[7]! + hh!) >>> 0;
  }
  return h.map((x) => hexWord(x!, false)).join('');
}

const encoder = new TextEncoder();

function makeSumCmd(
  name: 'md5sum' | 'sha256sum',
  fn: (b: Uint8Array) => string,
  label: string,
  hexLen: number,
): CommandHandler {
  return {
    name,
    execute: (args, flags = [], stdin) => {
      const binary = flags.includes('-b') || flags.includes('--binary');
      const tag = flags.includes('--tag');
      const nul = flags.includes('-z') || flags.includes('--zero');
      const term = nul ? '\0' : '\n';
      const check = flags.includes('-c') || flags.includes('--check');

      if (check) {
        const src = readTextInputs(name, args, stdin);
        const out: string[] = [];
        const errs: string[] = src.stderr ? src.stderr.split('\n') : [];
        let failed = src.failed;
        let malformed = 0;
        for (const input of src.inputs) {
          for (const rawLine of splitLines(input.content)) {
            const line = rawLine.trim();
            if (line === '') continue;
            let expected: string | undefined;
            let file: string | undefined;
            const tagged = line.match(/^[A-Za-z0-9]+ \((.+)\) = ([0-9a-fA-F]+)$/);
            const plain = line.match(/^([0-9a-fA-F]+)[ ]{1,2}\*?(.+)$/);
            if (tagged) {
              file = tagged[1];
              expected = tagged[2];
            } else if (plain) {
              expected = plain[1];
              file = plain[2];
            }
            if (expected === undefined || file === undefined || expected.length !== hexLen) {
              malformed++;
              continue;
            }
            const target = readTextInputs(name, [file], file === '-' ? stdin : undefined);
            if (target.failed || target.inputs.length === 0) {
              out.push(`${file}: FAILED`);
              failed = true;
              continue;
            }
            const actual = fn(encoder.encode(target.inputs[0]!.content));
            const ok = actual.toLowerCase() === expected.toLowerCase();
            out.push(`${file}: ${ok ? 'OK' : 'FAILED'}`);
            if (!ok) failed = true;
          }
        }
        if (malformed > 0) {
          errs.push(`${name}: advertencia: ${malformed} línea(s) mal formada(s)`);
          failed = true;
        }
        if (src.inputs.every((i) => i.content.trim() === '') && !src.failed) {
          errs.push(`${name}: ninguna suma válida encontrada`);
          failed = true;
        }
        return {
          stdout: out.length > 0 ? out.join('\n') + '\n' : '',
          stderr: errs.join('\n'),
          exitCode: failed ? 1 : 0,
        };
      }

      const { inputs, stderr, failed } = readTextInputs(name, args, stdin);
      const out: string[] = [];
      for (const input of inputs) {
        const hash = fn(encoder.encode(input.content));
        const labelText = input.label ?? '-';
        if (tag) out.push(`${label} (${labelText}) = ${hash}`);
        else out.push(`${hash} ${binary ? '*' : ' '}${labelText}`);
      }
      return {
        stdout: out.map((l) => l + term).join(''),
        stderr,
        exitCode: failed ? 1 : 0,
      };
    },
  };
}

export const md5sumCmd = makeSumCmd('md5sum', md5, 'MD5', 32);
export const sha256sumCmd = makeSumCmd('sha256sum', sha256, 'SHA256', 64);
