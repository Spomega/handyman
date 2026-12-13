variable "name" {
  description = "Name for the site's resources, for example handyman-dev-app. Also the S3 bucket name, so it must be globally unique."
  type        = string
}

variable "domain_name" {
  description = "Custom domain for the site, for example app.handyman.example. Null serves the site on its *.cloudfront.net address."
  type        = string
  default     = null
}

variable "hosted_zone_id" {
  description = "Route 53 hosted zone for domain_name. Required when domain_name is set."
  type        = string
  default     = null

  validation {
    condition     = var.domain_name == null || var.hosted_zone_id != null
    error_message = "hosted_zone_id is required when domain_name is set."
  }
}

variable "price_class" {
  description = "CloudFront price class. PriceClass_200 includes edge locations in Africa."
  type        = string
  default     = "PriceClass_200"
}

variable "no_cache_paths" {
  description = "Paths that must never be cached at the edge, so a deploy is visible at once: the entry page and the service worker files."
  type        = list(string)
  default     = ["/index.html", "/ngsw.json", "/ngsw-worker.js", "/manifest.webmanifest"]
}
