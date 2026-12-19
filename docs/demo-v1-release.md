# FileRang Demo v1.0

The agreed release is a public sample demonstration: fictional Downloads and backups, source comparison, human confirmation and simulated cleanup. It does not access personal files, call Gemini, merge notes, write backups or move real files to Recycle Bin. This release does not claim completion of the broader original production requirements.

## Build and verify

From the FileRang repository:

```powershell
npm run build
npm run test:demo
npm run preview:demo
```

Open `http://127.0.0.1:4335/`. The build writes only the ten generated sample assets to `dist/`; credentials and local server code are not part of the published artifact. Stop the preview with Ctrl+C.

Acceptance walkthrough:

1. Open Delete Downloads and select calibration.txt and its identical backup.
2. Read both sources, recognize the note, choose Confident and confirm.
3. Separately approve simulated cleanup; only that sample disappears.
4. Reset sample files. Compare threshold-review.txt with its backup; changed lines appear and cleanup remains unavailable.
5. Open the user guide and verify that sample mode is clearly explained.

## Hosting

Primary published URL: https://filerang-demo.vercel.app/

### Vercel deployment

The sample demo was deployed directly from its isolated static bundle to Vercel. The CLI confirmed workspace `mukulsbr-7031` uses the **Hobby** plan. Production deployment `dpl_ED4LB2ecKp3yGmhySyLbf7dej2Uo` reached `READY`, with the stable production alias above. Project: `filerang-demo` (`prj_xkgTgX4ODbECmdigmXHIau0z0ZWw`). The deployment contains the ten sample assets plus Vercel configuration; it does not depend on a ChatGPT Site, database, Gemini key, local server or personal files at runtime.

Anonymous verification: a new native Chrome Incognito window first displayed the Incognito welcome page. The production alias then loaded Demo v1.0 directly, with six sample inventory records and no authentication prompt. Selecting calibration.txt and its folder backup produced full note contents, the byte-identical result, comparison summary and confirmation controls without signing in. The isolated test window was closed afterward. The in-app browser was returned to the initial inventory at the new Vercel URL. This deployment's unique preview URL may still have standard Vercel authentication; share the stable production alias.

The first release used a direct static upload. Automatic production deployment now runs through `.github/workflows/demo-ci.yml`: a push to `main` runs the demo checks, builds the isolated static bundle, authenticates with Vercel's official OIDC action and publishes to the existing production alias. Develop pushes and pull requests only run checks. The native Vercel GitHub App connection remains unconfigured because Vercel's repository picker reports no installed GitHub application; automatic deployment is implemented by GitHub Actions instead.

The deployment trust policy `pol_365c7d68-aebe-4e5a-a061-c0d8dd1e4b4c` is limited to project `prj_xkgTgX4ODbECmdigmXHIau0z0ZWw`, repository `MukulRathG/FileRang` (ID `1477357967`), `refs/heads/main`, push events and this exact workflow file. It grants deployment write/project read permissions, using short-lived tokens without storing a personal token in GitHub. `/release.json` includes the workflow's source commit. Setup reference: https://vercel.com/docs/cli/oidc

Future manual updates can also use the existing CLI project link:

```powershell
# From the FileRang repository
npm run prepare:vercel
npm run test:demo
Set-Location artifacts/vercel-demo
npm.cmd exec --yes --package=vercel -- vercel deploy --prod --yes --scope mukulsbr-7031
```

Use the authenticated Windows account. If prompted, sign in with `npm.cmd exec --yes --package=vercel -- vercel login`. `prepare:vercel` retains the local project link and checks the bundle file allowlist. Credentials remain outside the deployment. The older ChatGPT-hosted Site has been left available; it is not needed for the Vercel URL to work.

Vercel Hobby is free within its usage limits and is for personal/non-commercial use. This deployment is not a paid Pro trial. Keeping the account/project active and within plan limits supports continued sharing, but no six-month availability guarantee is claimed. References: https://vercel.com/docs/plans/hobby and https://vercel.com/legal/terms

### Previous ChatGPT Sites deployment

Previous URL: https://filerang-prototype-20261216.reliableturtle128.chatgpt.site/

The existing Sites project was used as the quickest connected publishing route. Its project ID is `appgprj_6b220aef4bb88191a12dd63e5dc33893`; its static checkout is `../sites/filerang-demo`. The hosting API confirmed public access (policy revision 2) and successful deployment on 19 December 2026. Published source commit: `8537a269dfab30056b5c168d17a5ab4d067d6fca`. Saved version: `appgprj_6b220aef4bb88191a12dd63e5dc33893~appgver_a2217e821eb48191837fb51f274abc77`. Deployment: `appgdep_6b26cf75a7848191a8a6b64e7b680ef7`.

The deployed browser page showed Demo v1.0, six inventory items and the sample notice. The identical calibration pair was reviewed, confirmed and successfully removed through simulated cleanup. Reset restored the samples. The threshold pair displayed all three changed lines with cleanup disabled. The published guide loaded successfully. The browser was returned to the initial inventory for handoff. The local preview browser could not reach Windows localhost; live browser verification was used instead.

### Signed-out verification and hosting horizon — 19 December 2026

A new native Chrome Incognito window showed the Incognito welcome page before navigation. The public URL then loaded FileRang Demo v1.0 directly with no sign-in prompt, showing all six inventory records. Selecting Delete Downloads, calibration.txt and its folder backup produced the full source comparison and the byte-identical result without authentication. The test window was closed afterward. The hosting API independently reported active/public status, no disabling actor and no connected-app requirement. This verifies anonymous access at the time of testing, not every browser or future availability.

No six-month availability commitment or scheduled expiration was found in the reviewed hosting documentation or Site metadata. Current published rates say hosting is free through 31 January 2027, with above-allowance billing planned from 1 February 2027. A site without storage has zero monthly base credits, but traffic consumes allowance shared across the account's Sites. This demo has no database, uploaded-file store or custom domain. Future cost depends on account eligibility, aggregate traffic and provider policy. The Sites terms reserve the provider's right to disable sites; availability through 19 June 2027 cannot be guaranteed.

References checked:

- https://learn.chatgpt.com/docs/sites/usage-and-cost
- https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites
- https://openai.com/policies/chatgpt-sites-terms/ (section 5.2)

The repository also includes Vercel configuration. To deploy there later:

1. Push the intended reviewed source to your GitHub repository.
2. In Vercel, import the repository and select its FileRang root directory.
3. Use framework preset Other, build command `npm run build`, output directory `dist`.
4. Leave environment variables empty; this sample release needs no API key.
5. Deploy and open the assigned production URL in a signed-out browser.

The root `vercel.json` supplies the build settings and response headers. Vercel Hobby is for personal, non-commercial use; check the current plan if using this commercially. Provider reference: https://vercel.com/docs/plans/hobby

## Evidence

The pre-release baseline passed 61 automated application checks and three existing hosted-demo/guide checks. The updated demo release suite passes four checks, including the existing simulated user flow and a new isolated build/asset-graph check. These checks do not resolve the historical deferred accessibility, performance and cross-browser cases in `tests/results/FINAL-RESULTS.md`.
