# ShayanTypes

A personal typing trainer for US QWERTY keyboards. Open the [typing test](https://shayantypes.vercel.app) or go directly to [Pinky Lab](https://shayantypes.vercel.app/pinky).

- Choose a 15, 30, 60, or 120 second test, or a 10, 25, 50, or 100 word passage. Add punctuation or numbers independently.
- The first keystroke starts the test. Backspace corrects a character. Escape restarts. The keyboard guide highlights the next key and names the finger to use.
- Pinky Lab has left, right, and both-hand drills across three key sets. A wrong key leaves the cursor in place. Use your thumb for spaces.
- Finished tests show WPM, accuracy, errors, and the keys you missed most. WPM counts five correct characters as one word. Accuracy includes errors you later corrected. Settings and the most recent 100 results stay in the current browser.

## Optional finger check

In Pinky Lab, choose **Finger check** and point a camera at your keyboard and fingertips. Click the centers of **1**, **0**, **Z**, and **/** in the live image to calibrate your US ANSI layout. Keep the camera and keyboard in place. Recalibrate after either moves.

For a matching keypress, MediaPipe locates the fingertips in the camera frame. The app projects their positions onto the calibrated keyboard plane and accepts a distinct pinky near the target. An unclear or missing hand leaves the cursor in place. This estimates finger position. Occlusion, camera angle, and fingertips hovering above the keys can affect the result. Spaces skip the camera check.

The camera is opt-in, and processing runs on the device. Camera frames are neither recorded nor uploaded. The browser downloads the model and tracking runtime only when you enable the feature. To turn it off, open **Finger check on** and choose **Turn off**.

## Development

Use Node.js 22.12+ with npm.

```sh
npm ci
npm run dev
```

`npm test` runs scoring, drill generation, calibration, and fingertip-matching tests. `npm run build` creates the static site in `dist/`. Vercel serves the production deployment from the main branch.

Hand tracking uses Google's [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) and its [version 1 float16 model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task). Fonts are self-hosted DM Sans and IBM Plex Mono from Fontsource.
