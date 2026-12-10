import sdkUrl from '../node_modules/@mediapipe/tasks-vision/vision_bundle.mjs?url'
import workerUrl from './hand-worker.js?url&no-inline'
import simdLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import simdBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import plainLoader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import plainBinary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'
import { checkFingertip } from './finger-check.js'

const absolute = (path) => new URL(path, location.href).href
const assets = {
  sdk: absolute(sdkUrl),
  model: absolute('/hand_landmarker.task'),
  simd: {
    wasmLoaderPath: absolute(simdLoader),
    wasmBinaryPath: absolute(simdBinary),
  },
  plain: {
    wasmLoaderPath: absolute(plainLoader),
    wasmBinaryPath: absolute(plainBinary),
  },
}

async function openWorker(signal) {
  const worker = new Worker(workerUrl)
  let pending,
    closed = false
  function send(data, transfer = []) {
    return new Promise((resolve, reject) => {
      if (closed) {
        reject(new DOMException('Cancelled', 'AbortError'))
        return
      }
      pending = { resolve, reject }
      worker.postMessage(data, transfer)
    })
  }
  function stop() {
    closed = true
    worker.terminate()
    pending?.reject(new DOMException('Cancelled', 'AbortError'))
    pending = null
    signal.removeEventListener('abort', stop)
  }
  signal.addEventListener('abort', stop, { once: true })
  worker.onmessage = ({ data }) => {
    if (data.error) pending?.reject(new Error(data.error))
    else pending?.resolve(data.hands)
    pending = null
  }
  worker.onerror = () => {
    pending?.reject(new Error('Hand-tracking worker unavailable.'))
    stop()
  }
  try {
    await send({ type: 'init', assets })
    return {
      stop,
      async detect(video, timestamp) {
        const frame = await createImageBitmap(video)
        if (closed) {
          frame.close()
          throw new DOMException('Cancelled', 'AbortError')
        }
        return send({ type: 'frame', frame, timestamp }, [frame])
      },
    }
  } catch (error) {
    stop()
    throw error
  }
}
async function openDetector(signal, video) {
  if (
    typeof Worker === 'function' &&
    typeof OffscreenCanvas === 'function' &&
    typeof createImageBitmap === 'function'
  ) {
    let tracker
    try {
      tracker = await openWorker(signal)
      await tracker.detect(video, performance.now())
      return tracker
    } catch (error) {
      tracker?.stop()
      if (signal.aborted) throw error
    }
  }
  // Older browsers still get camera practice. Sample on video frames,
  // independently of the typing handler, even on the compatibility path.
  const { HandLandmarker, FilesetResolver } = await import(
    /* @vite-ignore */ assets.sdk
  )
  const wasm = (await FilesetResolver.isSimdSupported())
    ? assets.simd
    : assets.plain
  const model = await HandLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetPath: assets.model, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
  })
  return {
    stop: () => model.close(),
    detect: (video, time) => model.detectForVideo(video, time).landmarks,
  }
}

export async function createCamera(video, signal) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error('Camera access is unavailable in this browser.')
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 960 }, height: { ideal: 540 } },
    audio: false,
  })
  let detector,
    frameCallback,
    closed = false,
    frameStamp = -Infinity,
    lastVideoTime = -1,
    hands = []
  const useVideoFrames = typeof video.requestVideoFrameCallback === 'function'
  function stop() {
    closed = true
    if (useVideoFrames) video.cancelVideoFrameCallback(frameCallback)
    else cancelAnimationFrame(frameCallback)
    stream.getTracks().forEach((track) => track.stop())
    if (video.srcObject === stream) video.srcObject = null
    detector?.stop()
    detector = null
    signal.removeEventListener('abort', stop)
  }
  function schedule() {
    if (!closed)
      frameCallback = useVideoFrames
        ? video.requestVideoFrameCallback(sample)
        : requestAnimationFrame(sample)
  }
  async function sample() {
    if (closed) return
    const timestamp = performance.now()
    if (
      !document.hidden &&
      video.readyState >= 2 &&
      lastVideoTime !== video.currentTime &&
      timestamp - frameStamp >= 55
    ) {
      lastVideoTime = video.currentTime
      try {
        const result = await detector.detect(video, timestamp)
        if (!closed) {
          hands = result
          frameStamp = timestamp
        }
      } catch {
        hands = []
        frameStamp = -Infinity
      }
    }
    schedule()
  }
  try {
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
    signal.addEventListener('abort', stop, { once: true })
    video.srcObject = stream
    await video.play()
    if (closed) throw new DOMException('Cancelled', 'AbortError')
    detector = await openDetector(signal, video)
    if (closed) throw new DOMException('Cancelled', 'AbortError')
    schedule()
    return {
      stop,
      check(matrix, key) {
        if (
          closed ||
          stream.getVideoTracks()[0]?.readyState !== 'live' ||
          video.readyState < 2
        )
          return 'Camera unavailable · check setup'
        if (performance.now() - frameStamp > 240)
          return 'Waiting for a clear camera view'
        return checkFingertip(matrix, hands, key)
      },
    }
  } catch (error) {
    stop()
    throw error
  }
}
