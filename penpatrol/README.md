# Pen Patrol

Laser robot vs sea lice, for phones, in the Lousewatch world. Two ways to play:

- **Arcade (touch).** Tap a louse; the robot rides its cable to that depth and fires. Hit the fish and its welfare drops.
- **Therapy (camera).** A clinician-prescribed exercise, counted by MediaPipe pose on the phone, fires the laser. It counts a repetition exactly as Creekkeeper does: its rep logic is a port of `creekkeeper/final/theory.js`, checked by a parity test that runs both on randomized movement traces.

Links in: `penpatrol/` (arcade; plays a 40 s "How it works" explainer on the first visit), `penpatrol/?mode=therapy&exercise=knee&side=left&reps=8&hold=0` (therapy, sheet prefilled; the clinician-approval box is never prefilled).

**Exported build.** `index.html` and `game.js` are generated. The source, the salmon model's img2threejs provenance, the source frames and the tests are in [hartswf0/stelline-orb](https://github.com/hartswf0/stelline-orb) under `tools/pen-patrol/` (exported from `e4ce7c3`); the write-up is `docs/pen-patrol.md` there. To update: `cd tools/pen-patrol && npm test && npm run export:momsaic -- <this checkout>`.

Nothing leaves the phone: video goes from the camera to the pose model in the page. A short session record (date, exercise, side, n / N) is kept in the browser's local storage. This is not a medical device or assessment.
