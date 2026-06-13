import { readFileSync } from 'node:fs';
import { encodeCalldata, type Abi } from './abi.ts';

function usage(): string {
  return 'usage: abienc <abi.json> <function> --args <comma-separated-values>';
}

export function run(argv: string[]): number {
  const abiPath = argv[0];
  const functionName = argv[1];
  if (!abiPath || !functionName) {
    console.error(usage());
    return 2;
  }
  let argsText = '';
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--args') {
      argsText = argv[i + 1] ?? '';
      i += 1;
    }
  }
  try {
    const abi = JSON.parse(readFileSync(abiPath, 'utf8')) as Abi;
    const args = argsText === '' ? [] : argsText.split(',').map((value) => value.trim());
    const calldata = encodeCalldata(abi, functionName, args);
    console.log(calldata);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    return 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = run(process.argv.slice(2));
}
