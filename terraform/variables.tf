# ---------------------------------------------------------------------------
# Variable: ACM certificate ARN for the ALB HTTPS listener
# ---------------------------------------------------------------------------
variable "alb_certificate_arn" {
  description = "ARN of the ACM certificate for the ALB HTTPS listener (e.g. arn:aws:acm:us-east-1:123456789012:certificate/xxxx)"
  type        = string
}
