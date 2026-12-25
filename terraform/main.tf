terraform {
  required_version = ">= 1.5.0"
}

provider "aws" {
  region = "us-east-1"
}

variable "github_repository" {
  type        = string
  description = "GitHub repository (owner/name) for the backend container image"
}

variable "cors_origin" {
  type        = string
  description = "Allowed CORS origin for the backend"
}

variable "database_url" {
  type        = string
  sensitive   = true
  description = "PostgreSQL connection string stored in Secrets Manager"
}

data "aws_vpc" "default" {
  default = true
}

data "aws_caller_identity" "current" {}

resource "aws_secretsmanager_secret" "database_url" {
  name = "taskboard-database-url"

  tags = {
    Name = "taskboard-database-url"
  }
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.database_url
}

resource "aws_cloudwatch_log_group" "taskboard" {
  name              = "/ecs/taskboard-backend"
  retention_in_days = 14
}

data "aws_subnets" "public" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }

  filter {
    name   = "map-public-ip-on-launch"
    values = ["true"]
  }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = data.aws_vpc.default.id

  tags = {
    Name = "taskboard-igw"
  }
}

resource "aws_route_table" "public" {
  vpc_id = data.aws_vpc.default.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = {
    Name = "taskboard-public-rt"
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = data.aws_subnets.public.ids[0]
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "public_2" {
  subnet_id      = data.aws_subnets.public.ids[1]
  route_table_id = aws_route_table.public.id
}
