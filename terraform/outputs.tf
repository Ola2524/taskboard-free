output "alb_dns_name" {
  description = "DNS name of the public application load balancer"
  value       = aws_lb.web.dns_name
}

output "ecr_repository_url" {
  description = "URL of the ECR repository for the backend image"
  value       = aws_ecr_repository.backend.repository_url
}

output "ecs_service_name" {
  description = "Name of the ECS service running the backend"
  value       = aws_ecs_service.backend.name
}

output "vpc_id" {
  description = "ID of the VPC hosting the application"
  value       = aws_vpc.main.id
}
