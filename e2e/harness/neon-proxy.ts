// A Neon "SQL over HTTP" endpoint backed by one PGlite database, so the app's real production driver (@neondatabase/serverless with drizzle's
// neon-http) talks to a throwaway Postgres on this machine with no account, no container and no installed Postgres. The app finds it through
// `E2E_NEON_PROXY_URL` (src/lib/e2e-endpoints.ts). The wire shape is what the driver sends (see node_modules/@neondatabase/serverless):
//   POST /sql  body {query, params} or {queries: [{query, params}]}; headers Neon-Raw-Text-Output and Neon-Array-Mode are always "true",
//   Neon-Batch-Isolation-Level / Neon-Batch-Read-Only only for a batch. A batch runs as one transaction (this is what `atomically` relies on).
//   Answer {command, fields: [{name, dataTypeID}], rowCount, rows} (a batch: {results: [...]}); a Postgres error is HTTP 400 with its fields.
// One PGlite has one connection, so requests run one at a time.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http"
import type { PGlite } from "@electric-sql/pglite"

interface QueryBody {
  query: string
  params?: unknown[]
}

// Every type comes back as the text Postgres prints, which is what Neon's raw-text output is and what the driver's own parsers expect.
const TEXT_PARSERS: Record<number, (value: string) => string> = Object.fromEntries(Array.from({ length: 20_000 }, (_, i) => [i + 1, (value: string) => value]))

const ERROR_FIELDS = ["severity", "code", "detail", "hint", "position", "internalPosition", "internalQuery", "where", "schema", "table", "column", "dataType", "constraint", "file", "line", "routine"] as const

type Queryable = Pick<PGlite, "query">

async function run(db: Queryable, { query, params }: QueryBody) {
  const result = await db.query<unknown[]>(query, params ?? [], { rowMode: "array", parsers: TEXT_PARSERS })
  return {
    command: result.command ?? "",
    rowCount: result.affectedRows ?? result.rows.length,
    fields: result.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })),
    rows: result.rows,
  }
}

function errorBody(error: unknown) {
  const source = error as Record<string, unknown>
  const body: Record<string, unknown> = { message: error instanceof Error ? error.message : String(error) }
  for (const field of ERROR_FIELDS) if (source?.[field] !== undefined) body[field] = source[field]
  return body
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString("utf8")
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" })
  res.end(JSON.stringify(body))
}

export interface NeonProxy {
  server: Server
  /** the origin to put in E2E_NEON_PROXY_URL */
  origin: string
  close: () => Promise<void>
}

/** Starts the endpoint on `port` (0 picks a free one) bound to this machine only. `extra` gets every request that is not `/sql` first (the e2e stack adds its own routes there). */
export async function startNeonProxy(db: PGlite, options: { port?: number; extra?: (req: IncomingMessage, res: ServerResponse, db: PGlite, exclusive: <T>(work: () => Promise<T>) => Promise<T>) => Promise<boolean> | boolean } = {}): Promise<NeonProxy> {
  let tail: Promise<unknown> = Promise.resolve()
  const exclusive = <T>(work: () => Promise<T>): Promise<T> => {
    const next = tail.then(work, work)
    tail = next.catch(() => undefined)
    return next
  }

  const server = createServer((req, res) => {
    void (async () => {
      try {
        if (options.extra && (await options.extra(req, res, db, exclusive))) return
        if (req.method !== "POST" || !req.url?.startsWith("/sql")) return send(res, 404, { message: "not found" })
        const body = JSON.parse(await readBody(req)) as QueryBody | { queries: QueryBody[] }
        if ("queries" in body) {
          const queries = body.queries
          const results = await exclusive(() =>
            db.transaction(async (tx) => {
              const out = []
              for (const q of queries) out.push(await run(tx, q))
              return out
            }),
          )
          return send(res, 200, { results })
        }
        send(res, 200, await exclusive(() => run(db, body)))
      } catch (error) {
        send(res, 400, errorBody(error))
      }
    })()
  })
  await new Promise<void>((resolve) => server.listen(options.port ?? 0, "127.0.0.1", resolve))
  const address = server.address()
  const port = typeof address === "object" && address ? address.port : options.port!
  return { server, origin: `http://127.0.0.1:${port}`, close: () => new Promise<void>((resolve) => server.close(() => resolve())) }
}
