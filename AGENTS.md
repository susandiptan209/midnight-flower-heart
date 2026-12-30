<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The flower scene (`src/garden/`) is raw three.js driven by one GSAP timeline, not React Three Fiber. Before any change to it, its rendering or its performance, read the `3d-game` skill when it is in your skill list. Why: flicker, freezes and lag in a three.js scene have causes the obvious fix misses.
- All flower, dust and butterfly motion is computed in vertex shaders from per-instance attributes plus scene uniforms; the timeline only tweens those uniforms. Why: thousands of instances stay on the GPU, and each scene (appear, heart, garden, butterflies, gather, frame) stays separately controllable.
- The photo is a DOM `<img>` under a transparent canvas, never a WebGL texture. Why: the browser shows the original pixels untouched.
- Time and counting rules live in plain TypeScript (`src/lib/newyear.ts`, `src/garden/shapes.ts`) with tests in `src/test/`. Why: they are checked without a browser or GPU.
- Visits are counted only through the `register_visit` database function, called with the public key from a server function (`src/lib/visits.server.ts`); the tables have no public access. Why: one atomic increment per browser, and it works on hosts such as Netlify that never receive the private key.
