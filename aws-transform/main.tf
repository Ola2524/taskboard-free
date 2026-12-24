variable "alb_certificate_arn" {
  type = string
}

variable "database_url" {
  type      = string
  sensitive = true
}

module "stack" {
  source              = "../terraform"
  alb_certificate_arn = var.alb_certificate_arn
  database_url        = var.database_url
}

output "alb_dns_name" {
  value = module.stack.alb_dns_name
}

output "ecr_repository_url" {
  value = module.stack.ecr_repository_url
}

output "ecs_service_name" {
  value = module.stack.ecs_service_name
}

output "ecs_cluster_name" {
  value = module.stack.ecs_cluster_name
}

output "secrets_manager_arn" {
  value = module.stack.secrets_manager_arn
}
