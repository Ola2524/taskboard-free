# ---------------------------------------------------------------------------
# ECS cluster
# ---------------------------------------------------------------------------
resource "aws_ecs_cluster" "main" {
  name = "taskboard-free"

  setting {
    name  = "containerInsights"
    value = "enabled"
  }

  tags = {
    Name = "taskboard-free-ecs-cluster"
  }
}

# ---------------------------------------------------------------------------
# Task role: allows the container to read secrets and pull images
# ---------------------------------------------------------------------------
resource "aws_iam_role" "ecs_task" {
  name = "taskboard-free-ecs-task-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name = "taskboard-free-ecs-task-role"
  }
}

resource "aws_iam_role_policy_attachment" "ecs_task_ecr_pull" {
  role       = aws_iam_role.ecs_task.name
  policy_arn = aws_iam_policy.ecr_pull.arn
}

resource "aws_iam_role_policy_attachment" "ecs_task_secrets_read" {
  role       = aws_iam_role.ecs_task.name
  policy_arn = aws_iam_policy.secrets_read.arn
}

# ---------------------------------------------------------------------------
# Execution role: allows ECS agent to pull images and log to CloudWatch
# ---------------------------------------------------------------------------
resource "aws_iam_role" "ecs_execution" {
  name = "taskboard-free-ecs-execution-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name = "taskboard-free-ecs-execution-role"
  }
}

resource "aws_iam_role_policy_attachment" "ecs_execution_managed" {
  role       = aws_iam_role.ecs_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# ---------------------------------------------------------------------------
# CloudWatch log group for the backend container
# ---------------------------------------------------------------------------
resource "aws_cloudwatch_log_group" "backend" {
  name              = "/ecs/taskboard-free/backend"
  retention_in_days = 30

  tags = {
    Name = "taskboard-free-backend-logs"
  }
}
