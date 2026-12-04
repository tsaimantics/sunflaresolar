# Sunflare Solar

Static concept site for Sunflare Solar: HTML, CSS, and client-side JavaScript. There is no package manager, no framework, and no build step.

## Preview locally

From the repository root:

```bash
python3 -m http.server 8080
```

Open http://localhost:8080.

## Deploy on Vercel

Import this repository with zero config. `index.html` is at the repository root, and there is no `public/` directory and no `package.json`.

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | `.` (repository root) |
| Install Command | none |
| Build Command | empty (skip the build) |
| Output Directory | `.` (project root; Vercel uses this when `public/` is absent) |

Do not add a `vercel.json` unless you need redirects, headers, or rewrites. A plain static site does not.
