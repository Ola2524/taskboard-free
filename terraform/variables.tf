variable "aws_region" {
  type        = string
  description = "AWS region to deploy resources into."
  default     = "us-east-1"
}

variable "project_name" {
  type        = string
  description = "Project name used for resource naming."
  default     = "taskboard"
}

variable "environment" {
  type        = string
  description = "Deployment environment (dev, staging, prod)."
  default     = "dev"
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
  description = "Port the application container listens on."
  default     = 4000
}

variable "desired_count" {
  type        = number
  description = "Desired number of service tasks."
  default     = 1
}

variable "task_cpu" {
  type        = number
  description = "CPU units allocated to each task."
  default     = 256
}

variable "task_memory" {
  type        = number
  description = "Memory (MiB) allocated to each task."
  default     = 512
}

variable "ecr_image_tag" {
  type        = string
  description = "ECR image tag to deploy."
  default     = "latest"
}

variable "secret_name" {
  type        = string
  description = "Name of the Secrets Manager secret holding backend environment variables."
  default     = "taskboard/backend-env"
}

variable "allowed_cidr_blocks" {
  type        = list(string)
  description = "CIDR blocks allowed to reach the load balancer."
  default     = ["0.0.0.0/0"]
}

variable "database_url" {
  type        = string
  description = "Neon PostgreSQL connection string (DATABASE_URL)"
  sensitive   = true
}
