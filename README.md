# ShayanTypes

A minimal typing trainer for US QWERTY keyboards, with a dedicated practice space for your pinkies.

**[Start typing](https://shayantypes.vercel.app)** · **[Open Pinky Lab](https://shayantypes.vercel.app/pinky)**

[![ShayanTypes typing test with a navy workspace, a three-line passage, and a keyboard highlighting the next key](docs/typing-test.png)](https://shayantypes.vercel.app)

## Choose a practice mode

| Mode | What you can practice |
| --- | --- |
| **Typing test** | Choose 15, 30, 60, or 120 seconds, or a passage of 10, 25, 50, or 100 words. Turn punctuation and numbers on independently. |
| **Pinky Lab** | Type a continuous sequence using only your left pinky, right pinky, or both. Start on the home row, then add letter rows or the full reach across the keyboard. |
| **Strict keys** | Turn this on in Pinky Lab when you want to repeat a missed key before moving on. |

Start typing to begin. In the regular typing test, typos stay visible, extra letters stay with their word, and **Space** takes you to the next word. **Backspace** lets you fix a letter or reopen a word you just left. **Esc** starts a fresh test.

The on-screen **Key guide** starts open in Pinky Lab. You can show or hide it independently in each mode. On desktop, move the pointer to bring the controls back to full brightness during a run.

Open **Theme** to choose from 16 light and dark palettes. Your choice is saved on this device for both practice modes.

Results show WPM, accuracy, and your most-missed keys. Five correct characters count as one word. Errors you correct and letters you skip still count toward accuracy.

## Save your progress

Guest tests work immediately. The browser keeps the latest 100 guest results and your settings. Use **Sign in to save results** to keep new results in your account and read them on another device. **History** shows the latest 100 results for the current account. Earlier guest runs stay separate.

You can create an account using a passkey, then sign in with your device or password manager. **Continue with Google** appears on deployments that have Google OAuth credentials configured.

## Optional finger check

A keyboard can report the key you pressed. To estimate which finger pressed it, open **Finger check** in Pinky Lab and point a camera at your keyboard and fingertips.

1. In the live image, click the centers of **1**, **0**, **Z**, and **/** on your US ANSI keyboard.
2. Type each key with the indicated pinky. The drill waits if the fingertip is hidden or ambiguous.
3. Recalibrate if the camera or keyboard moves.

Finger tracking runs on your device. The model loads when you enable the camera, and video stays in the browser. The result depends on the camera angle and visibility of the keys and fingertips.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Guest practice works immediately. Run `npm test` for the scoring, typing, and camera-calibration checks. `npm run build` creates the production frontend in `dist/`.

### Enable accounts

The authentication service uses Better Auth, WebAuthn passkeys, and PostgreSQL. The hosted app uses Neon. For another deployment, configure these server-side environment variables.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for accounts and results |
| `BETTER_AUTH_SECRET` | A random application secret, generated with `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | Exact site origin, such as `http://localhost:5173` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google OAuth web application credentials |

With those variables exported, run `npm run db:migrate` once against your database, then `npm run dev`. For Google, register `<BETTER_AUTH_URL>/api/auth/callback/google` as an authorized redirect URI. Keep all credentials server-side.

Vercel serves the frontend, runs the account API, and deploys pushes to `main`. The API reads account ownership from the authenticated session when loading or saving results.

Built with [Vite](https://vite.dev/), [Better Auth](https://better-auth.com/), and [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js). The interface uses self-hosted DM Sans and IBM Plex Mono.
