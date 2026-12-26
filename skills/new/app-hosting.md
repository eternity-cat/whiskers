# The web on Firebase App Hosting

Do this once for each web part, after the Google Cloud project exists and before the first tag. `$P` is the Google Cloud project id, `$REGION` the region, for example `europe-west4`. The project needs the Blaze plan.

The site (`web`), the web app (`app`) and the admin panel (`admin`) are three backends, each with its own `apphosting.yaml`, block in `firebase.json`, workflow and domain. The commands below are for the site.

`whiskers site` has already added `apphosting.yaml` (limits, variables, secrets) to the app and the backend to `firebase.json` in the root. A release tag starts `deploy-web.yml`: it uploads the source of this commit and Firebase builds it.

## 1. The backend

Create it without a link to GitHub. With a link, Firebase releases every push to `main` by itself, and the rule `release-by-tag` is broken.

```sh
gcloud services enable firebaseapphosting.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  run.googleapis.com secretmanager.googleapis.com --project "$P"
npx firebase-tools apphosting:backends:create --project "$P" --backend web --primary-region "$REGION" --root-dir apps/web --non-interactive
```

If a backend has a link to GitHub already, turn the automatic rollouts off in the Firebase console (App Hosting, the backend, Settings, Deployment) and check that a push to `main` starts nothing.

## 2. Rights of "Deploy Service Account"

```sh
SA="serviceAccount:deploy-service-account@$P.iam.gserviceaccount.com"
for role in roles/firebaseapphosting.admin roles/storage.objectAdmin roles/viewer; do
  gcloud projects add-iam-policy-binding "$P" --member "$SA" --role "$role" --condition=None --quiet
done
gcloud iam service-accounts add-iam-policy-binding "firebase-app-hosting-compute@$P.iam.gserviceaccount.com" \
  --project "$P" --member "$SA" --role roles/iam.serviceAccountUser
```

`firebase-app-hosting-compute` is the account the site runs under. Firebase makes it together with the first backend.

The source of each release goes to a bucket that the deploy account may not create. Make it now, one for all backends of a region, also when the backend existed before and was built from GitHub:

```sh
BUCKET="gs://firebaseapphosting-sources-$(gcloud projects describe "$P" --format 'value(projectNumber)')-$REGION"
echo '{"rule":[{"action":{"type":"Delete"},"condition":{"age":30}}]}' >lifecycle.json
gcloud storage buckets describe "$BUCKET" >/dev/null 2>&1 ||
  gcloud storage buckets create "$BUCKET" --project "$P" --location "$REGION" --uniform-bucket-level-access --public-access-prevention --lifecycle-file lifecycle.json
rm lifecycle.json
```

## 3. Secrets

A secret that `apphosting.yaml` names must exist before the first release, or the rollout fails:

```sh
npx firebase-tools apphosting:secrets:set sentry-auth-token --project "$P" # asks for the value
npx firebase-tools apphosting:secrets:grantaccess sentry-auth-token --backend web --project "$P"
```

## 4. Pictures and fonts

`whiskers site` adds `scripts/images.mjs`, `src/lib/image-loader.ts` and `src/lib/image-widths.json`. The script makes smaller WebP copies of everything in `public/images` before the build. Connect them:

1. Add `sharp` to `devDependencies` and put the script before both commands in `package.json`: `"dev": "node scripts/images.mjs && next dev"`, `"build": "node scripts/images.mjs && next build"`.
2. In `next.config.ts`:

   ```ts
   import widths from './src/lib/image-widths.json';

   images: { loader: 'custom', loaderFile: './src/lib/image-loader.ts', ...widths },
   ```

3. Show pictures with `next/image` and a true `sizes`. In `image-widths.json` leave only the widths the pages need.

Without a loader App Hosting switches the optimizer off and visitors get the full files. With `unoptimized: false` the server resizes each picture on the first visit: with 512 MiB it can run out of memory when a page has dozens of pictures.

Before the first release with new pictures ask the local production build for all of them at once, for example 40 at a time, and look at the memory of the process. After the release look at the errors in the log of the service.

Keep the font files next to the code and load them with `next/font/local`.

## 5. The first release and the domain

1. The first deploy is by hand, as the owner of the project, because the domain does not work yet and the workflow checks it: `npx firebase-tools deploy --only apphosting:web --project "$P"`.
2. Add the domain in the Firebase console (App Hosting, the backend, Settings, Domains) and put the records it shows into DNS. With Cloudflare keep them "DNS only".
3. When a live domain moves here, first compare the site on `https://web--$P.$REGION.hosted.app` with the old one, then ask the owner, then change DNS. Write down the old records: they are the way back.
4. If a build fails for a reason outside the code, for example a download, run the same release again: `gh run rerun <run> --failed`. It needs no new tag. The live version stays in place until a build succeeds.
