resource "aws_secretsmanager_secret" "database_url" {
  name        = "${var.project}-${var.environment}-backend-database-url"
  description = "Neon PostgreSQL connection string for the taskboard backend"

  tags = {
    Name        = "${var.project}-${var.environment}-backend-database-url"
    Project     = var.project
    Environment = var.environment
  }
}

# Initial value only. Rotate via the Secrets Manager console or
# `aws secretsmanager rotate-secret --secret-id <name>`.
resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.database_url
}
