# Data sources for the existing Secrets Manager secret holding DATABASE_URL.
# The secret value is never read into Terraform state here; only the secret
# metadata (id/arn) is referenced, e.g. by the ECS task definition.

data "aws_secretsmanager_secret" "database_url" {
  name = var.secrets_manager_database_url_secret_name
}

data "aws_secretsmanager_secret_version" "database_url" {
  secret_id = data.aws_secretsmanager_secret.database_url.id
}
