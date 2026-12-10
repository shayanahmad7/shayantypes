import { toNodeHandler } from 'better-auth/node'
import {
  auth,
  configured,
  database,
  googleEnabled,
  origin,
} from '../server/auth.js'
import { parseResult } from '../server/results.js'

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' },
  })
}

export async function handle(request) {
  const url = new URL(request.url)
  // Vercel preserves the public path in most runtimes. The rewrite parameter
  // also covers deployments where a function receives its destination URL.
  const route =
    url.pathname === '/api/gateway'
      ? '/api/' + (url.searchParams.get('__route') || '')
      : url.pathname
  if (!configured) {
    if (route === '/api/account')
      return json({ available: false, user: null, google: false })
    return json({ error: 'Accounts are unavailable.' }, 503)
  }
  if (route.startsWith('/api/auth/')) {
    url.searchParams.delete('__route')
    const target = new URL(origin)
    target.pathname = route
    target.search = url.search
    return auth.handler(new Request(target, request))
  }
  if (route !== '/api/account' && route !== '/api/history')
    return json({ error: 'Not found.' }, 404)
  const session = await auth.api.getSession({ headers: request.headers })
  const user = session?.user
  if (route === '/api/account' && request.method === 'GET') {
    return json({
      available: true,
      user: user ? { id: user.id, name: user.name } : null,
      google: googleEnabled,
    })
  }
  if (route !== '/api/history')
    return json({ error: 'Method not allowed.' }, 405)
  if (!user) return json({ error: 'Sign in first.' }, 401)
  if (request.method === 'GET') {
    const { rows } = await database.query(
      'SELECT summary FROM typing_results WHERE owner_id=$1 ORDER BY finished_at DESC, result_id DESC LIMIT 100',
      [user.id],
    )
    return json({ owner: user.id, results: rows.map((row) => row.summary) })
  }
  if (request.method !== 'POST')
    return json({ error: 'Method not allowed.' }, 405)
  if (request.headers.get('origin') !== origin)
    return json({ error: 'Invalid origin.' }, 403)
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return json({ error: 'Expected JSON.' }, 415)
  const body = await request.json().catch(() => null)
  // Also bind a queued result to the account that was active when it finished.
  if (body?.owner !== user.id) return json({ error: 'Account changed.' }, 409)
  const result = parseResult(body?.result)
  if (!result) return json({ error: 'Invalid practice result.' }, 400)
  await database.query(
    'INSERT INTO typing_results(owner_id,result_id,finished_at,summary) VALUES($1,$2,$3,$4) ON CONFLICT (owner_id,result_id) DO NOTHING',
    [user.id, result.id, new Date(result.at), result],
  )
  return json({ saved: true })
}

export default toNodeHandler(handle)
