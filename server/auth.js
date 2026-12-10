import { randomUUID } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { passkey } from '@better-auth/passkey'
import pg from 'pg'

export const origin = new URL(
  process.env.BETTER_AUTH_URL || 'http://localhost:5173',
).origin
export const configured = Boolean(
  process.env.BETTER_AUTH_SECRET && process.env.DATABASE_URL,
)
export const googleEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
)

const databaseUrl = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null
if (databaseUrl?.searchParams.get('sslmode') === 'require')
  databaseUrl.searchParams.set('sslmode', 'verify-full')
export const database = new pg.Pool({
  connectionString: databaseUrl?.href,
  max: 3,
  connectionTimeoutMillis: 8000,
  allowExitOnIdle: true,
})

export const auth = configured
  ? betterAuth({
      appName: 'ShayanTypes',
      baseURL: origin,
      secret: process.env.BETTER_AUTH_SECRET,
      database,
      account: { accountLinking: { enabled: false } },
      rateLimit: { enabled: true, storage: 'database' },
      socialProviders: googleEnabled
        ? {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
              prompt: 'select_account',
            },
          }
        : {},
      plugins: [
        passkey({
          rpName: 'ShayanTypes',
          rpID: new URL(origin).hostname,
          origin,
          authenticatorSelection: {
            residentKey: 'required',
            userVerification: 'required',
          },
          registration: {
            requireSession: false,
            userVerification: 'required',
            // A new account is created only after its authenticator signs the challenge.
            resolveUser: async () => ({
              id: randomUUID(),
              name: 'ShayanTypes',
              displayName: 'ShayanTypes',
            }),
            afterVerification: async ({ ctx, user }) => {
              const adapter = ctx.context.internalAdapter
              if (await adapter.findUserById(user.id))
                return { userId: user.id }
              const account = await adapter.createUser({
                name: 'Passkey account',
                email: user.id + '@passkeys.invalid',
                emailVerified: false,
              })
              return { userId: account.id }
            },
          },
          authentication: { userVerification: 'required' },
        }),
      ],
    })
  : null
