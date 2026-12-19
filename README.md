# FileRang

FileRang helps you review downloaded notes against backup copies before deciding what to keep.

**Live V1 demo: [filerang-demo.vercel.app](https://filerang-demo.vercel.app/)**

The public demo works without signing in. Select a downloaded sample and its backup, inspect the full sources and changed lines, confirm the corresponding note, and separately approve simulated cleanup. Reset sample files restores the examples. The demo uses fictional files, keeps changes in browser memory until reload, and makes no Gemini requests or changes to real files. See the [user guide](prototype/docs/USER-GUIDE.md).

## Build and preview the demo

Requires Node.js 20 or later. No npm dependencies or API keys are needed.

```powershell
npm run test:demo
npm run build
npm run preview:demo
```

Open `http://127.0.0.1:4335/`. The build generates static assets in `dist/`; stop the preview with Ctrl+C. Tests build their own temporary sample assets and work from a fresh checkout.

## Deployment

The production project is `mukulsbr-7031/filerang-demo` on Vercel Hobby. Its production branch is **main**. The tracked `vercel.json` selects framework preset Other, runs `npm run test:demo && npm run build`, and publishes `dist/`. The public demo needs no API keys.

Pushes to `main` run the [Demo checks workflow](.github/workflows/demo-ci.yml), then publish to the live Vercel URL after the tests and build succeed. Pushes to `develop` and pull requests run checks without publishing. Work on another branch and merge to `main` when ready to go live.

The deploy job authenticates using Vercel's official GitHub Action and short-lived OIDC credentials. Its trust policy allows only this repository's `main` push workflow to deploy this one project. The workflow contains non-secret team/project IDs and requires no saved Vercel token. The public `/release.json` records the deployed source commit so you can verify which push is live. See [Vercel's CI authentication guide](https://vercel.com/docs/cli/oidc).

Vercel Hobby is for personal/non-commercial use and is subject to usage limits. It is an ongoing free tier, not a six-month uptime commitment. See [Vercel Hobby](https://vercel.com/docs/plans/hobby).

For a manual deployment, run `npm run prepare:vercel` and follow the [release and deployment notes](docs/demo-v1-release.md). Generated builds, Vercel project links and local credentials are excluded from Git.

## Local Windows application

The separate local edition provides real folder selection, `.txt` review, ZIP backup discovery, full text comparison and separately approved Recycle Bin cleanup for verified identical copies. Merging, backup updates, delayed deletion and app-managed undo remain planned.

Run `npm start` and open the printed localhost URL. Keep the server running while using the app. `npm run start:live` enables optional Gemini analysis using separately configured encrypted Windows settings; startup makes no API calls. See the [local webapp guide](prototype/LOCAL-WEBAPP.md) for installation, permissions and limits.

Run `npm test` for local application regressions or `npm run package` to create the credential-free Windows webapp ZIP in `artifacts/`.
