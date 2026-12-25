variable "project" {
  description = "Project name used for resource tagging and naming"
  type        = string
  default     = "taskboard"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "CIDR blocks for public subnets"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "neon_database_url" {
  description = "Connection string for the Neon PostgreSQL database"
  type        = string
  sensitive   = true
}

variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "container_port" {
  description = "Port the backend container listens on"
  type        = number
  default     = 4000
}

variable "task_cpu" {
  description = "CPU units for the backend ECS task"
  type        = number
  default     = 256
}

variable "task_memory" {
  description = "Memory (MiB) for the backend ECS task"
  type        = number
  default     = 512
}

variable "ecr_image_tag" {
  description = "Image tag to deploy from the backend ECR repository"
  type        = string
  default     = "latest"
}

variable "cors_origin" {
  description = "Allowed CORS origin for the backend API"
  type        = string
  default     = "*"
}

variable "task_count" {
  description = "Desired count of backend ECS tasks"
  type        = number
  default     = 1
}
