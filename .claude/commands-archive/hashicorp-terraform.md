---
name: hashicorp-terraform
description: HashiCorp's official Terraform code generation and module patterns — use when writing, reviewing, or completing Terraform HCL in infrastructure/terraform/. Covers AWS provider, module structure, variables, outputs, and best practices.
metadata:
  author: hashicorp
  version: "1.0.0"
  source: https://github.com/hashicorp/agent-skills
---

# HashiCorp Terraform Best Practices

Official Terraform guidance from HashiCorp. Apply when working in `infrastructure/terraform/`.

## When to Apply

- Writing new Terraform modules for Maptelli's AWS stack
- Reviewing HCL for security or correctness issues
- Generating resource configurations (RDS, EKS, ElastiCache, S3)
- Creating module abstractions

## Module Structure (Standard)

```
infrastructure/terraform/
├── modules/
│   ├── vpc/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   └── outputs.tf
│   ├── rds/          # PostgreSQL/PostGIS
│   ├── elasticache/  # Redis
│   ├── eks/          # Kubernetes cluster
│   └── s3/           # Tile storage + CloudFront
└── environments/
    ├── dev/main.tf
    ├── staging/main.tf
    └── prod/main.tf
```

## Code Generation Rules

### Resource Naming
```hcl
# Format: {project}-{env}-{resource}
resource "aws_db_instance" "maptelli_prod_postgres" {
  identifier = "maptelli-${var.environment}-postgres"
}
```

### Variables Always Typed
```hcl
variable "environment" {
  type        = string
  description = "Deployment environment: dev, staging, prod"
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "Environment must be dev, staging, or prod."
  }
}
```

### Outputs Required for Cross-Module References
```hcl
output "db_endpoint" {
  description = "RDS PostgreSQL endpoint"
  value       = aws_db_instance.maptelli.endpoint
  sensitive   = false
}
```

### Sensitive Values via AWS Secrets Manager
```hcl
# NEVER hardcode — use Secrets Manager
data "aws_secretsmanager_secret_version" "db_password" {
  secret_id = "maptelli/${var.environment}/db-password"
}
```

### Prevent Accidental Destruction in Prod
```hcl
lifecycle {
  prevent_destroy = var.environment == "prod"
}
```

## PostGIS RDS Configuration

```hcl
resource "aws_db_instance" "postgres" {
  engine         = "postgres"
  engine_version = "15.4"
  instance_class = var.environment == "prod" ? "db.r6g.large" : "db.t3.medium"

  # PostGIS requires these parameter groups
  parameter_group_name = aws_db_parameter_group.postgis.name

  multi_az = var.environment == "prod"
}

resource "aws_db_parameter_group" "postgis" {
  family = "postgres15"
  parameter {
    name  = "shared_preload_libraries"
    value = "pg_stat_statements,postgis"
  }
}
```

## State Management

```hcl
terraform {
  backend "s3" {
    bucket         = "maptelli-terraform-state"
    key            = "${var.environment}/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "maptelli-terraform-locks"
    encrypt        = true
  }
}
```

## Registry Search via Terraform MCP

Use the terraform MCP server to search for modules:
```
# Search for AWS VPC modules
terraform MCP: search_modules(query="vpc", provider="aws")

# Get provider documentation
terraform MCP: get_provider_details(name="hashicorp/aws")
```
