# ENO–CREEK / RIFFLE

A quiet, camera-responsive watershed inspired by generative art and gardening systems. It is an independent edition of Creekkeeper, not a clinical device.

**Play:** https://hartswf0.github.io/momsaic/eno-creek/

## Theory

Rest is an activity, not a failure condition. The garden has its own time. The player provides local disturbances, not continuous steering. Body landmarks are mapped to the same normalized coordinates used by ripples and habitat restoration. Connected joints form visible streams.

- Ambient mode: a small observed change in a visible body part creates a local ecological disturbance. No exercise score or claim of correct form.
- Lap/touch: camera off. Tapping the water has an analogous ecological effect.
- Guided mode: a helper enters an existing clinician prescription and records its approved start and endpoint. The pure recognition machine requires START → OUT → optional HOLD → RETURN. Only completed sequences make permanent changes to the habitat. An endpoint may create a transient ripple without increasing habitat condition.
- Stillness: autonomous organisms continue to move, plants approach their existing habitat condition, and restored habitat never decays. There is no deadline for movement or punishment for resting. Technical camera/session limits are for resources and privacy, not rehabilitation targets.
- Sound: default off. Optional original filtered water-like transient, maximum 0.38 seconds once per 15 seconds, with no loops or pitches. Optional spoken instructions are separate.

## Physical setup

The front, rear/TV, and lap arrangements have illustrated helper and phone placement. A helper should reposition the phone, not ask the patient to move to accommodate the camera. The initial 5–8 foot suggestion is adjustable, not a measured distance. Rear-camera play assumes the helper can see the screen or the phone is mirrored to a display. Existing TV multiplayer is linked from the title but is not integrated into this separate autonomous garden.

## Files and ownership

- index.html: mobile no-scroll screens, controls and placement choices.
- setup-art.js: versioned illustrations reused from Creekkeeper.
- theory.js: versioned pure movement recognition from the structured edition.
- garden.js: pure garden state, bounded populations, local restoration, agent steering and canvas rendering.
- app.js: camera, permission, model, wake lock, speech, audio, state transitions and session lifetime.
- garden.test.js: repeatable pure simulation and movement tests. Run `node garden.test.js`.

## Bounds and safety

96 habitat cells, 12 fish, 7 insects, 44 plants, 44 drifting particles, 12 transient ripples, at most 33 body landmarks. The movement calibration uses at most 12 samples. An event updates local cells with a capped increment, never decrements. Simulation integration is capped at 0.1 s per step. Rendering is capped at 20 updates/s and canvas size at 1280 pixels on its largest dimension. One cancellable animation loop, one camera stream, one pose model, one pending model load, one optional short audio source. Inference is attempted at most 8 times/s.

Camera startup permission is bounded to 30 seconds, preview to 7 seconds, model wait to 45 seconds. Camera use is capped at 30 minutes or 5 minutes of inactivity; touch play at 60 minutes, title animation at 3 minutes. A hidden page releases its camera. Some browsers may suspend animation before cleanup; pagehide also cancels resources. Late camera permission results are stopped. The SDK import is pinned; its internal asynchronous initialization is not cancellable, and only one pending model is allowed.

Joint visibility and calibration thresholds are engineering filters, not clinical targets. A 2D camera cannot verify force, pain, clinical appropriateness or bone recovery. The background-change check is a heuristic and cannot reliably detect every camera shift. Invalid tracking or an interrupted hold invalidates the unfinished sequence. A helper must verify framing and the therapist must approve the movement and supports. Guided mode supports 1–30 repetitions and 0–10 second holds as technical bounds only, not recommendations.

## Change test

1. A new creature changes bounded populations, steering and render functions; it does not change camera or exercise logic.
2. A new prescribed exercise changes theory joint definitions and illustrations, and requires tests and clinical review; the garden does not change.
3. A larger display changes presentation, not the normalized event contract.

Pure tests and a mocked DOM/camera integration passed, including ambient auto-entry, stillness, tracking loss, touch without camera, permission failure, calibrated repetitions, and automatic camera stop. Actual browser layout, physical camera inference, perceived audio quality, deployment, and clinical usability are unverified. Habitat persists during a session, not across page reloads.

## Phone display and rotation

The **Full screen** control is always available in the header. It requests browser-native fullscreen directly from a user gesture. When the browser does not support that operation or denies it, the control expands the layout without claiming to remove browser chrome. Safari users can also add the site to their home screen for standalone display where supported. The manifest allows both orientations; the game does not forcibly lock the screen.

The landscape layout puts the creek on the left and the camera and controls on the right. Lap play uses a full-width creek. Portrait retains a stacked layout. Insets account for notches and browser viewport height. The helper's prescription form may scroll within its panel on exceptionally short landscape viewports so fields remain accessible; gameplay does not scroll.

`display.js` owns the fullscreen state and listeners. Display-only resizing changes canvas dimensions, not garden state, camera stream, or movement calibration. Physical screen rotation or a change in video dimensions clears the motion baseline; guided sessions require a helper to reframe and recalibrate, preserving completed repetitions. An available camera stream is reused. Visibility interruption still follows the camera privacy policy.

Simulated fullscreen entry/exit, unsupported/denied fallback, listener cleanup, resizing, physical rotation, recalibration without another camera request, preservation of completed counts, and lap layout selection passed. Actual fullscreen support and CSS fit on a physical phone remain unverified.
