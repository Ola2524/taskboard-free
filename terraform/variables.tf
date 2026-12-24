variable "aws_region" {
  type        = string
  description = "AWS region to deploy resources into."
  default     = "us-east-1"
}

variable "project" {
  type        = string
  description = "Project name used for resource naming and tagging."
  default     = "taskboard"
}

variable "environment" {
  type        = string
  description = "Environment name (dev, staging, prod)."
  default     = "prod"
}

variable "vpc_cidr" {
  type        = string
  description = "CIDR block for the VPC."
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  type        = list(string)
  description = "CIDR blocks for the public subnets."
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "container_port" {
  type        = number
  description = "Port the backend container listens on."
  default     = 4000
}

variable "task_cpu" {
  type        = number
  description = "CPU units for the ECS task."
  default     = 256
}

variable "task_memory" {
  type        = number
  description = "Memory (MiB) for the ECS task."
  default     = 512
}

variable "task_count" {
  type        = number
  description = "Desired number of ECS tasks."
  default     = 1
}

variable "image_tag" {
  type        = string
  description = "Image tag to deploy from the ECR repository."
  default     = "latest"
}

variable "ecr_image_uri" {
  type        = string
  description = "Full URI of the backend container image in ECR."
}

variable "database_url" {
  type        = string
  description = "PostgreSQL connection string for the backend."
  sensitive   = true
}

variable "cors_origin" {
  type        = string
  description = "Allowed CORS origin for the backend API."
}

variable "alb_target_group_health_check_path" {
  type        = string
  description = "Health check path for the ALB target group."
  default     = "/health"
}

variable "alb_target_group_health_check_port" {
  type        = string
  description = "Health check port for the ALB target group."
  default     = "4000"
}
