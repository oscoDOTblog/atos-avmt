# Deployment

| Site | Branch | Workflow | Stack |
| --- | --- | --- | --- |
| Production, https://avmt.atos.to | `main` | [`deploy-aws.yml`](../.github/workflows/deploy-aws.yml) | `atos-avmt` |
| Dev, https://avmt-dev.atos.to | `dev` | [`deploy-aws-dev.yml`](../.github/workflows/deploy-aws-dev.yml) | `atos-avmt-dev` |

A push to either branch deploys its site. Both workflows call [`deploy-site.yml`](../.github/workflows/deploy-site.yml):

1. **build** runs `npm run check` and the E2E suite, then keeps the tested `dist/`. It has no AWS access.
2. **deploy** uploads that `dist/` to a private S3 bucket, refreshes CloudFront and compares every served file with the build.

Merge `dev` into `main` to release. The dev site is public, and learning progress is separate on each site because browsers store it per origin.

## Permissions

There are no stored AWS keys. GitHub Actions gets short-lived credentials through OIDC for one role per site, defined in [`infra/aws/site.yml`](../infra/aws/site.yml):

| Allowed | On |
| --- | --- |
| `s3:PutObject` | objects in this site's bucket |
| `cloudfront:CreateInvalidation`, `cloudfront:GetInvalidation` | this site's distribution |

Only the site's own branch of this repository can assume its role, so `dev` cannot deploy to production. GitHub has no Cloudflare access: the DNS record never changes between deploys.

## Setup

Needed once per site, or to rebuild from scratch. Use an AWS admin session in the account that has the GitHub OIDC provider (`token.actions.githubusercontent.com`).

1. Create or update the stack. The certificate must be issued in `us-east-1` and cover the host name; the account's `*.atos.to` certificate does.

   ```sh
   aws cloudformation deploy --region us-east-2 --stack-name atos-avmt \
     --template-file infra/aws/site.yml --capabilities CAPABILITY_IAM \
     --parameter-overrides CertificateArn=<certificate-arn>
   ```

   For dev:

   ```sh
   aws cloudformation deploy --region us-east-2 --stack-name atos-avmt-dev \
     --template-file infra/aws/site.yml --capabilities CAPABILITY_IAM \
     --parameter-overrides CertificateArn=<certificate-arn> \
       DomainName=avmt-dev.atos.to GitHubBranch=dev
   ```

2. Set these GitHub Actions repository **variables** (they are not secrets):

   | Production | Dev | Value |
   | --- | --- | --- |
   | `AWS_REGION` | `AWS_REGION` (shared) | `us-east-2` |
   | `AWS_SITE_BUCKET` | `AWS_DEV_SITE_BUCKET` | stack output `BucketName` |
   | `AWS_CLOUDFRONT_DISTRIBUTION_ID` | `AWS_DEV_CLOUDFRONT_DISTRIBUTION_ID` | stack output `DistributionId` |
   | `AWS_CLOUDFRONT_DOMAIN` | `AWS_DEV_CLOUDFRONT_DOMAIN` | stack output `DistributionDomain` |
   | `AWS_DEPLOY_ROLE_ARN` | `AWS_DEV_DEPLOY_ROLE_ARN` | stack output `DeployRoleArn` |

3. Create the DNS record with the [Cloudflare CLI](https://developers.cloudflare.com/cf) (`cf auth login` first). For dev, the name is `avmt-dev`. `proxied` stays off, so that CloudFront terminates TLS and Cloudflare does not cache a second copy.

   ```sh
   cf dns records create --zone atos.to \
     --body '{"type":"CNAME","name":"avmt","content":"<DistributionDomain>","proxied":false,"ttl":1}'
   ```

## Caching

| Files | Browser | CloudFront |
| --- | --- | --- |
| Directly in `assets/` (hashed by Vite) | one year, immutable | one year |
| `index.html`, `sw.js` | always revalidate | always revalidate |
| Everything else, including `assets/audio`, `assets/models` | always revalidate | until the next deploy |

Do not put unhashed files directly in `public/assets/`; use a subfolder. Old files are never deleted, so open pages keep working after a deploy.

## Troubleshooting

- `Not authorized to perform sts:AssumeRoleWithWebIdentity`: the run is not on the site's branch, or `GitHubSubjectPrefix` in the stack differs from `gh api repos/oscoDOTblog/atos-avmt/actions/oidc/customization/sub`.
- To roll back, revert the commit on the site's branch.
