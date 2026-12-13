# frontend_site

Hosts one Angular app: a private S3 bucket behind a CloudFront distribution. Used twice per environment, for `app` and `admin`.

## What it creates

- **S3 bucket** named `name`: private, public access blocked, ACLs disabled, SSE-S3, HTTPS only. Only this distribution can read it, through origin access control.
- **CloudFront distribution**:
  - HTTPS only, HTTP/2 and HTTP/3, IPv6, compression, and AWS's managed security headers.
  - Hashed bundles use `Managed-CachingOptimized`. The paths in `no_cache_paths` (`index.html` and the service worker files) use `Managed-CachingDisabled`, so a deploy is visible at once and needs no invalidation of hashed files.
  - 403 and 404 return `/index.html` with status 200, so Angular routes such as `/client` work on refresh. The bucket is private, so S3 answers 403 for a missing key.
  - `PriceClass_200` by default, which includes edge locations in Africa.
- **Optional custom domain** (`domain_name` and `hosted_zone_id`): an ACM certificate in `us-east-1`, validated through Route 53, plus A and AAAA alias records. Without a domain the site is served on its `*.cloudfront.net` address.

## Usage

```hcl
module "app_site" {
  source = "../../modules/frontend_site"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  name = "handyman-dev-app"
}
```

## Inputs

| Name             | Description                                        | Default                                                                 |
| ---------------- | -------------------------------------------------- | ----------------------------------------------------------------------- |
| `name`           | Resource name and S3 bucket name (globally unique) | required                                                                |
| `domain_name`    | Custom domain, or null for the CloudFront address  | `null`                                                                  |
| `hosted_zone_id` | Route 53 zone for `domain_name`; required with it  | `null`                                                                  |
| `price_class`    | CloudFront price class                             | `PriceClass_200`                                                        |
| `no_cache_paths` | Paths never cached at the edge                     | `/index.html`, `/ngsw.json`, `/ngsw-worker.js`, `/manifest.webmanifest` |

## Outputs

| Name               | Description                                                                         |
| ------------------ | ----------------------------------------------------------------------------------- |
| `bucket_name`      | Bucket to upload the build to                                                       |
| `bucket_arn`       | Bucket ARN, for deploy permissions                                                  |
| `distribution_id`  | Distribution ID, for invalidations                                                  |
| `distribution_arn` | Distribution ARN, for deploy permissions                                            |
| `url`              | Address the site is served on (also its origin, for CORS and Cognito callback URLs) |

## Deploying a build

Upload with `infra/scripts/deploy-frontend.sh <env>` from the repository root. It syncs both apps with the right `Cache-Control` headers and invalidates the no-cache paths. From HAN-82 the pipeline does this on merge.
