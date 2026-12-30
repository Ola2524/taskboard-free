output "vpc_id" {
  description = "ID of the taskboard VPC."
  value       = aws_vpc.taskboard.id
}

output "public_subnet_ids" {
  description = "IDs of the public subnets."
  value       = [aws_subnet.public_a.id, aws_subnet.public_b.id]
}

output "environment" {
  description = "Environment name in use."
  value       = var.environment
}

output "alb_dns_name" {
  value       = aws_lb.taskboard.dns_name
  description = "DNS name of the Application Load Balancer"
}

output "alb_url" {
  value       = "http://${aws_lb.taskboard.dns_name}"
  description = "URL of the deployed backend"
}

output "ecs_cluster_name" {
  value       = aws_ecs_cluster.taskboard.name
  description = "Name of the ECS cluster"
}

output "ecs_service_name" {
  value       = aws_ecs_service.taskboard_backend.name
  description = "Name of the ECS service"
}

output "ecr_repository_url" {
  value       = aws_ecr_repository.taskboard_backend.repository_url
  description = "URL of the ECR repository for the backend image"
}

output "task_definition_arn" {
  value       = aws_ecs_task_definition.taskboard_backend.arn
  description = "ARN of the ECS task definition"
}
