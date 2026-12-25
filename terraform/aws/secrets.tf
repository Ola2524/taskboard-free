resource "aws_secretsmanager_secret" "database_url" {
  name                    = "${var.project}-${var.environment}-database-url"
  description             = "Neon PostgreSQL connection string for taskboard backend"
  recovery_window_in_days = 7

  tags = {
    Name = "${var.project}-${var.environment}-database-url"
  }
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.neon_database_url
}
