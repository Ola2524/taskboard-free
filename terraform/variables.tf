variable "aws_region" {
  description = "AWS region to deploy resources into"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "taskboard"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "container_image" {
  description = "Container image for the Fargate task"
  type        = string
  default     = "ghcr.io/ola2524/taskboard-free:latest"
}

variable "container_port" {
  description = "Port the container listens on"
  type        = number
  default     = 4000
}

variable "database_url" {
  description = "Database connection string"
  type        = string
  default     = ""
  sensitive   = true
}

variable "cors_origin" {
  description = "Allowed CORS origin"
  type        = string
  default     = "https://taskboard.vercel.app"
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

variable "fargate_task_cpu" {
  description = "CPU units for the Fargate task"
  type        = number
  default     = 256
}

variable "fargate_task_memory" {
  description = "Memory (MiB) for the Fargate task"
  type        = number
  default     = 512
}

variable "fargate_desired_count" {
  description = "Desired count of Fargate tasks"
  type        = number
  default     = 1
}
