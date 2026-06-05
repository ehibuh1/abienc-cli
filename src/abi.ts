export type AbiParameter = {
  name?: string;
  type: string;
  components?: AbiParameter[];
};

export type AbiEntry = {
  type: string;
  name?: string;
  inputs?: AbiParameter[];
  outputs?: AbiParameter[];
};

export type Abi = AbiEntry[];

const MASK = (1n << 64n) - 1n;
const ROUND_CONSTANTS: bigint[] = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n,
];
const ROTATIONS = [
  0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14,
];

function rotl(value: bigint, shift: number): bigint {
  const s = BigInt(shift % 64);
  if (s === 0n) return value & MASK;
  return ((value << s) | (value >> (64n - s))) & MASK;
}

function keccakF(state: bigint[]): void {
  for (let round = 0; round < 24; round += 1) {
    const c: bigint[] = [];
    for (let x = 0; x < 5; x += 1) {
      c[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    for (let x = 0; x < 5; x += 1) {
      const d = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
      for (let y = 0; y < 5; y += 1) {
        state[x + 5 * y] ^= d;
      }
    }
    const b = new Array<bigint>(25).fill(0n);
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(state[x + 5 * y], ROTATIONS[x + 5 * y]);
      }
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const index = x + 5 * y;
        state[index] = b[index] ^ ((~b[((x + 1) % 5) + 5 * y] & MASK) & b[((x + 2) % 5) + 5 * y]);
      }
    }
    state[0] ^= ROUND_CONSTANTS[round];
  }
}

function keccak256(input: Uint8Array): string {
  const rate = 136;
  const total = Math.ceil((input.length + 1) / rate) * rate;
  const padded = new Uint8Array(total);
  padded.set(input);
  padded[input.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const state = new Array<bigint>(25).fill(0n);
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let i = 0; i < rate / 8; i += 1) {
      let lane = 0n;
      for (let j = 0; j < 8; j += 1) {
        lane |= BigInt(padded[offset + i * 8 + j]) << BigInt(8 * j);
      }
      state[i] ^= lane;
    }
    keccakF(state);
  }
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    const lane = state[i];
    for (let j = 0; j < 8; j += 1) {
      out += Number((lane >> BigInt(8 * j)) & 0xffn).toString(16).padStart(2, '0');
    }
  }
  return out;
}

function toBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) throw new Error('expected an integer');
    return BigInt(value);
  }
  const text = String(value).trim();
  if (/^-?0x[0-9a-f]+$/i.test(text)) {
    const negative = text.startsWith('-');
    const body = negative ? text.slice(1) : text;
    const parsed = BigInt(body);
    return negative ? -parsed : parsed;
  }
  return BigInt(text);
}

function parseBits(base: string, prefix: string): number {
  const suffix = base.slice(prefix.length);
  if (suffix === '') return 256;
  const bits = Number(suffix);
  if (!Number.isInteger(bits) || bits < 8 || bits > 256 || bits % 8 !== 0) {
    throw new Error(`bad ${base} width`);
  }
  return bits;
}

function encodeUint(value: unknown, bits = 256): string {
  const n = toBigInt(value);
  if (n < 0n || n > (1n << BigInt(bits)) - 1n) throw new Error('uint out of range');
  return n.toString(16).padStart(64, '0');
}

function encodeInt(value: unknown, bits: number): string {
  const n = toBigInt(value);
  const min = -(1n << BigInt(bits - 1));
  const max = (1n << BigInt(bits - 1)) - 1n;
  if (n < min || n > max) throw new Error('int out of range');
  const encoded = n < 0n ? (1n << 256n) + n : n;
  return encoded.toString(16).padStart(64, '0');
}

function hexToBytes(value: unknown): Uint8Array {
  let hex = String(value).trim();
  if (hex.startsWith('0x') || hex.startsWith('0X')) hex = hex.slice(2);
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) throw new Error('expected hex bytes');
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

function padRight(hex: string, length: number): string {
  if (hex.length > length) throw new Error('value too long');
  return hex.padEnd(length, '0');
}

function encodeDynamicBytes(bytes: Uint8Array): string {
  const hex = bytesToHex(bytes);
  return encodeUint(hex.length / 2) + padRight(hex, Math.ceil(hex.length / 64) * 64);
}

function encodeFixedBytes(base: string, value: unknown): string {
  const size = Number(base.slice(5));
  if (!Number.isInteger(size) || size < 1 || size > 32) throw new Error('bad bytes width');
  let hex = String(value).trim();
  if (hex.startsWith('0x') || hex.startsWith('0X')) hex = hex.slice(2);
  if (!/^[0-9a-f]*$/i.test(hex)) throw new Error('expected hex bytes');
  if (hex.length > size * 2) throw new Error('bytes value too long');
  return padRight(hex, 64);
}

function splitType(type: string): { base: string; array: string | null } {
  const match = type.match(/^(.*)\[(\d*)\]$/);
  if (!match) return { base: type, array: null };
  return { base: match[1], array: match[2] === '' ? 'dynamic' : match[2] };
}

export function isDynamicType(param: AbiParameter): boolean {
  const { base, array } = splitType(param.type);
  if (array === 'dynamic') return true;
  if (array !== null) return isDynamicType({ ...param, type: base });
  if (base === 'bytes' || base === 'string') return true;
  if (base === 'tuple') return (param.components ?? []).some((component) => isDynamicType(component));
  return false;
}

function staticSize(param: AbiParameter): number {
  if (isDynamicType(param)) return 32;
  const { base, array } = splitType(param.type);
  if (array !== null) return Number(array) * staticSize({ ...param, type: base });
  if (base === 'tuple') {
    return (param.components ?? []).reduce((sum, component) => sum + staticSize(component), 0);
  }
  return 32;
}

export function canonicalType(param: AbiParameter): string {
  const { base, array } = splitType(param.type);
  if (array !== null) {
    const inner = canonicalType({ ...param, type: base });
    return array === 'dynamic' ? `${inner}[]` : `${inner}[${array}]`;
  }
  if (base === 'tuple') {
    const inner = (param.components ?? []).map((component) => canonicalType(component)).join(',');
    return `(${inner})`;
  }
  if (base === 'uint') return 'uint256';
  if (base === 'int') return 'int256';
  return base;
}

function parseArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const text = value.trim();
    if (text.startsWith('[')) {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed;
    }
    if (text === '') return [];
  }
  throw new Error('expected an array or JSON array string');
}

function parseTuple(value: unknown, components: AbiParameter[]): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const text = value.trim();
    if (text.startsWith('[')) {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed;
    }
    if (text.startsWith('{')) {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return components.map((component) => parsed[component.name ?? '']);
    }
  }
  throw new Error('expected a tuple value');
}

function encodeParam(param: AbiParameter, value: unknown): string {
  const { base, array } = splitType(param.type);
  if (array === 'dynamic') {
    const values = parseArray(value);
    const element: AbiParameter = { ...param, type: base };
    return encodeUint(values.length) + encodeSequence(values.map(() => element), values);
  }
  if (array !== null) {
    const values = parseArray(value);
    if (values.length !== Number(array)) throw new Error('fixed array length mismatch');
    const element: AbiParameter = { ...param, type: base };
    return encodeSequence(values.map(() => element), values);
  }
  if (base === 'tuple') {
    const components = param.components ?? [];
    return encodeSequence(components, parseTuple(value, components));
  }
  if (base === 'address') {
    let hex = String(value).trim();
    if (hex.startsWith('0x') || hex.startsWith('0X')) hex = hex.slice(2);
    if (!/^[0-9a-f]{40}$/i.test(hex)) throw new Error('bad address');
    return hex.toLowerCase().padStart(64, '0');
  }
  if (base === 'bool') {
    const text = String(value).toLowerCase();
    if (text !== 'true' && text !== 'false' && text !== '1' && text !== '0') {
      throw new Error('bad bool');
    }
    return (text === 'true' || text === '1' ? '1' : '0').padStart(64, '0');
  }
  if (base === 'string') return encodeDynamicBytes(new TextEncoder().encode(String(value)));
  if (base === 'bytes') return encodeDynamicBytes(hexToBytes(value));
  if (base.startsWith('uint')) return encodeUint(value, parseBits(base, 'uint'));
  if (base.startsWith('int')) return encodeInt(value, parseBits(base, 'int'));
  if (/^bytes\d+$/.test(base)) return encodeFixedBytes(base, value);
  throw new Error(`unsupported ABI type: ${base}`);
}

function encodeSequence(params: AbiParameter[], values: unknown[]): string {
  if (params.length !== values.length) throw new Error('argument count mismatch');
  const headSize = params.reduce(
    (sum, param) => sum + (isDynamicType(param) ? 32 : staticSize(param)),
    0,
  );
  let tail = '';
  const heads: string[] = [];
  for (let i = 0; i < params.length; i += 1) {
    const param = params[i];
    if (isDynamicType(param)) {
      heads.push(encodeUint(headSize + tail.length / 2));
      tail += encodeParam(param, values[i]);
    } else {
      heads.push(encodeParam(param, values[i]));
    }
  }
  return heads.join('') + tail;
}

export function encodeCalldata(abi: Abi, functionName: string, args: unknown[]): string {
  const entry = abi.find((item) => item.type === 'function' && item.name === functionName);
  if (!entry) throw new Error(`function not found: ${functionName}`);
  const inputs = entry.inputs ?? [];
  if (inputs.length !== args.length) throw new Error(`expected ${inputs.length} arguments`);
  const name = entry.name ?? functionName;
  const signature = `${name}(${inputs.map((input) => canonicalType(input)).join(',')})`;
  const selector = keccak256(new TextEncoder().encode(signature)).slice(0, 8);
  return `0x${selector}${encodeSequence(inputs, args)}`;
}
