output "alb_dns_name" {
  value = aws_lb.taskboard.dns_name
}

output "ecr_repository_url" {
  value = aws_ecr_repository.taskboard.repository_url
}
