# Hand control: third-party files

| File | What it is | Licence |
|---|---|---|
| `v<version>/` | MediaPipe Tasks Vision (`@mediapipe/tasks-vision`), Google. Copied from `node_modules` by `scripts/copy-hand.mjs`, not changed | Apache 2.0, see `LICENSE` in that folder |
| `hand_landmarker.task` | MediaPipe Hand Landmarker (full), float16, version 1, Google. Not changed | Apache 2.0, stated on page 2 of the [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf) (October 2021) |

Model source: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`
SHA-256: `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`

The model card says the model is for hand control and gestures, and not for surveillance or recognising people. It also says gloves, jewellery, held objects, low light and fast movement make it less accurate.
