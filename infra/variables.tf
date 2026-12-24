variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "project" {
  description = "Project name used as a prefix for all resources"
  type        = string
  default     = "taskboard"
}

variable "environment" {
  description = "Environment name (e.g. prod, staging)"
  type        = string
  default     = "prod"
}

variable "container_image" {
  description = "Container image for the backend (ECR or GHCR)"
  type        = string
  default     = "ghcr.io/ola2524/taskboard-backend:latest"
}

variable "container_port" {
  description = "Port the backend container listens on"
  type        = number
  default     = 4000
}

variable "desired_count" {
  description = "Number of ECS tasks to run"
  type        = number
  default     = 1
}

variable "secrets_manager_database_url_secret_name" {
  description = "Name of the existing AWS Secrets Manager secret holding the Neon DATABASE_URL"
  type        = string
  default     = "taskboard/database-url"
}

variable "frontend_url" {
  description = "Public URL of the frontend, used for CORS_ORIGIN"
  type        = string
  default     = "https://taskboard.vercel.app"
}
