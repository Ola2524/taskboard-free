variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Prefix for all AWS resources"
  type        = string
  default     = "taskboard"
}

variable "cors_origin" {
  description = "Comma-separated CORS origins for the backend"
  type        = string
  default     = "https://your-frontend.vercel.app"
}
