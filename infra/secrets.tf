resource "aws_secretsmanager_secret" "database_url" {
  name        = "taskboard/${var.environment}/database-url"
  description = "PostgreSQL connection string for taskboard backend (external managed service)"

  tags = {
    Name = "taskboard-database-url-${var.environment}"
  }
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.database_url
}
