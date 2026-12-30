resource "aws_ecr_repository" "taskboard_backend" {
  name                 = "taskboard-backend"
  image_tag_mutability = "MUTABLE"
  force_delete         = true

  tags = {
    Name = "taskboard-backend"
  }
}

resource "aws_ecr_lifecycle_policy" "taskboard_backend" {
  repository = aws_ecr_repository.taskboard_backend.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last 30 images"
        selection = {
          tagStatus   = "ANY"
          countType   = "imageCountFromNewest"
          countNumber = 30
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}
