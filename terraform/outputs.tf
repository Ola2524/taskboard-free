output "alb_dns_name" {
  description = "DNS name of the public application load balancer"
  value       = aws_lb.taskboard.dns_name
}

output "alb_url" {
  description = "HTTP URL of the application load balancer"
  value       = "http://${aws_lb.taskboard.dns_name}"
}

output "ecr_repository_url" {
  description = "URL of the backend ECR repository"
  value       = aws_ecr_repository.taskboard_backend.repository_url
}

output "ecs_service_name" {
  description = "Name of the backend ECS service"
  value       = aws_ecs_service.taskboard_backend.name
}

output "secret_arn" {
  description = "ARN of the backend Secrets Manager secret"
  value       = aws_secretsmanager_secret.taskboard_backend.arn
}
