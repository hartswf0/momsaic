# Creekkeeper — Body / Watershed

A mobile, no-scroll rehabilitation **game prototype**, not a medical device. The prior versions and multiplayer rooms remain in the parent directory. This edition replaces arbitrary motion rewards with an explicit, calibrated sequence.

## Run

Open https://hartswf0.github.io/momsaic/creekkeeper/final/ in a normal browser. Touch/lap play has no camera requirement. Camera play requires HTTPS, permission, MediaPipe SDK/model downloads and a stationary phone. The rear-camera choice assumes a mirrored TV or a helper viewing the phone; no native casting API is implemented in this edition.

## Program theory

A clinician prescribes an exercise, side, range, count, hold if applicable, and supports. A helper chooses the matching camera placement, verifies joint visibility, records the comfortable start and approved endpoint. The player can then complete the sequence without operating the screen. The camera observes projected landmarks, not clinical correctness, force, pain, or bone healing.

START → OUT → optional HOLD → RETURN → completed repetition.
An interrupted hold, out-of-range measurement, missing joints or excessive timestamp gap invalidates the in-flight sequence. Completed counts survive a rest or recalibration. No motion-only fallback counts as a repetition. The watershed reflects game completion, not medical progress. The optional background-change check is a conservative heuristic and cannot reliably detect all camera movement.

## File ownership

- index.html: screens, accessible controls and responsive layout.
- theory.js: pure prescription validation, landmark geometry, calibration and movement transitions.
- art.js: bounded SVG camera-placement/exercise illustrations and canvas ecosystem. The selected joint positions form the visible river network; movement animates that network, completed cycles restore habitat.
- app.js: camera, model, UI, speech and session lifetime; one cancellable animation loop.
- theory.test.js: run with `node theory.test.js`.

## Bounds and assumptions

- 1–30 clinician-entered repetitions; 0–10 seconds hold. These are technical prototype bounds, not prescribed doses. Prescriptions beyond them are unsupported.
- One camera stream, one model instance, one pending model load, up to 33 detected landmarks and a 12-sample calibration window. No recording, upload, persistent health history or multi-person scoring.
- One frame loop, approximately 8.7 inference attempts per second at most, 20 canvas renders per second at most, cancelled on end/navigation. Camera permission wait 30 s, preview wait 7 s, model wait 45 s; 30-minute technical session limit and five minutes without detected activity.
- Browser camera permission and external model loading are not under the program's control. A late permission result is closed after cancellation. A stalled model load is not retried concurrently.
- No looping or synthetic audio. Silence is the default; optional spoken setup and state cues use browser speech synthesis.
- Pose angle measurements are approximate 2D observations. The 6-degree minimum distinguishable calibration range, visibility thresholds, 240 ms confirmation and 500 ms maximum frame gap are engineering rejection thresholds, not clinical targets. Never ask the player to increase movement to satisfy them.
- The helper checks the view again if camera placement changes. The game cannot reliably infer physical distance in feet.
- Lap mode is touch-only, not a verified hip-tracking configuration.
- Use of the SDK is the one intentional pinned dynamic import. No runtime monkey patches. Browser callbacks are owned by the camera/session lifecycle.

## Verification

The pure state machine and a simulated DOM/camera integration path have been exercised. Device-specific camera permission, actual landmark accuracy, speech synthesis, layout on the intended phone and TV mirroring still require testing. GitHub Pages deployment must be checked on the user's device. No clinical validation or NASA certification is claimed.

Before using with a patient, a helper and therapist should check the actual prescribed movement and side, framing, live recognition, response to blocked joints and camera motion, stop behavior, and comfort. Touch demonstration is the appropriate alternative until those checks pass.
