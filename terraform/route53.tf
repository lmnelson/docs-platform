# Route53 hosted zone (assumes domain is already registered)
data "aws_route53_zone" "main" {
  name         = var.domain_name
  private_zone = false
}

# ACM certificate for main domain
resource "aws_acm_certificate" "main" {
  provider          = aws.us_east_1
  domain_name       = var.domain_name
  subject_alternative_names = [
    "*.${var.domain_name}",
    "*.${var.docs_subdomain}.${var.domain_name}"
  ]
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }

  tags = {
    Name = "${var.project_name}-cert"
  }
}

# DNS validation records
resource "aws_route53_record" "cert_validation" {
  for_each = {
    for dvo in aws_acm_certificate.main.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  allow_overwrite = true
  name            = each.value.name
  records         = [each.value.record]
  ttl             = 60
  type            = each.value.type
  zone_id         = data.aws_route53_zone.main.zone_id
}

# Certificate validation
resource "aws_acm_certificate_validation" "main" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.main.arn
  validation_record_fqdns = [for record in aws_route53_record.cert_validation : record.fqdn]
}

# A record for main app (app.yourdomain.com)
# This would point to your Next.js deployment (Amplify, Vercel, or custom)
# Uncomment and configure based on your deployment strategy

# resource "aws_route53_record" "app" {
#   zone_id = data.aws_route53_zone.main.zone_id
#   name    = "app.${var.domain_name}"
#   type    = "A"
#
#   alias {
#     name                   = aws_cloudfront_distribution.app.domain_name
#     zone_id                = aws_cloudfront_distribution.app.hosted_zone_id
#     evaluate_target_health = false
#   }
# }

# Wildcard CNAME for documentation subdomains
# Points to the documentation CloudFront distribution
# resource "aws_route53_record" "docs_wildcard" {
#   zone_id = data.aws_route53_zone.main.zone_id
#   name    = "*.${var.docs_subdomain}.${var.domain_name}"
#   type    = "CNAME"
#   ttl     = 300
#   records = [aws_cloudfront_distribution.docs.domain_name]
# }
