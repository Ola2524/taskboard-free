data "aws_iam_policy_document" "ecs_task_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ecs_task" {
  name               = "${var.project}-${var.environment}-ecs-task-role"
  assume_role_policy = data.aws_iam_policy_document.ecs_task_assume.json

  tags = {
    Name = "${var.project}-${var.environment}-ecs-task-role"
  }
}

resource "aws_iam_role_policy" "ecs_task_secrets" {
  role = aws_iam_role.ecs_task.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = [aws_secretsmanager_secret.database_url.arn]
    }]
  })
}

data "aws_iam_policy_document" "ecs_service_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ecs_service" {
  name               = "${var.project}-${var.environment}-ecs-service-role"
  assume_role_policy = data.aws_iam_policy_document.ecs_service_assume.json

  tags = {
    Name = "${var.project}-${var.environment}-ecs-service-role"
  }
}

resource "aws_iam_role_policy" "ecs_service_policy" {
  role = aws_iam_role.ecs_service.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "ecr:GetAuthorizationToken",
        "ecr:BatchCheckLayerAvailability",
        "ecr:GetDownloadUrlForLayer",
        "ecr:BatchGetImage",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:CreateLogGroup"
      ]
      Resource = [
        aws_ecr_repository.backend.arn,
        "${aws_ecr_repository.backend.arn}/*",
        "arn:aws:logs:*:*:log-group:/ecs/${var.project}/*"
      ]
    }]
  })
}

data "aws_iam_policy_document" "alb_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["elasticloadbalancing.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "alb" {
  name               = "${var.project}-${var.environment}-alb-role"
  assume_role_policy = data.aws_iam_policy_document.alb_assume.json

  tags = {
    Name = "${var.project}-${var.environment}-alb-role"
  }
}

resource "aws_iam_role_policy" "alb_policy" {
  role = aws_iam_role.alb.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "ec2:Describe*",
        "elasticloadbalancing:DeregisterTargets",
        "elasticloadbalancing:RegisterTargets",
        "elasticloadbalancing:SetWebAcl",
        "elasticloadbalancing:ModifyTargetGroup",
        "elasticloadbalancing:ModifyLoadBalancerAttributes",
        "elasticloadbalancing:Describe*"
      ]
      Resource = ["*"]
    }]
  })
}
