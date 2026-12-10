import { escapeHtml as esc, icon } from './ui.js'

export const account = { user: null, available: false, google: false }
let revision = 0
const changes = new EventTarget()
const channel =
  typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('shayantypes.accounts')
    : null
const pendingMemory = new Map()
export const onAccountChange = (callback) =>
  changes.addEventListener('change', callback)
const announce = () => changes.dispatchEvent(new Event('change'))
const $ = (selector) => document.querySelector(selector)

export async function refreshAccount() {
  const version = ++revision
  try {
    const response = await fetch('/api/account', { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not load account')
    const data = await response.json()
    if (version !== revision) return
    Object.assign(account, {
      user: data.user ?? null,
      google: data.google === true,
      available: data.available === true,
    })
  } catch {
    if (version !== revision) return
    account.available = false
  }
  paintAccountButton()
  announce()
}
channel?.addEventListener('message', () => refreshAccount())
window.addEventListener('pageshow', (e) => {
  if (e.persisted) refreshAccount()
})
window.addEventListener('focus', () => refreshAccount())
window.addEventListener('online', () =>
  refreshAccount().then(() => flushPending(account.user?.id)),
)

export function paintAccountButton() {
  const button = $('#account-button')
  if (!button) return
  const label = account.user ? 'Account' : 'Sign in to save results'
  button.innerHTML = icon('user') + '<span>' + label + '</span>'
  button.setAttribute('aria-label', account.user ? 'Your account' : label)
}
function drawAccount() {
  const content = $('#account-content')
  $('#account-title').textContent = account.user ? 'Your account' : 'Sign in'
  if (!account.available) {
    content.innerHTML =
      '<p class="modal-copy">Accounts are unavailable right now. Guest practice is available.</p><button class="accent-btn" data-auth="retry">Try again</button>'
    return
  }
  if (account.user) {
    content.innerHTML =
      '<p class="account-name">' +
      esc(account.user.name) +
      '</p><p class="modal-copy">New results sync to this account.</p><button class="accent-btn" data-auth="logout">Sign out</button>'
    return
  }
  const google = account.google
    ? '<button class="account-option" data-auth="google"><strong aria-hidden="true">G</strong>Continue with Google</button>'
    : ''
  content.innerHTML =
    '<p class="modal-copy">Save your practice history across devices.</p>' +
    google +
    '<button class="account-option" data-auth="passkey">' +
    icon('key') +
    'Sign in with a passkey</button><button class="account-link" data-auth="create">Create a passkey account</button>'
}
export async function openAccount() {
  const dialog = $('#account-dialog')
  $('#account-title').textContent = account.user ? 'Your account' : 'Sign in'
  $('#account-content').innerHTML = '<p class="modal-copy">Loading account…</p>'
  $('#account-note').textContent = ''
  dialog.showModal()
  await refreshAccount()
  if (dialog.open) drawAccount()
}
export async function actOnAccount(action) {
  const dialog = $('#account-dialog')
  const note = $('#account-note')
  note.textContent = ''
  if (action === 'retry') {
    await refreshAccount()
    drawAccount()
    return
  }
  dialog
    .querySelectorAll('[data-auth]')
    .forEach((button) => (button.disabled = true))
  try {
    const { client } = await import('./account-client.js')
    let response
    if (action === 'google') {
      response = await client.signIn.social({
        provider: 'google',
        callbackURL: location.origin + location.pathname,
        errorCallbackURL:
          location.origin + location.pathname + '?signin=failed',
      })
    } else if (action === 'logout') response = await client.signOut()
    else if (!window.PublicKeyCredential)
      throw new Error('This browser does not support passkeys.')
    else if (action === 'create')
      response = await client.passkey.addPasskey({
        name: 'ShayanTypes',
        createSession: true,
      })
    else response = await client.signIn.passkey()
    if (response?.error) {
      if (
        ['AUTH_CANCELLED', 'REGISTRATION_CANCELLED'].includes(
          response.error.code,
        )
      )
        throw new Error('Passkey request cancelled. You can try again.')
      throw new Error(
        response.error.message || 'Sign-in failed. Please try again.',
      )
    }
    if (action === 'google') return
    await refreshAccount()
    channel?.postMessage('session-changed')
    dialog.close()
  } catch (error) {
    note.textContent = error.message || 'Could not reach the sign-in service.'
  } finally {
    dialog
      .querySelectorAll('[data-auth]')
      .forEach((button) => (button.disabled = false))
  }
}

const prefix = (owner) => 'shayantypes.pending.' + owner + '.'
function pendingFor(owner) {
  const pending = new Map(pendingMemory.get(owner) || [])
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix(owner))) continue
      const result = JSON.parse(localStorage.getItem(key))
      if (result?.id) pending.set(result.id, result)
    }
  } catch {
    /* In-memory retries still work when storage is unavailable. */
  }
  return [...pending.values()]
}
async function upload(owner, result) {
  if (account.user?.id !== owner) return false
  try {
    const response = await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ owner, result }),
    })
    if (!response.ok) return false
    pendingMemory.get(owner)?.delete(result.id)
    try {
      localStorage.removeItem(prefix(owner) + result.id)
    } catch {}
    return true
  } catch {
    return false
  }
}
export function saveAccountResult(owner, result) {
  if (!pendingMemory.has(owner)) pendingMemory.set(owner, new Map())
  pendingMemory.get(owner).set(result.id, result)
  try {
    localStorage.setItem(prefix(owner) + result.id, JSON.stringify(result))
  } catch {}
  void upload(owner, result)
}
async function flushPending(owner) {
  if (!owner) return
  for (const result of pendingFor(owner)) {
    if (!(await upload(owner, result))) return
  }
}
export async function accountHistory(owner) {
  await flushPending(owner)
  const pending = pendingFor(owner)
  let saved = []
  let offline = false
  try {
    const response = await fetch('/api/history', { cache: 'no-store' })
    if (!response.ok) throw new Error('History unavailable')
    const data = await response.json()
    if (data.owner !== owner) throw new Error('Account changed')
    saved = data.results
  } catch {
    offline = true
  }
  const merged = new Map(
    [...saved, ...pending].map((result) => [result.id, result]),
  )
  return {
    rows: [...merged.values()].sort((a, b) => b.at - a.at).slice(0, 100),
    pending: pending.length,
    offline,
  }
}
