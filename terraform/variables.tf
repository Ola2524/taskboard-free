variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "ssh_cidr" {
  description = "CIDR allowed to SSH into backend (restrict in production)"
  type        = string
  default     = "0.0.0.0/0"
}

variable "environment" {
  description = "Deployment environment name"
  type        = string
  default     = "dev"
}

variable "backend_image" {
  description = "Backend container image"
  type        = string
  default     = "ghcr.io/ola2524/taskboard-backend:latest"
}

variable "database_url" {
  description = "Postgres connection string for the backend"
  type        = string
  sensitive   = true
  default     = ""
}

variable "cors_origin" {
  description = "Allowed CORS origin for the backend"
  type        = string
  default     = "*"
}

variable "fargate_cpu" {
  description = "Fargate task CPU units"
  type        = number
  default     = 256
}

variable "fargate_memory" {
  description = "Fargate task memory (MiB)"
  type        = number
  default     = 512
}

variable "desired_count" {
  description = "Desired number of backend tasks"
  type        = number
  default     = 1
}

variable "tf_state_bucket" {
  description = "S3 bucket name for Terraform state"
  type        = string
  default     = ""
}

variable "tf_state_lock_table" {
  description = "DynamoDB table name for Terraform state locking"
  type        = string
  default     = ""
}
