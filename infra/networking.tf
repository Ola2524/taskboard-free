data "aws_availability_zones" "available" {
  state = "available"
}

resource "aws_vpc" "taskboard" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "taskboard-${var.environment}-vpc"
  }
}

resource "aws_internet_gateway" "taskboard" {
  vpc_id = aws_vpc.taskboard.id

  tags = {
    Name = "taskboard-${var.environment}-igw"
  }
}

resource "aws_subnet" "public_a" {
  vpc_id                  = aws_vpc.taskboard.id
  cidr_block              = "10.0.1.0/24"
  availability_zone       = data.aws_availability_zones.available.names[0]
  map_public_ip_on_launch = true

  tags = {
    Name = "taskboard-${var.environment}-public-a"
  }
}

resource "aws_subnet" "public_b" {
  vpc_id                  = aws_vpc.taskboard.id
  cidr_block              = "10.0.2.0/24"
  availability_zone       = data.aws_availability_zones.available.names[1]
  map_public_ip_on_launch = true

  tags = {
    Name = "taskboard-${var.environment}-public-b"
  }
}

resource "aws_route_table" "taskboard_public" {
  vpc_id = aws_vpc.taskboard.id

  tags = {
    Name = "taskboard-${var.environment}-public-rt"
  }
}

resource "aws_route" "taskboard_public_internet" {
  route_table_id         = aws_route_table.taskboard_public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.taskboard.id
}

resource "aws_route_table_association" "public_a" {
  subnet_id      = aws_subnet.public_a.id
  route_table_id = aws_route_table.taskboard_public.id
}

resource "aws_route_table_association" "public_b" {
  subnet_id      = aws_subnet.public_b.id
  route_table_id = aws_route_table.taskboard_public.id
}
