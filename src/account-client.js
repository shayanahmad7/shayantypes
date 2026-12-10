import { createAuthClient } from 'better-auth/client'
import { passkeyClient } from '@better-auth/passkey/client'

export const client = createAuthClient({
  baseURL: location.origin,
  plugins: [passkeyClient()],
})
