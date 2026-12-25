resource "aws_lb" "taskboard" {
  name               = "${var.project_name}-alb"
  load_balancer_type = "application"
  subnets            = [for s in aws_subnet.public : s.id]
  security_groups    = [aws_security_group.alb.id]
  internal           = false
}

resource "aws_lb_target_group" "taskboard_backend" {
  name        = "${var.project_name}-backend"
  port        = var.container_port
  protocol    = "HTTP"
  vpc_id      = aws_vpc.taskboard.id
  target_type = "ip"

  health_check {
    path                = "/health"
    port                = "traffic-port"
    protocol            = "HTTP"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    timeout             = 5
    interval            = 15
  }
}

resource "aws_lb_listener" "taskboard" {
  load_balancer_arn = aws_lb.taskboard.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.taskboard_backend.arn
  }
}
