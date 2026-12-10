import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import simdLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import simdBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import plainLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import plainBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'
import { checkFingertip } from './finger-check.js'

export async function createCamera(video, signal) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error('Camera access is unavailable in this browser.')
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 960 }, height: { ideal: 540 } },
    audio: false,
  })
  let model,
    closed = false
  function stop() {
    closed = true
    stream.getTracks().forEach((track) => track.stop())
    if (video.srcObject === stream) video.srcObject = null
    model?.close()
    model = null
  }
  try {
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
    signal.addEventListener('abort', stop, { once: true })
    video.srcObject = stream
    await video.play()
    const simd = await FilesetResolver.isSimdSupported()
    if (closed) throw new DOMException('Cancelled', 'AbortError')
    model = await HandLandmarker.createFromOptions(
      {
        wasmLoaderPath: simd ? simdLoader : plainLoader,
        wasmBinaryPath: simd ? simdBinary : plainBinary,
      },
      {
        baseOptions: {
          modelAssetPath: '/hand_landmarker.task',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
      },
    )
    if (closed) throw new DOMException('Cancelled', 'AbortError')
    let lastTime = -1,
      frameStamp = 0,
      hands = []
    return {
      stop,
      check(matrix, key) {
        if (
          stream.getVideoTracks()[0]?.readyState !== 'live' ||
          video.readyState < 2
        )
          return 'Camera unavailable · check setup'
        const now = performance.now()
        if (video.currentTime !== lastTime) {
          hands = model.detectForVideo(video, now).landmarks
          lastTime = video.currentTime
          frameStamp = now
        }
        return now - frameStamp > 250
          ? 'Camera paused · retry'
          : checkFingertip(matrix, hands, key)
      },
    }
  } catch (error) {
    stop()
    throw error
  }
}
