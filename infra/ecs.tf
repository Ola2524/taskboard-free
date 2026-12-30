resource "aws_cloudwatch_log_group" "ecs_backend" {
  name              = "/ecs/taskboard-backend-${var.environment}"
  retention_in_days = 30

  tags = {
    Name = "taskboard-backend-logs-${var.environment}"
  }
}

resource "aws_ecs_cluster" "taskboard" {
  name = "taskboard-${var.environment}"

  setting {
    name  = "containerInsights"
    value = "enabled"
  }

  tags = {
    Name = "taskboard-${var.environment}"
  }
}

resource "aws_ecs_task_definition" "taskboard_backend" {
  family                   = "taskboard-backend-${var.environment}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ecs_task_execution.arn

  container_definitions = jsonencode([
    {
      name  = "backend"
      image = "${aws_ecr_repository.taskboard_backend.repository_url}:${var.ghcr_image_tag}"

      portMappings = [
        {
          containerPort = 4000
          protocol      = "tcp"
        }
      ]

      environment = [
        {
          name  = "PORT"
          value = "4000"
        },
        {
          name  = "CORS_ORIGIN"
          value = "*"
        }
      ]

      secrets = [
        {
          name      = "DATABASE_URL"
          valueFrom = aws_secretsmanager_secret_version.database_url.arn
        }
      ]

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = "/ecs/taskboard-backend-${var.environment}"
          "awslogs-region"        = "us-east-1"
          "awslogs-stream-prefix" = "taskboard-backend"
        }
      }

      healthCheck = {
        command     = ["CMD-SHELL", "wget -qO- http://127.0.0.1:4000/health || exit 1"]
        interval    = 10
        timeout     = 3
        startPeriod = 15
        retries     = 5
      }
    }
  ])

  tags = {
    Name = "taskboard-backend-${var.environment}"
  }
}

resource "aws_ecs_service" "taskboard_backend" {
  name            = "taskboard-backend-${var.environment}"
  cluster         = aws_ecs_cluster.taskboard.id
  task_definition = aws_ecs_task_definition.taskboard_backend.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = [aws_subnet.public_a.id, aws_subnet.public_b.id]
    security_groups  = [aws_security_group.ecs_task.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.backend.arn
    container_name   = "backend"
    container_port   = var.container_port
  }

  depends_on = [aws_lb_listener.http]
}
