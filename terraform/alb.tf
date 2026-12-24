# ---------------------------------------------------------------------------
# Application Load Balancer
# ---------------------------------------------------------------------------
resource "aws_lb" "main" {
  name               = "taskboard-free-alb"
  load_balancer_type = "application"
  subnets            = [aws_subnet.public_a.id, aws_subnet.public_b.id]
  security_groups    = [aws_security_group.alb.id]
  internal           = false

  drop_invalid_header_fields = true

  tags = {
    Name = "taskboard-free-alb"
  }
}

# ---------------------------------------------------------------------------
# Target group for the backend container (port 4000)
# ---------------------------------------------------------------------------
resource "aws_lb_target_group" "backend" {
  name        = "taskboard-free-backend-tg"
  port        = 4000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"

  health_check {
    enabled             = true
    interval            = 15
    path                = "/health"
    port                = "traffic-port"
    protocol            = "HTTP"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    timeout             = 5
  }

  tags = {
    Name = "taskboard-free-backend-tg"
  }
}

# ---------------------------------------------------------------------------
# HTTPS listener (port 443) forwarding to the backend target group
# NOTE: An ACM certificate must be created or imported before apply.
#       Replace the placeholder with a real certificate ARN, e.g.:
#         certificate_arn = aws_acm_certificate.main.arn
#       or
#         certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/xxxx"
# ---------------------------------------------------------------------------
resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.alb_certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.backend.arn
  }
}

# ---------------------------------------------------------------------------
# ECS Fargate service (1 task, no autoscaling)
# ---------------------------------------------------------------------------
resource "aws_ecs_service" "backend" {
  name            = "taskboard-free-backend"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.backend.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = [aws_subnet.public_a.id, aws_subnet.public_b.id]
    security_groups  = [aws_security_group.ecs.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.backend.arn
    container_name   = "backend"
    container_port   = 4000
  }

  depends_on = [aws_lb_listener.https]

  tags = {
    Name = "taskboard-free-backend-service"
  }
}
