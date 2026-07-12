# abienc-cli

Small TypeScript CLI that turns a JSON ABI, a function name, and comma-separated arguments into EVM calldata.

It supports common ABI types: address, bool, uint/int, bytes, bytesN, string, arrays, and tuples. Array and tuple values can be passed as JSON.

```sh
node --experimental-strip-types src/cli.ts erc20.json transfer --args 0x0000000000000000000000000000000000000abc,100
```

Run tests with:

```sh
node --experimental-strip-types --test tests/*.test.ts
```
