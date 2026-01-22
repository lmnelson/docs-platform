output "vpc_id" {
  description = "VPC ID"
  value       = aws_vpc.main.id
}

output "rds_endpoint" {
  description = "RDS endpoint"
  value       = aws_db_instance.main.address
}

output "rds_port" {
  description = "RDS port"
  value       = aws_db_instance.main.port
}

output "database_url" {
  description = "Database connection URL (sensitive)"
  value       = local.database_url
  sensitive   = true
}

output "db_secret_arn" {
  description = "ARN of the database password secret"
  value       = aws_secretsmanager_secret.db_password.arn
}

output "assets_bucket" {
  description = "Assets S3 bucket name"
  value       = aws_s3_bucket.assets.id
}

output "assets_cdn_domain" {
  description = "Assets CloudFront domain name"
  value       = aws_cloudfront_distribution.assets.domain_name
}

output "lambda_role_arn" {
  description = "Lambda execution role ARN"
  value       = aws_iam_role.lambda.arn
}

output "certificate_arn" {
  description = "ACM certificate ARN"
  value       = aws_acm_certificate.main.arn
}

output "private_subnet_ids" {
  description = "Private subnet IDs for Lambda"
  value       = [aws_subnet.private_a.id, aws_subnet.private_b.id]
}

output "security_group_lambda_id" {
  description = "Lambda security group ID"
  value       = aws_security_group.lambda.id
}

# Environment variables for the application
output "app_environment_variables" {
  description = "Environment variables for the Next.js application"
  value = {
    DATABASE_URL             = local.database_url
    AWS_REGION              = var.aws_region
    AWS_S3_BUCKET_PREFIX    = var.project_name
    AWS_SECRETS_PREFIX      = var.project_name
    AWS_BEDROCK_MODEL_ID    = var.bedrock_model_id
    NEXTAUTH_SECRET         = var.nextauth_secret
    NEXT_PUBLIC_APP_URL     = "https://app.${var.domain_name}"
    NEXT_PUBLIC_DOCS_DOMAIN = "${var.docs_subdomain}.${var.domain_name}"
  }
  sensitive = true
}
