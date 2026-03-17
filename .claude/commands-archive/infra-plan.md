---
name: infra-plan
description: Plan, validate, or extend the Maptelli AWS infrastructure using the Terraform MCP server and HashiCorp registry
---

# Infrastructure Planning Skill

Use this skill when asked to plan, validate, or extend the Maptelli AWS infrastructure using Terraform.

## When to use

Invoke this skill for tasks like:
- Adding new AWS resources (RDS read replicas, EKS node groups, ElastiCache clusters)
- Validating existing Terraform modules before applying
- Searching the Terraform Registry for providers or modules
- Reviewing infrastructure changes before a production deploy
- Estimating cost impact of a proposed infrastructure change
- Generating Terraform code for a new environment (staging, production)

## MCP servers used

- **terraform** — registry search, provider docs, module exploration, workspace management
- **filesystem** — read and write Terraform files in `infrastructure/terraform/`

---

## Project infrastructure layout

```
infrastructure/
├── terraform/
│   └── providers.tf          # AWS provider configuration
├── map-server/
│   ├── docker-compose.yml    # Local tile server (PostGIS + Martin tile server)
│   └── generate-tiles.sh     # MBTiles generation script
```

Current AWS services (from providers.tf and architecture docs):
- **RDS** — PostgreSQL 15 with PostGIS extension (primary + read replica)
- **EKS** — Kubernetes cluster for FastAPI backend and Celery workers
- **ElastiCache** — Redis cluster (Celery broker + response cache)
- **S3** — Property media, bulk import staging, tile data
- **CloudFront** — CDN for frontend and map tiles

---

## Workflow

### Step 1: Read existing Terraform files

Use the `filesystem` MCP to read current configuration before making any changes.

```
filesystem: read infrastructure/terraform/providers.tf
```

Check: provider versions, AWS region, backend configuration (S3 state bucket), and any variable definitions.

### Step 2: Search the Terraform Registry for needed resources

Use the `terraform` MCP registry tools to find the right modules and provider documentation.

**Search for a provider resource:**
```
terraform: resolveProviderDocumentation
  provider: "hashicorp/aws"
  resource: "aws_rds_cluster"
```

**Search for a community module:**
```
terraform: searchModules
  query: "rds postgresql"
  provider: "aws"
```

**Get module details:**
```
terraform: moduleDetails
  namespace: "terraform-aws-modules"
  module: "rds"
  provider: "aws"
```

### Step 3: Generate Terraform code

Follow these patterns for the Maptelli stack:

**RDS read replica (for analytics offloading):**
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

**ElastiCache Redis cluster:**
```hcl
resource "aws_elasticache_replication_group" "maptelli_redis" {
  replication_group_id = "maptelli-redis-${var.environment}"
  description          = "Maptelli Redis - Celery broker and API cache"
  node_type            = "cache.t3.micro"
  num_cache_clusters   = 2
  automatic_failover_enabled = true
  engine_version       = "7.x"
  port                 = 6379
  subnet_group_name    = aws_elasticache_subnet_group.maptelli.name
  security_group_ids   = [aws_security_group.redis.id]

  tags = {
    Project     = "maptelli"
    Environment = var.environment
  }
}
```

**EKS node group for Celery workers:**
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

### Step 4: Validate configuration

Use the `terraform` MCP to validate the module or check for known issues with the provider configuration.

```
terraform: resolveProviderDocumentation
  provider: "hashicorp/aws"
  resource: "aws_db_instance"
  attribute: "replicate_source_db"
```

Check for:
- Required attributes missing
- Deprecated arguments (flag with a comment)
- Security group and subnet dependencies
- IAM role requirements

### Step 5: Review checklist before applying

Present this checklist to the user before any `terraform apply`:

- [ ] State backend is configured (S3 + DynamoDB lock) in `providers.tf`
- [ ] Variables for `environment`, `aws_region`, and VPC/subnet IDs are set
- [ ] Sensitive outputs (DB password, Redis auth token) use `sensitive = true`
- [ ] No hardcoded credentials — all secrets via `aws_secretsmanager_secret` or SSM Parameter Store
- [ ] Tags include `Project = "maptelli"` and `ManagedBy = "terraform"` on every resource
- [ ] New resources have `lifecycle { prevent_destroy = true }` for stateful services (RDS, ElastiCache)
- [ ] `terraform plan` output reviewed — confirm resource count matches intent

### Step 6: Estimate cost impact

For each new resource, provide a rough monthly cost estimate:

| Resource | Instance | Est. Monthly |
|----------|----------|-------------|
| RDS read replica | db.t3.medium | ~$60 |
| ElastiCache node | cache.t3.micro | ~$13 |
| EKS node (t3.small) | 2x | ~$30 |

Link to the [AWS Pricing Calculator](https://calculator.aws/) for exact estimates.

---

## Key constraints

- Terraform state is stored in S3 (check `providers.tf` for bucket name) — never edit state directly
- The `terraform-mcp-server` toolset `registry` is enabled by default; `terraform` toolset requires HCP Terraform credentials
- Always target a non-production workspace first: `terraform workspace select staging`
- PostGIS extension on RDS is enabled via a `aws_db_parameter_group` with `shared_preload_libraries = postgis` — do not remove this
- EKS cluster uses IRSA (IAM Roles for Service Accounts) — new workloads need an `aws_iam_role` with the correct OIDC trust policy
