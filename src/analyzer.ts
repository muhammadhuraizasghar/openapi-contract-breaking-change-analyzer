export type Severity = "breaking" | "risky" | "safe";
export interface Change { severity: Severity; kind: string; path: string; detail: string }
export interface Report { changes: Change[]; summary: Record<Severity, number>; semver: "major" | "minor" | "patch"; gate: "fail" | "pass" }
type Obj = Record<string, any>;
const methods = ["get","post","put","patch","delete","head","options"];
function ops(spec: Obj) { const m = new Map<string, Obj>(); for (const [p, item] of Object.entries(spec.paths ?? {})) for (const method of methods) if ((item as Obj)[method]) m.set(method.toUpperCase() + " " + p, (item as Obj)[method]); return m; }
function schemaType(s: Obj = {}): string { return s.type ?? (s.$ref ? String(s.$ref).split("/").pop() : "any"); }
function compareSchema(a: Obj, b: Obj, path: string, direction: "request" | "response", out: Change[]) {
  const ta = schemaType(a), tb = schemaType(b);
  if (ta !== tb && ta !== "any" && tb !== "any") out.push({severity:"breaking",kind:"type-changed",path,detail:direction+" type changed "+ta+" -> "+tb});
  const ae = new Set(a.enum ?? []), be = new Set(b.enum ?? []);
  for (const v of ae) if (!be.has(v)) out.push({severity: direction==="response"?"safe":"breaking", kind:"enum-value-removed", path, detail: direction+" enum value removed: "+String(v)});
  for (const v of be) if (!ae.has(v)) out.push({severity: direction==="response"?"risky":"safe", kind:"enum-value-added", path, detail: direction+" enum value added: "+String(v)});
  const ap = a.properties ?? {}, bp = b.properties ?? {};
  const ar = new Set<string>(a.required ?? []), br = new Set<string>(b.required ?? []);
  for (const k of Object.keys(ap)) {
    if (!(k in bp)) out.push({severity:"breaking",kind:"property-removed",path:path+"."+k,detail:direction+" property removed"});
    else compareSchema(ap[k], bp[k], path+"."+k, direction, out);
  }
  for (const k of Object.keys(bp)) if (!(k in ap)) {
    const required = br.has(k);
    out.push({severity: direction==="request"&&required?"breaking":"safe", kind: required?"required-property-added":"property-added", path:path+"."+k, detail: direction+(required?" required":"")+" property added"});
  }
  for (const k of br) if (!ar.has(k) && k in ap) out.push({severity: direction==="request"?"breaking":"safe", kind:"property-became-required", path:path+"."+k, detail: direction+" property became required"});
  if (a.items && b.items) compareSchema(a.items, b.items, path+"[]", direction, out);
}
function jsonSchema(content: Obj = {}): Obj | undefined { return content["application/json"]?.schema ?? Object.values(content)[0]?.schema; }
export function analyze(before: Obj, after: Obj): Report {
  const out: Change[] = []; const a = ops(before), b = ops(after);
  for (const [key, op] of a) {
    if (!b.has(key)) { out.push({severity:"breaking",kind:"operation-removed",path:key,detail:"Operation removed"}); continue; }
    const next = b.get(key)!;
    const ar = jsonSchema(op.requestBody?.content), br = jsonSchema(next.requestBody?.content);
    if (ar && br) compareSchema(ar, br, key+" request", "request", out);
    if (!ar && br) out.push({severity: next.requestBody?.required?"breaking":"risky", kind:"request-body-added", path:key, detail:"Request body added"});
    for (const [status, resp] of Object.entries(op.responses ?? {})) {
      if (!(status in (next.responses ?? {}))) { out.push({severity:"breaking",kind:"response-removed",path:key+" "+status,detail:"Response status removed"}); continue; }
      const as = jsonSchema((resp as Obj).content), bs = jsonSchema(next.responses[status].content);
      if (as && bs) compareSchema(as, bs, key+" "+status+" response", "response", out);
    }
    for (const status of Object.keys(next.responses ?? {})) if (!(status in (op.responses ?? {}))) out.push({severity:"safe",kind:"response-added",path:key+" "+status,detail:"Response status added"});
  }
  for (const key of b.keys()) if (!a.has(key)) out.push({severity:"safe",kind:"operation-added",path:key,detail:"Operation added"});
  const summary = {breaking:0,risky:0,safe:0}; for (const c of out) summary[c.severity]++;
  return {changes:out, summary, semver: summary.breaking?"major":(summary.risky||summary.safe?"minor":"patch"), gate: summary.breaking?"fail":"pass"};
}
export function toHtml(r: Report): string {
  const rows = r.changes.map(c=>"<tr><td>"+c.severity+"</td><td>"+c.kind+"</td><td>"+c.path+"</td><td>"+c.detail+"</td></tr>").join("");
  return "<!doctype html><title>OpenAPI breaking change report</title><h1>Gate: "+r.gate+"</h1><p>Recommended semver bump: "+r.semver+"</p><table border=1><tr><th>Severity<th>Kind<th>Path<th>Detail</tr>"+rows+"</table>";
}
