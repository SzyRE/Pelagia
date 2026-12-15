// Classic Worker. Only one video frame can be in flight at a time.
'use strict';
let tracker;
const local = file => new URL('vendor/' + file, self.location.href).href;

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') {
      importScripts(local('vision_bundle.js'));
      tracker = await Vision.HandLandmarker.createFromOptions({
        wasmLoaderPath: local('wasm/vision_wasm_internal.js'),
        wasmBinaryPath: local('wasm/vision_wasm_internal.wasm')
      }, {
        baseOptions: { modelAssetPath: local('hand_landmarker.task'), delegate: 'CPU' },
        runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.56,
        minHandPresenceConfidence: 0.52, minTrackingConfidence: 0.52
      });
      self.postMessage({type: 'ready'});
      return;
    }
    const result = tracker.detectForVideo(data.frame, data.t);
    self.postMessage({ type:'hand', t:data.t, hand: result.landmarks[0] || null });
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error).slice(0, 360) });
  } finally {
    if (data.frame) data.frame.close();
  }
};

