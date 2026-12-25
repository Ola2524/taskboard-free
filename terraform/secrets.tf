resource "aws_secretsmanager_secret" "taskboard_backend" {
  name        = var.secret_name
  description = "Backend environment variables (DATABASE_URL for Neon Postgres)"
}

resource "aws_secretsmanager_secret_version" "taskboard_backend" {
  secret_id = aws_secretsmanager_secret.taskboard_backend.id
  secret_string = jsonencode({
    DATABASE_URL = var.database_url
  })
}
