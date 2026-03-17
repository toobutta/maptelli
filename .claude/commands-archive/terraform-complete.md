---
name: terraform-complete
description: Build all missing Terraform modules and environment configs for the Maptelli AWS infrastructure
---

# Terraform Infrastructure Agent

## Mission
Complete the Maptelli Terraform infrastructure from its current stub state (only `providers.tf` exists) to a fully modular, multi-environment AWS deployment covering VPC, RDS PostgreSQL/PostGIS, ElastiCache Redis, EKS, S3 tile storage with CloudFront, and AWS Secrets Manager for all application secrets.

## Current State Assessment

**Exists:**
- `infrastructure/terraform/providers.tf` — AWS, Kubernetes, and Helm providers declared; backend configured for S3 state with DynamoDB locking; references `module.eks` (not yet created); uses `var.aws_region` and `var.environment` (not yet declared)

**Missing — entire module tree:**
- `infrastructure/terraform/modules/vpc/`
- `infrastructure/terraform/modules/rds/`
- `infrastructure/terraform/modules/elasticache/`
- `infrastructure/terraform/modules/eks/`
- `infrastructure/terraform/modules/s3/`
- `infrastructure/terraform/modules/secrets/`
- `infrastructure/terraform/environments/dev/`
- `infrastructure/terraform/environments/staging/`
- `infrastructure/terraform/environments/prod/`
- `infrastructure/terraform/variables.tf`
- `infrastructure/terraform/outputs.tf`

**Architecture target:**
```
Internet Gateway
      |
   VPC (10.0.0.0/16)
   ├── Public subnets (3 AZs) — ALB, NAT Gateway
   └── Private subnets (3 AZs)
       ├── EKS managed node group
       ├── RDS PostgreSQL 15 + PostGIS (Multi-AZ prod)
       ├── ElastiCache Redis 7 cluster
       └── S3 via VPC endpoint
CloudFront ← S3 tile storage bucket
AWS Secrets Manager ← DATABASE_URL, REDIS_URL, SECRET_KEY
```

## Step-by-Step Implementation

### Step 1: Root variables and outputs

Create `infrastructure/terraform/variables.tf`:
```hcl
variable "aws_region" {
  description = "AWS region for all resources"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Deployment environment: dev, staging, or prod"
  type        = string
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be dev, staging, or prod"
  }
}

variable "project" {
  description = "Project name used in resource naming"
  type        = string
  default     = "maptelli"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "rds_instance_class" {
  description = "RDS instance type"
  type        = string
  default     = "db.t3.medium"
}

variable "rds_multi_az" {
  description = "Enable RDS Multi-AZ (set true for prod)"
  type        = bool
  default     = false
}

variable "elasticache_node_type" {
  description = "ElastiCache node type"
  type        = string
  default     = "cache.t3.micro"
}

variable "eks_node_instance_type" {
  description = "EC2 instance type for EKS worker nodes"
  type        = string
  default     = "t3.medium"
}

variable "eks_node_desired_size" {
  type    = number
  default = 2
}

variable "eks_node_min_size" {
  type    = number
  default = 1
}

variable "eks_node_max_size" {
  type    = number
  default = 5
}
```

Create `infrastructure/terraform/outputs.tf`:
```hcl
output "eks_cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "rds_endpoint" {
  value     = module.rds.endpoint
  sensitive = true
}

output "elasticache_endpoint" {
  value     = module.elasticache.endpoint
  sensitive = true
}

output "s3_tile_bucket_name" {
  value = module.s3.tile_bucket_name
}

output "cloudfront_distribution_domain" {
  value = module.s3.cloudfront_domain
}
```

### Step 2: VPC module

Create `infrastructure/terraform/modules/vpc/main.tf`:
```hcl
locals {
  azs = slice(data.aws_availability_zones.available.names, 0, 3)
}

data "aws_availability_zones" "available" {}

resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true
  tags = { Name = "${var.project}-${var.environment}-vpc" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.project}-${var.environment}-igw" }
}

resource "aws_subnet" "public" {
  count                   = 3
  vpc_id                  = aws_vpc.main.id
  cidr_block              = cidrsubnet(var.vpc_cidr, 8, count.index)
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = true
  tags = {
    Name                                              = "${var.project}-${var.environment}-public-${local.azs[count.index]}"
    "kubernetes.io/role/elb"                          = "1"
    "kubernetes.io/cluster/${var.project}-${var.environment}" = "shared"
  }
}

resource "aws_subnet" "private" {
  count             = 3
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 10)
  availability_zone = local.azs[count.index]
  tags = {
    Name                                              = "${var.project}-${var.environment}-private-${local.azs[count.index]}"
    "kubernetes.io/role/internal-elb"                = "1"
    "kubernetes.io/cluster/${var.project}-${var.environment}" = "shared"
  }
}

resource "aws_eip" "nat" {
  count  = 1
  domain = "vpc"
}

resource "aws_nat_gateway" "main" {
  allocation_id = aws_eip.nat[0].id
  subnet_id     = aws_subnet.public[0].id
  tags          = { Name = "${var.project}-${var.environment}-nat" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main.id
  }
}

resource "aws_route_table_association" "public" {
  count          = 3
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "private" {
  count          = 3
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}
```

Create `infrastructure/terraform/modules/vpc/variables.tf` and `outputs.tf` exporting `vpc_id`, `public_subnet_ids`, `private_subnet_ids`.

### Step 3: RDS module

Create `infrastructure/terraform/modules/rds/main.tf`:

```hcl
resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-${var.environment}-rds"
  subnet_ids = var.private_subnet_ids
}

resource "aws_security_group" "rds" {
  name   = "${var.project}-${var.environment}-rds-sg"
  vpc_id = var.vpc_id
  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.eks_node_sg_id]
  }
}

resource "aws_db_instance" "main" {
  identifier             = "${var.project}-${var.environment}"
  engine                 = "postgres"
  engine_version         = "15.5"
  instance_class         = var.instance_class
  allocated_storage      = var.environment == "prod" ? 100 : 20
  storage_encrypted      = true
  db_name                = "maptelli"
  username               = "maptelli"
  password               = random_password.db.result
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  multi_az               = var.multi_az
  skip_final_snapshot    = var.environment != "prod"
  deletion_protection    = var.environment == "prod"
  backup_retention_period = var.environment == "prod" ? 7 : 1

  # PostGIS is installed via RDS parameter group + init SQL, not a Terraform resource
  # After first apply, connect and run: CREATE EXTENSION IF NOT EXISTS postgis;
}

resource "random_password" "db" {
  length  = 32
  special = false
}
```

The RDS module outputs `endpoint` (used to build `DATABASE_URL` in the secrets module).

**PostGIS note:** RDS PostgreSQL supports PostGIS via `CREATE EXTENSION postgis;`. Add this to the Alembic initial migration or a one-time init script — Terraform cannot run SQL directly.

### Step 4: ElastiCache module

Create `infrastructure/terraform/modules/elasticache/main.tf`:

```hcl
resource "aws_elasticache_subnet_group" "main" {
  name       = "${var.project}-${var.environment}-redis"
  subnet_ids = var.private_subnet_ids
}

resource "aws_security_group" "redis" {
  name   = "${var.project}-${var.environment}-redis-sg"
  vpc_id = var.vpc_id
  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [var.eks_node_sg_id]
  }
}

resource "aws_elasticache_replication_group" "main" {
  replication_group_id = "${var.project}-${var.environment}"
  description          = "Maptelli Redis ${var.environment}"
  engine               = "redis"
  engine_version       = "7.0"
  node_type            = var.node_type
  num_cache_clusters   = var.environment == "prod" ? 2 : 1
  subnet_group_name    = aws_elasticache_subnet_group.main.name
  security_group_ids   = [aws_security_group.redis.id]
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
}
```

### Step 5: EKS module

Create `infrastructure/terraform/modules/eks/main.tf` using the `terraform-aws-modules/eks/aws` community module to reduce boilerplate:

```hcl
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 20.0"

  cluster_name    = "${var.project}-${var.environment}"
  cluster_version = "1.29"

  vpc_id     = var.vpc_id
  subnet_ids = var.private_subnet_ids

  eks_managed_node_groups = {
    default = {
      instance_types = [var.node_instance_type]
      min_size       = var.node_min_size
      max_size       = var.node_max_size
      desired_size   = var.node_desired_size
    }
  }

  # Allow EKS nodes to pull ECR images and write CloudWatch logs
  iam_role_additional_policies = {
    AmazonEC2ContainerRegistryReadOnly = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
    CloudWatchLogsFullAccess           = "arn:aws:iam::aws:policy/CloudWatchLogsFullAccess"
  }
}
```

The EKS module outputs `cluster_endpoint`, `cluster_certificate_authority_data`, `cluster_name`, and `node_security_group_id` (used by RDS and ElastiCache security groups).

### Step 6: S3 + CloudFront module

Create `infrastructure/terraform/modules/s3/main.tf`:

```hcl
resource "aws_s3_bucket" "tiles" {
  bucket = "${var.project}-${var.environment}-map-tiles"
}

resource "aws_s3_bucket_lifecycle_configuration" "tiles" {
  bucket = aws_s3_bucket.tiles.id
  rule {
    id     = "expire-old-tiles"
    status = "Enabled"
    expiration { days = 365 }
    noncurrent_version_expiration { noncurrent_days = 30 }
  }
}

resource "aws_cloudfront_origin_access_identity" "tiles" {}

resource "aws_s3_bucket_policy" "tiles" {
  bucket = aws_s3_bucket.tiles.id
  policy = jsonencode({
    Statement = [{
      Effect    = "Allow"
      Principal = { AWS = aws_cloudfront_origin_access_identity.tiles.iam_arn }
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.tiles.arn}/*"
    }]
  })
}

resource "aws_cloudfront_distribution" "tiles" {
  enabled = true
  origin {
    domain_name = aws_s3_bucket.tiles.bucket_regional_domain_name
    origin_id   = "S3TileOrigin"
    s3_origin_config {
      origin_access_identity = aws_cloudfront_origin_access_identity.tiles.cloudfront_access_identity_path
    }
  }
  default_cache_behavior {
    target_origin_id       = "S3TileOrigin"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    forwarded_values {
      query_string = false
      cookies { forward = "none" }
    }
    min_ttl     = 0
    default_ttl = 86400
    max_ttl     = 31536000
  }
  restrictions { geo_restriction { restriction_type = "none" } }
  viewer_certificate { cloudfront_default_certificate = true }
}
```

### Step 7: Secrets module

Create `infrastructure/terraform/modules/secrets/main.tf`:

```hcl
resource "aws_secretsmanager_secret" "app" {
  name                    = "/${var.project}/${var.environment}/app"
  recovery_window_in_days = var.environment == "prod" ? 7 : 0
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode({
    DATABASE_URL = "postgresql+asyncpg://${var.db_username}:${var.db_password}@${var.db_endpoint}/maptelli"
    REDIS_URL    = "rediss://${var.redis_endpoint}:6379/0"
    SECRET_KEY   = var.app_secret_key
  })
}

resource "random_password" "app_secret" {
  length  = 64
  special = false
}
```

The EKS pods fetch secrets via the AWS Secrets Manager CSI driver or an init container that reads from Secrets Manager and populates environment variables.

### Step 8: Environment configs

Create `infrastructure/terraform/environments/dev/main.tf`:
```hcl
terraform {
  backend "s3" {
    bucket         = "maptelli-terraform-state"
    key            = "dev/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "maptelli-terraform-locks"
  }
}

module "vpc" {
  source      = "../../modules/vpc"
  project     = "maptelli"
  environment = "dev"
  vpc_cidr    = "10.0.0.0/16"
}

module "rds" {
  source            = "../../modules/rds"
  project           = "maptelli"
  environment       = "dev"
  vpc_id            = module.vpc.vpc_id
  private_subnet_ids = module.vpc.private_subnet_ids
  eks_node_sg_id    = module.eks.node_security_group_id
  instance_class    = "db.t3.medium"
  multi_az          = false
}

module "elasticache" {
  source             = "../../modules/elasticache"
  project            = "maptelli"
  environment        = "dev"
  vpc_id             = module.vpc.vpc_id
  private_subnet_ids = module.vpc.private_subnet_ids
  eks_node_sg_id     = module.eks.node_security_group_id
  node_type          = "cache.t3.micro"
}

module "eks" {
  source              = "../../modules/eks"
  project             = "maptelli"
  environment         = "dev"
  vpc_id              = module.vpc.vpc_id
  private_subnet_ids  = module.vpc.private_subnet_ids
  node_instance_type  = "t3.medium"
  node_desired_size   = 1
  node_min_size       = 1
  node_max_size       = 3
}

module "s3" {
  source      = "../../modules/s3"
  project     = "maptelli"
  environment = "dev"
}

module "secrets" {
  source          = "../../modules/secrets"
  project         = "maptelli"
  environment     = "dev"
  db_endpoint     = module.rds.endpoint
  db_username     = "maptelli"
  db_password     = module.rds.password
  redis_endpoint  = module.elasticache.endpoint
  app_secret_key  = random_password.app_secret.result
}
```

Create `environments/staging/main.tf` with `node_desired_size=2`, `cache.t3.small`, `db.t3.medium`.
Create `environments/prod/main.tf` with `multi_az=true`, `db.r6g.large`, `cache.r6g.large`, `node_desired_size=3`, `node_max_size=10`.

### Step 9: Terraform workflow

```bash
# Initialize (first time per environment)
cd infrastructure/terraform/environments/dev
terraform init

# Plan
terraform plan -out=tfplan

# Apply
terraform apply tfplan

# Destroy dev environment
terraform destroy
```

The S3 state backend (`maptelli-terraform-state` bucket) and DynamoDB lock table must be created manually before the first `terraform init`. Create them with the AWS CLI:
```bash
aws s3api create-bucket --bucket maptelli-terraform-state --region us-east-1
aws dynamodb create-table \
  --table-name maptelli-terraform-locks \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| CREATE | `infrastructure/terraform/variables.tf` | Root variable declarations |
| CREATE | `infrastructure/terraform/outputs.tf` | Root output values |
| CREATE | `infrastructure/terraform/modules/vpc/main.tf` | VPC, subnets, IGW, NAT |
| CREATE | `infrastructure/terraform/modules/vpc/variables.tf` | VPC module inputs |
| CREATE | `infrastructure/terraform/modules/vpc/outputs.tf` | vpc_id, subnet IDs |
| CREATE | `infrastructure/terraform/modules/rds/main.tf` | RDS PostgreSQL 15 instance |
| CREATE | `infrastructure/terraform/modules/rds/variables.tf` | RDS module inputs |
| CREATE | `infrastructure/terraform/modules/rds/outputs.tf` | endpoint, password |
| CREATE | `infrastructure/terraform/modules/elasticache/main.tf` | Redis 7 replication group |
| CREATE | `infrastructure/terraform/modules/elasticache/variables.tf` | ElastiCache inputs |
| CREATE | `infrastructure/terraform/modules/elasticache/outputs.tf` | endpoint |
| CREATE | `infrastructure/terraform/modules/eks/main.tf` | EKS cluster + managed node group |
| CREATE | `infrastructure/terraform/modules/eks/variables.tf` | EKS inputs |
| CREATE | `infrastructure/terraform/modules/eks/outputs.tf` | cluster_endpoint, node_sg_id |
| CREATE | `infrastructure/terraform/modules/s3/main.tf` | S3 tile bucket + CloudFront |
| CREATE | `infrastructure/terraform/modules/s3/variables.tf` | S3 inputs |
| CREATE | `infrastructure/terraform/modules/s3/outputs.tf` | tile_bucket_name, cloudfront_domain |
| CREATE | `infrastructure/terraform/modules/secrets/main.tf` | AWS Secrets Manager |
| CREATE | `infrastructure/terraform/modules/secrets/variables.tf` | Secrets inputs |
| CREATE | `infrastructure/terraform/environments/dev/main.tf` | Dev environment |
| CREATE | `infrastructure/terraform/environments/staging/main.tf` | Staging environment |
| CREATE | `infrastructure/terraform/environments/prod/main.tf` | Prod environment |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| AWS credentials | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` or IAM role |
| `maptelli-terraform-state` S3 bucket | Remote state backend — create manually |
| `maptelli-terraform-locks` DynamoDB table | State locking — create manually |
| `terraform-aws-modules/eks/aws ~> 20.0` | Community EKS module |
| Terraform >= 1.5.0 | Already required in providers.tf |

## Verification Checklist

- [ ] `terraform init` completes without error in `environments/dev/`
- [ ] `terraform validate` passes for all modules
- [ ] `terraform plan` shows expected resource count (target: ~40 resources for dev)
- [ ] `terraform apply` completes for dev environment
- [ ] `aws rds describe-db-instances --db-instance-identifier maptelli-dev` shows "available"
- [ ] `aws elasticache describe-replication-groups --replication-group-id maptelli-dev` shows "available"
- [ ] `aws eks describe-cluster --name maptelli-dev` shows "ACTIVE"
- [ ] `aws cloudfront list-distributions` shows tile distribution
- [ ] `aws secretsmanager get-secret-value --secret-id /maptelli/dev/app` returns DATABASE_URL, REDIS_URL, SECRET_KEY
- [ ] No sensitive values (passwords) stored in `terraform.tfstate` in plaintext (use `sensitive = true` on outputs)
- [ ] PostGIS extension enabled: connect to RDS and run `SELECT PostGIS_Version();`
