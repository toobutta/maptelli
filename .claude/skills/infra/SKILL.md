---
name: infra
description: Maptelli infrastructure — Docker Compose local stack, Terraform AWS modules (VPC/RDS/EKS/ElastiCache/S3), CI/CD with GitHub Actions, and infrastructure planning
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch
model: inherit
---

# Maptelli Infrastructure Skill

Consolidated guide for local Docker Compose development stack, Terraform AWS modules, infrastructure planning, and CI/CD with GitHub Actions.

## Scope

$ARGUMENTS

Valid scopes: `docker` | `terraform` | `ci` | `plan`

- `/infra docker` — Docker Compose operations only
- `/infra terraform` — Terraform module creation/modification
- `/infra ci` — GitHub Actions workflow creation/modification
- `/infra plan` — Infrastructure planning and cost estimation (read-only, uses Terraform MCP)

If no scope is given, read the user's request and execute the relevant section(s).

## Rollback Guidance

**Docker Compose**: `docker compose down` preserves volumes (data safe). `docker compose down -v` destroys all data — only use in dev after confirming with the user.

**Terraform**: Never delete `.tfstate` files. To undo a resource creation, run `terraform destroy -target=<resource>` after confirming no dependent resources exist.

**GitHub Actions**: Broken workflow files only affect CI — they do not affect running infrastructure. Fix the YAML syntax and push; the workflow engine will pick up the corrected file.

---

## 1. Docker Compose

### Stack Components

| Service | Image | Port | Purpose |
|---|---|---|---|
| `postgres` | postgis/postgis:15-3.3 | 5432 | Primary database with PostGIS extension |
| `redis` | redis:7-alpine | 6379 | Cache + Celery broker |
| `tile-server` | maptiler/tileserver-gl | 8080 | Vector tile serving |
| `backend` | local build | 8000 | FastAPI app |
| `celery-worker` | local build | -- | Celery async task worker |
| `celery-beat` | local build | -- | Celery periodic task scheduler |
| `frontend` | local build | 3000 | Next.js app |

### Bring Up / Down

```bash
# Full stack (detached)
cd infrastructure/map-server
docker compose up -d

# Or from project root if a root-level compose exists
docker compose up -d

# Infrastructure only (DB + Redis + tile server), run app locally
docker compose up -d postgres redis tile-server

# Stop and remove containers (keep volumes)
docker compose down

# Stop, remove containers AND volumes (full reset -- loses all DB data)
docker compose down -v

# Stop without removing containers
docker compose stop
```

### Status and Logs

```bash
docker compose ps                     # Check all service health
docker compose logs -f                # Tail logs for all services
docker compose logs -f backend        # Tail logs for a specific service
docker compose logs -f celery-worker
docker compose logs -f postgres
docker stats                          # Container resource usage
```

### Database Operations

```bash
# Connect to PostgreSQL interactively
docker compose exec postgres psql -U postgres -d maptelli

# Run a one-off SQL command
docker compose exec postgres psql -U postgres -d maptelli -c "SELECT count(*) FROM property;"

# Verify PostGIS is installed
docker compose exec postgres psql -U postgres -d maptelli -c "SELECT PostGIS_Version();"

# Create the database if it doesn't exist yet
docker compose exec postgres createdb -U postgres maptelli

# Apply Alembic migrations against the Dockerized DB
cd backend
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/maptelli alembic upgrade head
```

### Redis Operations

```bash
# Connect to Redis CLI
docker compose exec redis redis-cli

# Ping
docker compose exec redis redis-cli ping

# List all Maptelli cache keys
docker compose exec redis redis-cli KEYS "maptelli:*"

# Flush the cache (development only)
docker compose exec redis redis-cli FLUSHDB

# Monitor live Redis commands
docker compose exec redis redis-cli MONITOR
```

### Tile Server

```bash
# Check tile server is serving tiles
curl http://localhost:8080/health

# View tile server styles
curl http://localhost:8080/styles.json

# Generate tiles (uses the generate-tiles.sh script)
bash infrastructure/map-server/generate-tiles.sh
```

### Rebuilding Services

```bash
# Rebuild and restart a single service after code changes
docker compose up -d --build backend

# Rebuild all services
docker compose up -d --build

# Force recreate (picks up compose file changes)
docker compose up -d --force-recreate backend
```

### Environment Variables

The stack reads from a `.env` file at the project root (or `backend/.env`). Required variables:

```bash
DATABASE_URL=postgresql+asyncpg://postgres:postgres@postgres:5432/maptelli
REDIS_URL=redis://redis:6379/0
SECRET_KEY=<random-32-char-string>
CELERY_BROKER_URL=redis://redis:6379/1
```

Inside Docker, service names (`postgres`, `redis`) resolve as hostnames. When running the app locally against Dockerized infrastructure, use `localhost` instead.

### Troubleshooting

| Problem | Diagnosis | Fix |
|---|---|---|
| Port already in use | `lsof -i :5432` (or `:6379`, `:8000`) | Stop conflicting process or change port in compose file |
| PostGIS extension missing | `psql: SELECT PostGIS_Version()` fails | `docker compose exec postgres psql -U postgres -d maptelli -c "CREATE EXTENSION postgis;"` |
| Celery not picking up tasks | Check broker URL | Ensure `CELERY_BROKER_URL` matches running Redis container |
| Tile server has no tiles | Empty tile directory | Run `generate-tiles.sh` or download `.mbtiles` file |
| DB volume corrupt | Container fails to start | `docker compose down -v` then re-run migrations |

### Rules

- Never run `docker compose down -v` against a shared/staging environment without a database backup.
- Always verify `docker compose ps` shows all services as `healthy` before running integration tests.
- Keep `infrastructure/map-server/docker-compose.yml` as the canonical compose file; do not create ad-hoc compose overrides without documenting them.

---

## 2. Terraform Modules

### Current State

**Exists:**
- `infrastructure/terraform/providers.tf` -- AWS, Kubernetes, and Helm providers declared; backend configured for S3 state with DynamoDB locking; references `module.eks` (not yet created); uses `var.aws_region` and `var.environment` (not yet declared)

**Missing -- entire module tree:**

```
infrastructure/terraform/
├── providers.tf              # EXISTS
├── variables.tf              # Root variable declarations
├── outputs.tf                # Root output values
├── modules/
│   ├── vpc/
│   │   ├── main.tf           # VPC, subnets, IGW, NAT
│   │   ├── variables.tf      # VPC module inputs
│   │   └── outputs.tf        # vpc_id, subnet IDs
│   ├── rds/
│   │   ├── main.tf           # RDS PostgreSQL 15 instance
│   │   ├── variables.tf      # RDS module inputs
│   │   └── outputs.tf        # endpoint, password
│   ├── elasticache/
│   │   ├── main.tf           # Redis 7 replication group
│   │   ├── variables.tf      # ElastiCache inputs
│   │   └── outputs.tf        # endpoint
│   ├── eks/
│   │   ├── main.tf           # EKS cluster + managed node group
│   │   ├── variables.tf      # EKS inputs
│   │   └── outputs.tf        # cluster_endpoint, node_sg_id
│   ├── s3/
│   │   ├── main.tf           # S3 tile bucket + CloudFront
│   │   ├── variables.tf      # S3 inputs
│   │   └── outputs.tf        # tile_bucket_name, cloudfront_domain
│   └── secrets/
│       ├── main.tf           # AWS Secrets Manager
│       └── variables.tf      # Secrets inputs
└── environments/
    ├── dev/main.tf
    ├── staging/main.tf
    └── prod/main.tf
```

### Architecture Target

```
Internet Gateway
      |
   VPC (10.0.0.0/16)
   ├── Public subnets (3 AZs) -- ALB, NAT Gateway
   └── Private subnets (3 AZs)
       ├── EKS managed node group
       ├── RDS PostgreSQL 15 + PostGIS (Multi-AZ prod)
       ├── ElastiCache Redis 7 cluster
       └── S3 via VPC endpoint
CloudFront <- S3 tile storage bucket
AWS Secrets Manager <- DATABASE_URL, REDIS_URL, SECRET_KEY
```

### Root Variables (`infrastructure/terraform/variables.tf`)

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

### Root Outputs (`infrastructure/terraform/outputs.tf`)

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

### Module: VPC

Creates VPC with 3 public + 3 private subnets across AZs, Internet Gateway, single NAT Gateway, and route tables. Subnets are tagged for EKS auto-discovery (`kubernetes.io/role/elb` and `kubernetes.io/role/internal-elb`).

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

**Outputs:** `vpc_id`, `public_subnet_ids`, `private_subnet_ids`

### Module: RDS (PostgreSQL 15 + PostGIS)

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
}

resource "random_password" "db" {
  length  = 32
  special = false
}
```

**PostGIS note:** RDS PostgreSQL supports PostGIS via `CREATE EXTENSION postgis;`. Add this to the Alembic initial migration or a one-time init script -- Terraform cannot run SQL directly. PostGIS extension on RDS is enabled via `aws_db_parameter_group` with `shared_preload_libraries = postgis`.

**Outputs:** `endpoint`, `password`

### Module: ElastiCache (Redis 7)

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

**Outputs:** `endpoint`

### Module: EKS

Uses the `terraform-aws-modules/eks/aws` community module (~> 20.0) to reduce boilerplate.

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

  iam_role_additional_policies = {
    AmazonEC2ContainerRegistryReadOnly = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
    CloudWatchLogsFullAccess           = "arn:aws:iam::aws:policy/CloudWatchLogsFullAccess"
  }
}
```

**Outputs:** `cluster_endpoint`, `cluster_certificate_authority_data`, `cluster_name`, `node_security_group_id`

**Celery worker node group (optional separate pool):**

```hcl
resource "aws_eks_node_group" "celery_workers" {
  cluster_name    = aws_eks_cluster.maptelli.name
  node_group_name = "celery-workers-${var.environment}"
  node_role_arn   = aws_iam_role.node.arn
  subnet_ids      = var.private_subnet_ids

  scaling_config {
    desired_size = 2
    max_size     = 6
    min_size     = 1
  }

  instance_types = ["t3.small"]

  labels = {
    workload = "celery"
  }

  taint {
    key    = "workload"
    value  = "celery"
    effect = "NO_SCHEDULE"
  }
}
```

EKS uses IRSA (IAM Roles for Service Accounts) -- new workloads need an `aws_iam_role` with the correct OIDC trust policy.

### Module: S3 + CloudFront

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

**Outputs:** `tile_bucket_name`, `cloudfront_domain`

### Module: Secrets Manager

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

EKS pods fetch secrets via the AWS Secrets Manager CSI driver or an init container that reads from Secrets Manager and populates environment variables.

### Environment Configs

**Dev** (`environments/dev/main.tf`):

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

**Staging** (`environments/staging/main.tf`): `node_desired_size=2`, `cache.t3.small`, `db.t3.medium`.

**Prod** (`environments/prod/main.tf`): `multi_az=true`, `db.r6g.large`, `cache.r6g.large`, `node_desired_size=3`, `node_max_size=10`.

### Terraform Workflow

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

### State Backend Bootstrap

The S3 state backend and DynamoDB lock table must be created manually before the first `terraform init`:

```bash
aws s3api create-bucket --bucket maptelli-terraform-state --region us-east-1
aws dynamodb create-table \
  --table-name maptelli-terraform-locks \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST
```

### External Dependencies

| Dependency | Purpose |
|------------|---------|
| AWS credentials | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` or IAM role |
| `maptelli-terraform-state` S3 bucket | Remote state backend -- create manually |
| `maptelli-terraform-locks` DynamoDB table | State locking -- create manually |
| `terraform-aws-modules/eks/aws ~> 20.0` | Community EKS module |
| Terraform >= 1.5.0 | Already required in providers.tf |

### Verification Checklist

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

---

## 3. Infrastructure Planning

### When to Use

Invoke for tasks like:
- Adding new AWS resources (RDS read replicas, EKS node groups, ElastiCache clusters)
- Validating existing Terraform modules before applying
- Searching the Terraform Registry for providers or modules
- Reviewing infrastructure changes before a production deploy
- Estimating cost impact of a proposed infrastructure change
- Generating Terraform code for a new environment (staging, production)

### MCP Servers Used

- **terraform** -- registry search, provider docs, module exploration, workspace management
- **filesystem** -- read and write Terraform files in `infrastructure/terraform/`

### Planning Workflow

**Step 1: Read existing Terraform files.**

Use the `filesystem` MCP to read current configuration before making changes. Check provider versions, AWS region, backend configuration (S3 state bucket), and variable definitions.

**Step 2: Search the Terraform Registry for needed resources.**

```
terraform: resolveProviderDocumentation
  provider: "hashicorp/aws"
  resource: "aws_rds_cluster"

terraform: searchModules
  query: "rds postgresql"
  provider: "aws"

terraform: moduleDetails
  namespace: "terraform-aws-modules"
  module: "rds"
  provider: "aws"
```

**Step 3: Generate Terraform code** following patterns in Section 2 above.

**Step 4: Validate configuration.**

Use the `terraform` MCP to validate the module or check for known issues. Check for:
- Required attributes missing
- Deprecated arguments (flag with a comment)
- Security group and subnet dependencies
- IAM role requirements

```
terraform: resolveProviderDocumentation
  provider: "hashicorp/aws"
  resource: "aws_db_instance"
  attribute: "replicate_source_db"
```

**Step 5: Review checklist before applying.**

- [ ] State backend is configured (S3 + DynamoDB lock) in `providers.tf`
- [ ] Variables for `environment`, `aws_region`, and VPC/subnet IDs are set
- [ ] Sensitive outputs (DB password, Redis auth token) use `sensitive = true`
- [ ] No hardcoded credentials -- all secrets via `aws_secretsmanager_secret` or SSM Parameter Store
- [ ] Tags include `Project = "maptelli"` and `ManagedBy = "terraform"` on every resource
- [ ] New resources have `lifecycle { prevent_destroy = true }` for stateful services (RDS, ElastiCache)
- [ ] `terraform plan` output reviewed -- confirm resource count matches intent

### Cost Estimation

For each new resource, provide a rough monthly cost estimate:

| Resource | Instance | Est. Monthly |
|----------|----------|-------------|
| RDS read replica | db.t3.medium | ~$60 |
| ElastiCache node | cache.t3.micro | ~$13 |
| EKS node (t3.small) | 2x | ~$30 |

Link to the [AWS Pricing Calculator](https://calculator.aws/) for exact estimates.

### RDS Read Replica Pattern (for analytics offloading)

```hcl
resource "aws_db_instance" "maptelli_replica" {
  identifier          = "maptelli-replica-${var.environment}"
  replicate_source_db = aws_db_instance.maptelli_primary.identifier
  instance_class      = "db.t3.medium"
  publicly_accessible = false

  tags = {
    Project     = "maptelli"
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}
```

### Key Constraints

- Terraform state is stored in S3 (check `providers.tf` for bucket name) -- never edit state directly
- The `terraform-mcp-server` toolset `registry` is enabled by default; `terraform` toolset requires HCP Terraform credentials
- Always target a non-production workspace first: `terraform workspace select staging`
- PostGIS extension on RDS is enabled via `aws_db_parameter_group` with `shared_preload_libraries = postgis` -- do not remove this
- EKS cluster uses IRSA (IAM Roles for Service Accounts) -- new workloads need an `aws_iam_role` with the correct OIDC trust policy

---

## 4. CI/CD (GitHub Actions)

### Overview

Three GitHub Actions workflows plus Dependabot:
1. **Backend CI** -- ruff, mypy, pytest with PostGIS + Redis services, 80% coverage gate
2. **Frontend CI** -- ESLint, TypeScript build, Jest
3. **Deploy** -- Docker build, ECR push, EKS rolling deploy (gated on CI pass)
4. **Dependabot** -- weekly dependency updates for npm, pip, and github-actions

### Backend CI (`.github/workflows/backend.yml`)

Triggers on push to `main` and PRs targeting `main` (paths: `backend/**`).

Services: PostgreSQL 15 with PostGIS (`postgis/postgis:15-3.3`), Redis 7 (`redis:7-alpine`).

```yaml
name: Backend CI

on:
  push:
    branches: [main]
    paths:
      - 'backend/**'
      - '.github/workflows/backend.yml'
  pull_request:
    branches: [main]
    paths:
      - 'backend/**'
      - '.github/workflows/backend.yml'

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgis/postgis:15-3.3
        env:
          POSTGRES_USER: maptelli
          POSTGRES_PASSWORD: maptelli_test
          POSTGRES_DB: maptelli_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    defaults:
      run:
        working-directory: backend

    env:
      DATABASE_URL: postgresql+asyncpg://maptelli:maptelli_test@localhost:5432/maptelli_test
      REDIS_URL: redis://localhost:6379/0
      SECRET_KEY: ci-test-secret-key-not-for-production
      ENVIRONMENT: test

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
          cache-dependency-path: backend/requirements.txt

      - name: Install dependencies
        run: pip install -r requirements.txt

      - name: Run ruff linter
        run: ruff check .

      - name: Run mypy type check
        run: mypy . --ignore-missing-imports --show-error-codes

      - name: Run pytest with coverage
        run: |
          pytest \
            --asyncio-mode=auto \
            -v \
            --tb=short \
            --cov=app \
            --cov-report=term-missing \
            --cov-report=xml \
            --cov-fail-under=80

      - name: Upload coverage report
        uses: codecov/codecov-action@v4
        if: always()
        with:
          file: backend/coverage.xml
          flags: backend
          fail_ci_if_error: false
```

### Frontend CI (`.github/workflows/frontend.yml`)

Triggers on push to `main` and PRs targeting `main` (paths: `frontend/**`).

```yaml
name: Frontend CI

on:
  push:
    branches: [main]
    paths:
      - 'frontend/**'
      - '.github/workflows/frontend.yml'
  pull_request:
    branches: [main]
    paths:
      - 'frontend/**'
      - '.github/workflows/frontend.yml'

jobs:
  test:
    runs-on: ubuntu-latest

    defaults:
      run:
        working-directory: frontend

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json

      - name: Install dependencies
        run: npm ci

      - name: Run ESLint
        run: npm run lint

      - name: TypeScript build check
        run: npm run build
        env:
          NEXT_PUBLIC_API_URL: http://localhost:8000
          NEXT_PUBLIC_MAPTILER_KEY: ci-placeholder

      - name: Run Jest tests
        run: npm run test -- --watchAll=false --coverage --passWithNoTests
        env:
          CI: true

      - name: Upload coverage report
        uses: codecov/codecov-action@v4
        if: always()
        with:
          file: frontend/coverage/lcov.info
          flags: frontend
          fail_ci_if_error: false
```

### Deploy (`.github/workflows/deploy.yml`)

Gated on both Backend CI and Frontend CI passing on `main`. Builds Docker images, pushes to ECR, deploys to EKS via rolling update.

```yaml
name: Deploy

on:
  workflow_run:
    workflows: ["Backend CI", "Frontend CI"]
    branches: [main]
    types: [completed]

jobs:
  deploy:
    runs-on: ubuntu-latest
    if: ${{ github.event.workflow_run.conclusion == 'success' }}

    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ secrets.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push backend image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          ECR_REPOSITORY: maptelli-backend
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG ./backend
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:latest ./backend
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:latest

      - name: Build and push frontend image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          ECR_REPOSITORY: maptelli-frontend
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build \
            --build-arg NEXT_PUBLIC_API_URL=${{ secrets.NEXT_PUBLIC_API_URL }} \
            --build-arg NEXT_PUBLIC_MAPTILER_KEY=${{ secrets.NEXT_PUBLIC_MAPTILER_KEY }} \
            -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG ./frontend
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG

      - name: Update kubeconfig
        run: aws eks update-kubeconfig --name ${{ secrets.EKS_CLUSTER_NAME }} --region ${{ secrets.AWS_REGION }}

      - name: Deploy to EKS
        env:
          IMAGE_TAG: ${{ github.sha }}
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
        run: |
          kubectl set image deployment/maptelli-backend \
            backend=$ECR_REGISTRY/maptelli-backend:$IMAGE_TAG
          kubectl set image deployment/maptelli-frontend \
            frontend=$ECR_REGISTRY/maptelli-frontend:$IMAGE_TAG
          kubectl rollout status deployment/maptelli-backend --timeout=300s
          kubectl rollout status deployment/maptelli-frontend --timeout=300s
```

### Dependabot (`.github/dependabot.yml`)

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/frontend"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 5
    labels:
      - "dependencies"
      - "frontend"

  - package-ecosystem: "pip"
    directory: "/backend"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 5
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
    labels:
      - "dependencies"
      - "ci"
```

### Required GitHub Secrets

**For deployment:**

| Secret | Purpose |
|--------|---------|
| `AWS_ACCESS_KEY_ID` | IAM key with ECR push and EKS deploy permissions |
| `AWS_SECRET_ACCESS_KEY` | Corresponding secret |
| `AWS_REGION` | e.g., `us-east-1` |
| `EKS_CLUSTER_NAME` | The EKS cluster name |
| `NEXT_PUBLIC_API_URL` | Production backend URL |
| `NEXT_PUBLIC_MAPTILER_KEY` | Production MapTiler key |

**Optional (for Celery workers in production):**

| Secret | Purpose |
|--------|---------|
| `SENDGRID_API_KEY` | Email alerts via SendGrid |
| `GOOGLE_ADS_CLIENT_ID` | Google Ads audience sync |
| `GOOGLE_ADS_CLIENT_SECRET` | Google Ads audience sync |
| `GOOGLE_ADS_DEVELOPER_TOKEN` | Google Ads audience sync |

Backend CI test values (`DATABASE_URL`, `REDIS_URL`, `SECRET_KEY`) are set directly in the workflow YAML -- no secrets needed.

### Branch Protection

Configure via GitHub CLI:

```bash
gh api repos/{owner}/maptelli/branches/main/protection \
  --method PUT \
  --field required_status_checks='{"strict":true,"contexts":["test (backend)","test (frontend)"]}' \
  --field enforce_admins=false \
  --field required_pull_request_reviews='{"required_approving_review_count":1}' \
  --field restrictions=null
```

Required status checks: `test (backend)` and `test (frontend)` -- these match the job names in the workflow files.

### Expected Output

```
.github/
  dependabot.yml
  workflows/
    backend.yml    -- pytest + mypy + ruff, PostGIS + Redis services, 80% coverage gate
    frontend.yml   -- ESLint + TypeScript build + Jest, npm ci cache
    deploy.yml     -- ECR push + EKS rolling deploy, gated on CI pass
```

### Common Issues and Fixes

| Issue | Cause | Fix |
|---|---|---|
| PostGIS service container not ready when pytest starts | `pg_isready` passes but PostGIS init still running | Add a `sleep 5` step or use `pg_isready` in a retry loop in the test setup fixture |
| `npm ci` fails with lockfile mismatch | `package-lock.json` out of sync with `package.json` | Ensure lockfile is committed and in sync; if in `.gitignore`, remove it or use `npm install --frozen-lockfile` |
| `next build` fails in CI due to missing env vars | `NEXT_PUBLIC_*` variables baked at build time | Pass all required `NEXT_PUBLIC_*` variables as `env:` in the build step; use placeholder values for non-secret vars |
| ECR push fails with `UnauthorizedException` | IAM permissions | Ensure IAM user has `AmazonEC2ContainerRegistryPowerUser` managed policy |
| `workflow_run` deploy fires when CI failed | Missing condition | The `if: github.event.workflow_run.conclusion == 'success'` condition prevents this; consider a unified `all-ci-pass` job for both workflows |
| Dependabot PRs accumulate | Too many open PRs | `open-pull-requests-limit: 5` per ecosystem; enable auto-merge for passing Dependabot PRs |
