// @vitest-environment node
// The other half of season-literals.test.ts. Every rule that reads a season date takes the saved timing as an argument, and falls back to the seed when it is left out (stories and unit tests need no
// database). So a live screen or handler that forgets the argument reads the seed: a date typed in code, one step removed. This walks the import graph from the app's real pages, routes and actions
// and fails on each call of such a rule, and each use of such a component, that leaves the timing out.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

const SRC = join(process.cwd(), "src")

/** Live files that leave it out on purpose, each with its reason. */
const ALLOWED: Record<string, string> = {}

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p] })
const isEntry = (p: string) => /^src\/app\//.test(p) && !/\/(_screens|_flows)\//.test(p) && !/\.(test|stories)\.tsx?$/.test(p) && /\.tsx?$/.test(p)
const resolve = (from: string, spec: string): string | null => {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null
  if (!base) return null
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => existsSync(p) && statSync(p).isFile() && /\.tsx?$/.test(p)) ?? null
}

interface Parsed { source: ts.SourceFile; imports: Map<string, { from: string; name: string }>; exportsFrom: Map<string, { from: string; name: string }>; next: string[] }
const parsed = new Map<string, Parsed>()
function parse(path: string): Parsed {
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out: Parsed = { source, imports: new Map(), exportsFrom: new Map(), next: [] }
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const from = resolve(path, node.moduleSpecifier.text)
      if (from) {
        out.next.push(from)
        const named = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause
        if (named && (ts.isNamedImports(named) || ts.isNamedExports(named))) for (const el of named.elements) (ts.isImportDeclaration(node) ? out.imports : out.exportsFrom).set(el.name.text, { from, name: (el.propertyName ?? el.name).text })
      }
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) { const from = resolve(path, node.arguments[0].text); if (from) out.next.push(from) }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return out
}

const isTiming = (type: ts.TypeNode | undefined): boolean => Boolean(type && /\bSeasonTiming\b/.test(type.getText()))
const optional = (p: ts.ParameterDeclaration) => Boolean(p.questionToken || p.initializer)

/** The functions and components of a file that take the timing and may be called without it. */
function rulesOf({ source }: Parsed) {
  const calls = new Map<string, number>()
  const props = new Map<string, string>()
  const optionalProp = (type: ts.TypeNode | undefined): string | null => {
    if (!type) return null
    let found: string | null = null
    const look = (n: ts.Node) => {
      if (ts.isPropertySignature(n) && n.questionToken && isTiming(n.type) && ts.isIdentifier(n.name)) found = n.name.text
      if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName)) for (const s of source.statements) if ((ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s)) && s.name.text === (n.typeName as ts.Identifier).text) ts.forEachChild(s, look)
      else ts.forEachChild(n, look)
    }
    look(type)
    return found
  }
  const take = (name: string, params: ts.NodeArray<ts.ParameterDeclaration>) => {
    const i = params.findIndex((p) => optional(p) && (isTiming(p.type) || p.initializer?.getText() === "DEFAULT_TIMING"))
    if (i >= 0) calls.set(name, i)
    else if (/^[A-Z]/.test(name) && params[0]) { const prop = optionalProp(params[0].type); if (prop) props.set(name, prop) }
  }
  for (const s of source.statements) {
    if (ts.isFunctionDeclaration(s) && s.name) take(s.name.text, s.parameters)
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.initializer && ts.isArrowFunction(d.initializer)) take(d.name.text, d.initializer.parameters)
      // `export const seasonOf = passSeasonOn`: the same rule under another name
      if (ts.isIdentifier(d.name) && d.initializer && ts.isIdentifier(d.initializer)) aliases.set(`${source.fileName}#${d.name.text}`, `${source.fileName}#${d.initializer.text}`)
    }
  }
  return { calls, props }
}
const aliases = new Map<string, string>()

function audit() {
  const queue = files(SRC).filter((p) => isEntry(relative(process.cwd(), p)))
  while (queue.length) { const p = queue.pop()!; if (parsed.has(p)) continue; const x = parse(p); parsed.set(p, x); queue.push(...x.next) }
  const rules = new Map([...parsed].map(([p, x]) => [p, rulesOf(x)]))
  /** The file and name an identifier in `path` stands for, through imports, re-exports and aliases. */
  const origin = (path: string, name: string, depth = 0): { path: string; name: string } => {
    const x = parsed.get(path)
    const to = x?.imports.get(name) ?? x?.exportsFrom.get(name)
    if (to && depth < 8) return origin(to.from, to.name, depth + 1)
    const alias = aliases.get(`${path}#${name}`)
    return alias && depth < 8 ? origin(path, alias.split("#")[1]!, depth + 1) : { path, name }
  }
  const found: string[] = []
  for (const [path, x] of parsed) {
    const file = relative(process.cwd(), path)
    const say = (n: ts.Node, what: string) => { if (!(file in ALLOWED)) found.push(`${file}:${x.source.getLineAndCharacterOfPosition(n.getStart()).line + 1}  ${what}`) }
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const o = origin(path, n.expression.text)
        const at = rules.get(o.path)?.calls.get(o.name)
        if (at !== undefined && n.arguments.length <= at && !n.arguments.some(ts.isSpreadElement)) say(n, `${n.expression.text}(...) without the timing`)
      }
      if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && ts.isIdentifier(n.tagName)) {
        const o = origin(path, n.tagName.text)
        const prop = rules.get(o.path)?.props.get(o.name)
        if (prop && !n.attributes.properties.some((a) => ts.isJsxSpreadAttribute(a) || (ts.isJsxAttribute(a) && a.name.getText() === prop))) say(n, `<${n.tagName.text}> without ${prop}`)
      }
      // the rule handed over as a value (`rows.map(windowWord)`), and the seed read by name
      if (ts.isIdentifier(n) && n.text === "DEFAULT_TIMING" && !ts.isParameter(n.parent) && !ts.isImportSpecifier(n.parent) && !(ts.isVariableDeclaration(n.parent) && n.parent.name === n)) say(n, "DEFAULT_TIMING read directly")
      ts.forEachChild(n, visit)
    }
    visit(x.source)
  }
  return { found, live: parsed.size }
}

describe("every live caller hands the season rules the saved dates", () => {
  it("leaves the timing out nowhere", () => {
    const { found, live } = audit()
    expect(live, "the import graph was walked").toBeGreaterThan(400)
    expect(found, "pass the timing the screen or handler loaded (loadSeasonTiming, or seasonTiming of the loaded settings)").toEqual([])
  }, 120_000)
  it("has no stale allowance", () => {
    for (const name of Object.keys(ALLOWED)) expect(existsSync(join(process.cwd(), name)), name).toBe(true)
  })
})
