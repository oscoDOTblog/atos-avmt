# ADR 0016 — AWS hosting at avmt.atos.to

- **Status:** Proposed, 2026-12-22. The owner chose AWS, GitHub Actions, Cloudflare DNS and the host name.

## Context

V1 is one static HTTPS site at the origin root, with a route fallback (ARCHITECTURE §1.1, ADR 0004). atos.to already runs on S3 and CloudFront.

## Decisions

1. **Same shape as atos.to:** private S3 bucket, CloudFront, and a CloudFormation stack in `infra/aws/site.yml`.
2. **`main` is production.** `dev` stays the integration branch and deploys to avmt-dev.atos.to, from the same template and workflow. It has its own bucket, distribution and role, so it cannot change production.
3. **Least privilege.** GitHub uses OIDC, not stored keys. npm code runs in a job without AWS access. The deploy role can only write objects and refresh the cache.
4. **DNS is set once, from a developer machine.** A Cloudflare token in GitHub could change every atos.to record, for a record that does not change.
5. **Only Vite-hashed files are cached for good.** Audio, pictures and models keep their names when they change, so browsers revalidate them.

## Consequences

Old files stay in the bucket until someone removes them. See [DEPLOYMENT.md](../DEPLOYMENT.md).
