# The GitHub environment `production`

Do this once, after the repository and the Google Cloud project exist and before the first tag. `$P` is the Google Cloud project id, `$REGION` the region of Cloud Run and App Hosting.

## 1. The environment

Only release tags get in, and nobody has to approve:

```sh
echo '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}' |
  gh api -X PUT 'repos/{owner}/{repo}/environments/production' --input - --silent
gh api -X POST 'repos/{owner}/{repo}/environments/production/deployment-branch-policies' -f 'name=v[0-9]*.[0-9]*.[0-9]*' -f type=tag --silent
gh api -X PUT 'repos/{owner}/{repo}/actions/permissions/workflow' -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
```

In a private repository this needs GitHub Pro or Team. If GitHub refuses, tell the owner: do not move the secrets to the repository settings instead.

## 2. Sign in to Google Cloud without a key

The provider accepts only this repository and only this environment. The id of the repository does not change when it is renamed, and nobody else can get it.

```sh
REPO_ID=$(gh api 'repos/{owner}/{repo}' --jq .id)
N=$(gcloud projects describe "$P" --format='value(projectNumber)')
gcloud iam workload-identity-pools create github --project "$P" --location global --display-name GitHub
gcloud iam workload-identity-pools providers create-oidc github --project "$P" --location global \
  --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping 'google.subject=assertion.sub,attribute.repository_id=assertion.repository_id' \
  --attribute-condition "assertion.repository_id == '$REPO_ID' && assertion.environment == 'production'"
gcloud iam service-accounts add-iam-policy-binding "deploy-service-account@$P.iam.gserviceaccount.com" --project "$P" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"
```

If the Android app is uploaded from GitHub Actions, give `play-console-service-account` the same binding.

## 3. Variables and secrets

```sh
gh variable set GCP_PROJECT_ID --env production --body "$P"
gh variable set GCP_WIF_PROVIDER --env production --body "projects/$N/locations/global/workloadIdentityPools/github/providers/github"
gh variable set GCP_DEPLOY_SA --env production --body "deploy-service-account@$P.iam.gserviceaccount.com"
gcloud artifacts repositories create images --project "$P" --location "$REGION" --repository-format docker
gh variable set GCP_REGION --env production --body "$REGION"
gh variable set GCP_ARTIFACT_REPO --env production --body images
```

`SENTRY_AUTH_TOKEN` is a secret too, see [sentry.md](sentry.md). Signing keys of the apps are secrets: `gh secret set NAME --env production < file`. Never put the value in the command itself.

After each `gh secret set` or `gh variable set` a hook checks that the repository settings are empty and that only tags get in.
