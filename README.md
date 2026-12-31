# OpenAPI Contract Breaking Change Analyzer

Compare two OpenAPI 3.x JSON specifications and classify every change as breaking, risky, or safe for existing clients, with a CI gate and a semver recommendation.

## Why
API teams change a spec and mobile or partner clients break silently. A text diff cannot tell a harmless added response field from a required request field that rejects every old client. This tool applies direction-aware rules: requests and responses are judged differently, because tightening what clients must send breaks them, while widening what they may receive can surprise exhaustive handlers.

## Quick start
```bash
npm install
npm run demo
node dist/cli.js examples/before.json examples/after.json --html report.html
```
Exit code is 1 when breaking changes exist, so it drops into CI directly. Use `--fail-on risky` for stricter gates.

## Rules covered
Removed operations and response statuses, removed properties, type changes, enum values added or removed per direction, required request properties added, properties becoming required, added operations and responses. Nested objects and array items are compared recursively.

## Library use
```ts
import { analyze } from "./src/index.js";
const report = analyze(beforeSpec, afterSpec);
console.log(report.summary, report.semver, report.gate);
```

## Tests
`npm test` runs the Node test suite covering direction-aware enum rules, required fields, type changes, and semver and gate decisions.

## Limitations
JSON specs only in v1, local `$ref` names compared by name without full resolution, and composition keywords such as `allOf` are not merged yet.

## License
PolyForm Noncommercial License 1.0.0 with Required Notice. Free for local, personal and noncommercial use. Commercial use requires prior written permission. See LICENSE.
