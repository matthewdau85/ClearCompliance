output "distribution_id" {
  description = "CloudFront distribution ID"
  value       = aws_cloudfront_distribution.webapp.id
}

output "distribution_domain_name" {
  description = "CloudFront distribution domain name"
  value       = aws_cloudfront_distribution.webapp.domain_name
}

output "distribution_hosted_zone_id" {
  description = "CloudFront distribution hosted zone ID (for Route 53 alias)"
  value       = aws_cloudfront_distribution.webapp.hosted_zone_id
}

output "s3_bucket_name" {
  description = "S3 bucket name"
  value       = aws_s3_bucket.webapp.id
}

output "s3_bucket_arn" {
  description = "S3 bucket ARN"
  value       = aws_s3_bucket.webapp.arn
}
