# ---------------------------------------------------------------------------
# ECR repository for the backend container image
# ---------------------------------------------------------------------------
resource "aws_ecr_repository" "backend" {
  name                 = "taskboard-free-backend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = {
    Name = "taskboard-free-backend-ecr"
  }
}

# ---------------------------------------------------------------------------
# IAM policy: allow ECS tasks to pull images from ECR
# ---------------------------------------------------------------------------
data "aws_iam_policy_document" "ecr_pull" {
  statement {
    actions = [
      "ecr:GetAuthorizationToken",
      "ecr:BatchCheckLayerAvailability",
      "ecr:GetDownloadUrlForLayer",
      "ecr:BatchGetImage",
    ]

    resources = ["*"]
  }
}

resource "aws_iam_policy" "ecr_pull" {
  name        = "taskboard-free-ecr-pull"
  description = "Allow ECS tasks to pull images from the taskboard-free ECR repository"
  policy      = data.aws_iam_policy_document.ecr_pull.json
}
