# Sentry

Errors, crashes and traces of every part of the project. The organization is `sentryOrg` in `project.json`; if it is not there, ask the owner and add it. Checked in the Sentry docs on 2026-12-22.

## 1. Projects

One per part, `<project>-<part>`: `web`, `admin`, `api`, `mcp`, `ios`, `android`, `macos`, `windows`. Create them with the Sentry connector (`create_project`) if you have it, else on the site or with the API. The DSN of a project is not a secret: put it in the code.

## 2. The token for uploads

Builds upload source maps and debug symbols with an organization token. It can only do that (`org:ci`). Make one per repository, named after it. Only a signed-in person can create it: Settings, Organization Tokens. If you have no signed-in browser, ask the owner for this one step. Sentry emails the owners about each new token.

```sh
gh secret set SENTRY_AUTH_TOKEN --env production # asks for the value; never put it in the command
```

The release workflows need it: `.github/release-ready.sh` stops a release where it is the only thing missing.

## 3. Web and admin

`pnpm add @sentry/nextjs`, then in the app:

```ts
// next.config.ts
import { withSentryConfig } from "@sentry/nextjs/config";

export default withSentryConfig(nextConfig, {
  org: "<sentryOrg>",
  project: "demo-web",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  telemetry: false,
  silent: !process.env.SENTRY_AUTH_TOKEN,
  // Without this a wrong or old token does not stop the release, and the errors in Sentry stay unreadable.
  errorHandler: (error) => {
    throw error;
  },
});
```

```ts
// src/lib/sentry.ts: the same settings in the browser and on the server
import type { ErrorEvent, ExhaustiveDataCollection } from "@sentry/nextjs";

/** Addresses without what follows "?" or "#": there may be a code for a new password. */
function cut<T>(value: T): T {
  if (typeof value === "string")
    return value.replace(
      /((?:https?:\/\/|^\/|\s\/)[^\s?#"']*)[?#][^\s"']*/g,
      "$1",
    ) as T;
  if (Array.isArray(value)) return value.map(cut) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, cut(v)]),
    ) as T;
  return value;
}

export const sentryOptions = {
  dsn: "https://...",
  enabled: process.env.NODE_ENV === "production",
  environment: "production",
  tracesSampleRate: 0.1,
  // Nothing personal. The SDK collects all of this by default. A new version that adds a category does not compile until we decide.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,
  // `urlQueryParams: false` is not enough: Next.js adds the full address to its own spans (seen with version 11.29.0).
  beforeSendSpan: <S extends { name: string; attributes?: object }>(
    span: S,
  ): S => ({ ...span, name: cut(span.name), attributes: cut(span.attributes) }),
  beforeSend: (event: ErrorEvent) => {
    event.request = cut(event.request);
    event.breadcrumbs = cut(event.breadcrumbs);
    event.transaction = cut(event.transaction);
    for (const e of event.exception?.values ?? []) e.value = cut(e.value);
    return event;
  },
};
```

```ts
// src/instrumentation-client.ts
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./lib/sentry";

Sentry.init(sentryOptions);
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
```

```ts
// src/instrumentation.ts
import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "./lib/sentry";

export const register = () => Sentry.init(sentryOptions);
export const onRequestError = Sentry.captureRequestError;
```

`src/app/global-error.tsx` calls `Sentry.captureException(error)` in an effect and shows our own error page. After sign-in call `Sentry.setUser({ id })`, with the id only, and after sign-out `Sentry.setUser(null)`.

Firebase builds the web, so it takes the token from Secret Manager, not from GitHub: `apphosting.yaml` from `whiskers site` names the secret `sentry-auth-token`, see [app-hosting.md](app-hosting.md). The workflow adds the release name `demo-web@1.2.0` as `SENTRY_RELEASE`.

## 4. API and MCP server

Both are in Go and use `github.com/getsentry/sentry-go` with its `http` middleware. The API receives passwords and tokens, so the settings matter most here. Once `DataCollection` is set, everything that is not named in it is collected, so name every category:

```go
off := &sentry.KeyValueCollectionBehavior{Mode: sentry.CollectionOff}
err := sentry.Init(sentry.ClientOptions{
	Dsn:              "https://…", // not a secret
	Environment:      "production",
	Release:          os.Getenv("SENTRY_RELEASE"), // demo-api@1.2.0
	EnableTracing:    true,
	TracesSampleRate: 0.1,
	DataCollection: &sentry.DataCollection{
		UserInfo:    sentry.Set(false),
		Cookies:     off,
		HTTPHeaders: &sentry.HeaderCollectionConfig{Request: off, Response: off},
		HTTPBodies:  []sentry.BodyType{},
		QueryParams: off,
	},
})
```

Start Sentry only in production. Call `sentry.Flush(2 * time.Second)` before the process ends. The `Dockerfile` puts `SENTRY_RELEASE` into the image. A Go program has the file names and lines in itself, so there is nothing to upload.

A service that is still in TypeScript uses `@sentry/nestjs` or `@sentry/node` with the same settings as the web, `httpBodies: []` among them, and uploads its source maps with `sentry-cli sourcemaps inject` and `upload`.

## 5. Apps

| App        | SDK                                         | What makes errors readable                        |
| ---------- | ------------------------------------------- | ------------------------------------------------- |
| iOS, macOS | `sentry-cocoa` by Swift Package Manager     | `sentry-cli debug-files upload` of the dSYM files |
| Android    | Gradle plugin `io.sentry.android.gradle`    | the plugin uploads the R8 mapping                 |
| Windows    | NuGet `Sentry`, `SentrySdk.Init` in `App()` | `sentry-cli debug-files upload` of the PDB files  |

- Start Sentry first, before other code, with `environment` `production`, traces 0.1, and only in release builds. The release is `demo-ios@1.2.0`.
- iOS and macOS: leave `sendDefaultPii` off, also `attachScreenshot`, `attachViewHierarchy` and Session Replay.
- Android and Windows: set each category of `dataCollection` (`ConfigureDataCollection` in .NET, version 7.1.0 or later) as in the web settings above. In .NET this call is still experimental and needs `<NoWarn>$(NoWarn);SENTRY0001</NoWarn>`.
- Windows with trimming or AOT: the automatic handler does not work, follow "Configure With Trimming" in https://docs.sentry.io/platforms/dotnet/guides/winui/.
- The privacy answers in App Store Connect and Google Play, and the privacy policy on the site, name crash data, performance data and analytics.

## 6. Check

Cause a test error in each part of the released version. In Sentry it must have our file names and lines, the right release, and no cookies, IP address, email, request body or query parameters. Look at the traces too, not only at the error. Then remove the test error.

## Google Analytics on Windows

There is no SDK. The app sends the event name, parameters and a random installation id to the API. The API sends them to `https://www.google-analytics.com/mp/collect` with the `measurement_id` of a separate web data stream "Windows", the installation id as `client_id`, and the `api_secret` from Secret Manager. Never put the `api_secret` in the app. Google made this protocol as an addition to its SDKs, so reports such as sessions and countries may be incomplete.
