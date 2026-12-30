variable "aws_region" {
  description = "AWS region to deploy resources into."
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (dev, staging, prod) used in resource tags and names."
  type        = string
  default     = "dev"
}

variable "vpc_cidr" {
  description = "CIDR block for the taskboard VPC."
  type        = string
  default     = "10.0.0.0/16"
}

variable "container_port" {
  description = "Port the backend container listens on."
  type        = number
  default     = 4000
}

variable "ghcr_owner" {
  description = "GitHub container registry owner (image namespace)."
  type        = string
  default     = "ola2524"
}

variable "ghcr_image" {
  description = "Backend image name in GHCR."
  type        = string
  default     = "taskboard-backend"
}

variable "ghcr_image_tag" {
  description = "Backend image tag to deploy."
  type        = string
  default     = "latest"
}

variable "database_url" {
  description = "PostgreSQL connection string for the backend."
  type        = string
  sensitive   = true
}

variable "cors_origin" {
  description = "Allowed CORS origin for the backend API."
  type        = string
  default     = "*"
}
