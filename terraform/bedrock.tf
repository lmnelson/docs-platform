# Bedrock model access is configured through the Lambda IAM policy in lambda.tf
# This file contains additional Bedrock-related configurations

# For production, you may want to:
# 1. Enable model invocation logging
# 2. Set up custom model endpoints
# 3. Configure throughput provisioning for high-volume use cases

# CloudWatch log group for Bedrock invocation logging
resource "aws_cloudwatch_log_group" "bedrock" {
  name              = "/aws/bedrock/${var.project_name}"
  retention_in_days = 30
}

# IAM policy for Bedrock logging
resource "aws_iam_role_policy" "bedrock_logging" {
  name = "${var.project_name}-bedrock-logging"
  role = aws_iam_role.lambda.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "${aws_cloudwatch_log_group.bedrock.arn}:*"
      }
    ]
  })
}

# Note: AWS Bedrock model access needs to be enabled in the AWS Console
# Go to Amazon Bedrock -> Model access -> Request access to Claude models
# This is a one-time manual setup per AWS account/region
