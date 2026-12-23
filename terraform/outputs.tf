output "alb_dns_name" {
  description = "DNS name of the public ALB"
  value       = aws_lb.this.dns_name
}

output "alb_zone_id" {
  description = "Route 53 zone ID of the ALB"
  value       = aws_lb.this.zone_id
}

output "ecs_cluster_name" {
  description = "Name of the ECS cluster"
  value       = aws_ecs_cluster.this.name
}

output "ecr_repository_url" {
  description = "URL of the backend ECR repository"
  value       = aws_ecr_repository.backend.repository_url
}

output "database_secret_arn" {
  description = "ARN of the DATABASE_URL Secrets Manager secret"
  value       = aws_secretsmanager_secret.database_url.arn
}
