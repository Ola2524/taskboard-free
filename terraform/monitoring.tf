resource "aws_cloudwatch_log_group" "taskboard" {
  name              = "/ecs/taskboard-backend"
  retention_in_days = 30
}

resource "aws_secretsmanager_secret" "database_url" {
  name        = "taskboard-database-url"
  description = "Database URL for taskboard backend"

  tags = {
    Name = "taskboard-database-url"
  }
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.database_url
}
