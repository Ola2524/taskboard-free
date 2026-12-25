resource "aws_ecs_cluster" "taskboard" {
  name = "${var.project_name}-cluster"

  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_ecs_service" "taskboard_backend" {
  name            = "${var.project_name}-backend"
  cluster         = aws_ecs_cluster.taskboard.id
  task_definition = aws_ecs_task_definition.taskboard_backend.arn
  desired_count   = var.desired_count
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = [for s in aws_subnet.public : s.id]
    security_groups  = [aws_security_group.task.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.taskboard_backend.arn
    container_name   = "backend"
    container_port   = var.container_port
  }

  depends_on = [aws_lb_listener.taskboard]
}
