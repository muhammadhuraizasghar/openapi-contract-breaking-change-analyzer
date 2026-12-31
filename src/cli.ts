#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { analyze, toHtml } from "./analyzer.js";
const [before, after, ...rest] = process.argv.slice(2);
if (!before || !after) { console.error("Usage: openapi-breaking before.json after.json [--html report.html] [--fail-on risky]"); process.exit(2); }
const report = analyze(JSON.parse(readFileSync(before, "utf8")), JSON.parse(readFileSync(after, "utf8")));
const hi = rest.indexOf("--html"); if (hi >= 0) writeFileSync(rest[hi+1], toHtml(report));
console.log(JSON.stringify(report, null, 2));
const failOn = rest.includes("--fail-on") ? rest[rest.indexOf("--fail-on")+1] : "breaking";
if (report.summary.breaking || (failOn === "risky" && report.summary.risky)) process.exit(1);
