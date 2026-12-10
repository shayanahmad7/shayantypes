// Classic worker: the MediaPipe WASM loader uses importScripts internally.
let detector
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      const { HandLandmarker, FilesetResolver } = await import(data.assets.sdk)
      const wasm = (await FilesetResolver.isSimdSupported())
        ? data.assets.simd
        : data.assets.plain
      detector = await HandLandmarker.createFromOptions(wasm, {
        baseOptions: { modelAssetPath: data.assets.model, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        canvas: new OffscreenCanvas(1, 1),
      })
      self.postMessage({ ready: true })
    } else {
      const hands = detector.detectForVideo(
        data.frame,
        data.timestamp,
      ).landmarks
      self.postMessage({ hands })
    }
  } catch (error) {
    self.postMessage({ error: error.message || 'Hand tracking failed.' })
  } finally {
    data.frame?.close()
  }
}
