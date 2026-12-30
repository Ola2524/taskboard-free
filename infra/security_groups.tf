resource "aws_security_group" "alb" {
  name        = "taskboard-alb-${var.environment}"
  description = "Allow inbound HTTP/HTTPS to ALB"
  vpc_id      = aws_vpc.taskboard.id

  ingress {
    description = "HTTP from anywhere"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS from anywhere"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow all outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "taskboard-alb-${var.environment}"
  }
}

resource "aws_security_group" "ecs_task" {
  name        = "taskboard-ecs-task-${var.environment}"
  description = "Allow inbound from ALB to ECS tasks"
  vpc_id      = aws_vpc.taskboard.id

  ingress {
    description     = "Backend port from ALB"
    from_port       = var.container_port
    to_port         = var.container_port
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  egress {
    description = "Allow all outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "taskboard-ecs-task-${var.environment}"
  }
}
