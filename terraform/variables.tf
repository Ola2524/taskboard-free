variable "aws_region" {
  description = "AWS region to deploy resources into"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project name used as a prefix for resource naming"
  type        = string
  default     = "taskboard"
}

variable "container_image" {
  description = "Container image for the backend ECS task"
  type        = string
  default     = "ghcr.io/Ola2524/taskboard-backend:latest"
}

variable "container_port" {
  description = "Port the backend container listens on"
  type        = number
  default     = 4000
}

variable "desired_count" {
  description = "Desired number of ECS service tasks"
  type        = number
  default     = 1
}

variable "cpu" {
  description = "CPU units for the ECS task"
  type        = number
  default     = 256
}

variable "memory" {
  description = "Memory (MiB) for the ECS task"
  type        = number
  default     = 512
}

variable "secrets_manager_database_url" {
  description = "ARN of the AWS Secrets Manager secret containing DATABASE_URL"
  type        = string
}

variable "secrets_manager_cors_origin" {
  description = "ARN of the AWS Secrets Manager secret containing CORS_ORIGIN"
  type        = string
}
