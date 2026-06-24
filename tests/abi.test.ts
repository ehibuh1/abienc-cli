import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeCalldata } from '../src/abi.ts';

const abi = [
  {
    type: 'function',
    name: 'transfer',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'setMessage',
    inputs: [{ name: 'message', type: 'string' }],
  },
  {
    type: 'function',
    name: 'setFlag',
    inputs: [
      { name: 'ok', type: 'bool' },
      { name: 'tag', type: 'bytes32' },
    ],
  },
];

test('encodes ERC-20 transfer calldata', () => {
  const to = '0x0000000000000000000000000000000000000abc';
  const data = encodeCalldata(abi, 'transfer', [to, '100']);
  assert.equal(data.slice(0, 10), '0xa9059cbb');
  assert.equal(data.length, 10 + 64 * 2);
  assert.equal(data.slice(10, 74), to.slice(2).padStart(64, '0'));
  assert.equal(data.slice(74), (100n).toString(16).padStart(64, '0'));
});

test('encodes dynamic string data', () => {
  const data = encodeCalldata(abi, 'setMessage', ['hello']);
  assert.equal(data.length, 10 + 64 * 3);
  assert.equal(data.slice(10, 74), (32n).toString(16).padStart(64, '0'));
  assert.equal(data.slice(74, 138), (5n).toString(16).padStart(64, '0'));
  assert.equal(data.slice(138), '68656c6c6f'.padEnd(64, '0'));
});

test('encodes bool and fixed bytes', () => {
  const tag = `0x${'ab'.repeat(32)}`;
  const data = encodeCalldata(abi, 'setFlag', ['true', tag]);
  assert.equal(data.length, 10 + 64 * 2);
  assert.equal(data.slice(10, 74), '0'.repeat(63) + '1');
  assert.equal(data.slice(74), 'ab'.repeat(32));
});
