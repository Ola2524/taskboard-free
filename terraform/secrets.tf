# ---------------------------------------------------------------------------
# AWS Secrets Manager: DATABASE_URL for the backend (Neon PostgreSQL)
# The actual value is supplied at `terraform apply` time via:
#   -var 'database_url=postgresql://...'
# ---------------------------------------------------------------------------
variable "database_url" {
  description = "Neon PostgreSQL connection string (postgresql://user:pass@host:port/dbname)"
  type        = string
  sensitive   = true
}

resource "aws_secretsmanager_secret" "database_url" {
  name                    = "taskboard-free/database-url"
  description             = "PostgreSQL connection string for the taskboard-free backend"
  recovery_window_in_days = 7

  tags = {
    Name = "taskboard-free-database-url"
  }
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.database_url
}

# ---------------------------------------------------------------------------
# IAM policy: allow ECS tasks to read the DATABASE_URL secret
# ---------------------------------------------------------------------------
data "aws_iam_policy_document" "secrets_read" {
  statement {
    actions = [
      "secretsmanager:GetSecretValue",
    ]

    resources = [aws_secretsmanager_secret.database_url.arn]
  }
}

resource "aws_iam_policy" "secrets_read" {
  name        = "taskboard-free-secrets-read"
  description = "Allow ECS tasks to read the DATABASE_URL secret"
  policy      = data.aws_iam_policy_document.secrets_read.json
}
