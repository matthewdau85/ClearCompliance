variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-southeast-2" # Sydney
}

variable "vpc_cidr" {
  description = "VPC CIDR block"
  type        = string
  default     = "10.1.0.0/16" # Different from production (10.0.0.0/16)
}

variable "image_tag" {
  description = "Docker image tag to deploy"
  type        = string
  default     = "latest"
}

variable "certificate_arn" {
  description = "ACM certificate ARN for ALB HTTPS (empty for HTTP-only)"
  type        = string
  default     = ""
}

variable "cloudfront_certificate_arn" {
  description = "ACM certificate ARN for CloudFront (must be in us-east-1)"
  type        = string
  default     = ""
}

variable "cors_origin" {
  description = "CORS origin for the API"
  type        = string
  default     = "true"
}

variable "webapp_domain_names" {
  description = "Domain names for CloudFront distribution"
  type        = list(string)
  default     = []
}
