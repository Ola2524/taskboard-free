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
