# Garden dev hook

In the dev server only, `window.__garden` exposes:

- `seek(seconds)`: pauses the timeline there and draws one frame (scene start times are `SCENES` in `timeline.ts`).
- `play()`: resumes from the current point.
- `garden`: the running `Garden` instance.

Resolution never adapts under `?steady`, so screenshots stay comparable.
