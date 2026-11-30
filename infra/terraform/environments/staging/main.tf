# ClearCompliance Staging Infrastructure
# Cost-optimised configuration (~$108/month)

terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.0"
    }
  }

  # Backend configuration — uncomment and configure
  # backend "s3" {
  #   bucket         = "clearcompliance-terraform-state"
  #   key            = "staging/terraform.tfstate"
  #   region         = "ap-southeast-2"
  #   encrypt        = true
  #   dynamodb_table = "clearcompliance-terraform-locks"
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "ClearCompliance"
      Environment = "staging"
      ManagedBy   = "terraform"
    }
  }
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

# Local values
locals {
  name = "clearcompliance-staging"
  azs  = slice(data.aws_availability_zones.available.names, 0, 2) # 2 AZs for staging

  tags = {
    Project     = "ClearCompliance"
    Environment = "staging"
  }
}

# =============================================================================
# VPC (reuse existing module)
# =============================================================================

module "vpc" {
  source = "../../modules/vpc"

  name               = local.name
  vpc_cidr           = var.vpc_cidr
  availability_zones = local.azs
  enable_nat_gateway = true
  single_nat_gateway = true # Cost saving: single NAT for staging

  tags = local.tags
}

# =============================================================================
# KMS Key
# =============================================================================

resource "aws_kms_key" "main" {
  description             = "KMS key for ClearCompliance staging"
  deletion_window_in_days = 7
  enable_key_rotation     = true

  tags = local.tags
}

resource "aws_kms_alias" "main" {
  name          = "alias/${local.name}"
  target_key_id = aws_kms_key.main.key_id
}

# =============================================================================
# ECR Repositories
# =============================================================================

resource "aws_ecr_repository" "api" {
  name                 = "${local.name}/api-gateway"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = local.tags
}

resource "aws_ecr_lifecycle_policy" "api" {
  repository = aws_ecr_repository.api.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep last 10 images"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = {
        type = "expire"
      }
    }]
  })
}

# =============================================================================
# RDS PostgreSQL (staging: t4g.micro, single-AZ)
# =============================================================================

module "rds" {
  source = "../../modules/rds"

  name                       = local.name
  vpc_id                     = module.vpc.vpc_id
  db_subnet_group_name       = module.vpc.db_subnet_group_name
  allowed_security_group_ids = [module.ecs.security_group_id]

  instance_class               = "db.t4g.micro"
  allocated_storage            = 20
  max_allocated_storage        = 50
  multi_az                     = false
  backup_retention_period      = 7
  deletion_protection          = false
  skip_final_snapshot          = true
  performance_insights_enabled = false
  monitoring_interval          = 0
  kms_key_arn                  = aws_kms_key.main.arn

  tags = local.tags
}

# =============================================================================
# ElastiCache Redis (staging: t4g.micro, single node)
# =============================================================================

resource "aws_security_group" "redis" {
  name_prefix = "${local.name}-redis-"
  description = "Security group for Redis"
  vpc_id      = module.vpc.vpc_id

  ingress {
    description     = "Redis from ECS"
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [module.ecs.security_group_id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(local.tags, {
    Name = "${local.name}-redis-sg"
  })
}

resource "aws_elasticache_replication_group" "main" {
  replication_group_id = "${local.name}-redis"
  description          = "Redis for ClearCompliance staging"

  node_type            = "cache.t4g.micro"
  num_cache_clusters   = 1
  port                 = 6379
  parameter_group_name = "default.redis7"
  engine_version       = "7.0"

  subnet_group_name  = module.vpc.elasticache_subnet_group_name
  security_group_ids = [aws_security_group.redis.id]

  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  kms_key_id                 = aws_kms_key.main.arn

  automatic_failover_enabled = false

  snapshot_retention_limit = 1
  snapshot_window          = "05:00-06:00"
  maintenance_window       = "mon:06:00-mon:07:00"

  tags = local.tags
}

# =============================================================================
# ALB
# =============================================================================

module "alb" {
  source = "../../modules/alb"

  name              = local.name
  vpc_id            = module.vpc.vpc_id
  public_subnet_ids = module.vpc.public_subnet_ids
  certificate_arn   = var.certificate_arn

  health_check_interval = 30
  deregistration_delay  = 30

  tags = local.tags
}

# =============================================================================
# ECS Fargate (staging: 0.5 vCPU, 1 GB)
# =============================================================================

module "ecs" {
  source = "../../modules/ecs"

  name               = local.name
  aws_region         = var.aws_region
  vpc_id             = module.vpc.vpc_id
  private_subnet_ids = module.vpc.private_subnet_ids

  alb_security_group_id = module.alb.security_group_id
  target_group_arn      = module.alb.target_group_arn
  ecr_repository_url    = aws_ecr_repository.api.repository_url
  image_tag             = var.image_tag

  cpu            = 512
  memory         = 1024
  desired_count  = 1
  min_count      = 1
  max_count      = 2

  enable_autoscaling = true
  cpu_target_value   = 70
  log_retention_days = 30
  container_insights = false

  redis_endpoint = aws_elasticache_replication_group.main.primary_endpoint_address
  cors_origin    = var.cors_origin

  rds_secret_arn = module.rds.secret_arn
  app_secret_arn = aws_secretsmanager_secret.app.arn
  secret_arns    = [module.rds.secret_arn, aws_secretsmanager_secret.app.arn]
  kms_key_arn    = aws_kms_key.main.arn

  tags = local.tags
}

# =============================================================================
# CDN (S3 + CloudFront)
# =============================================================================

module "cdn" {
  source = "../../modules/cdn"

  name            = local.name
  bucket_name     = "${local.name}-webapp"
  domain_names    = var.webapp_domain_names
  certificate_arn = var.cloudfront_certificate_arn
  api_domain_name = module.alb.alb_dns_name

  tags = local.tags
}

# =============================================================================
# Application Secrets
# =============================================================================

resource "random_password" "encryption_key" {
  length  = 64
  special = false
}

resource "random_password" "jwt_secret" {
  length  = 128
  special = false
}

# Evidence signing key — Ed25519, NOT a random hex string.
#
# SECURITY (Nov 2026): this used to be a 64-character random_password,
# which evidence signing CANNOT use — signData() expects a base64-encoded
# Ed25519 private key in PKCS8 DER form (see
# packages/shared/src/utils/signing.ts). A staging/production deployment
# built from the old generator produced evidence packs that could never
# verify. tls_private_key with algorithm ED25519 emits a PKCS8 PEM whose
# body IS the base64-encoded DER, so stripping the PEM armor and newlines
# yields exactly the value the app expects for EVIDENCE_SIGNING_KEY.
resource "tls_private_key" "evidence_signing" {
  algorithm = "ED25519"
}

locals {
  evidence_signing_key_b64 = replace(
    replace(
      replace(tls_private_key.evidence_signing.private_key_pem, "-----BEGIN PRIVATE KEY-----", ""),
      "-----END PRIVATE KEY-----", "",
    ),
    "\n", "",
  )
}

resource "random_password" "connector_secret_key" {
  length  = 64
  special = false
}

resource "aws_secretsmanager_secret" "app" {
  name_prefix = "${local.name}-app-"
  description = "Application secrets for ClearCompliance staging"
  kms_key_id  = aws_kms_key.main.arn

  tags = local.tags
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode({
    ENCRYPTION_KEY       = random_password.encryption_key.result
    JWT_SECRET           = random_password.jwt_secret.result
    EVIDENCE_SIGNING_KEY = local.evidence_signing_key_b64
    CONNECTOR_SECRET_KEY = random_password.connector_secret_key.result
  })
}
