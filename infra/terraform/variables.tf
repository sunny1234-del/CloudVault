variable "aws_region" {
  description = "AWS region for every resource."
  type        = string
  default     = "ap-south-1"
}

variable "project" {
  description = "Short name used as a prefix for resource names."
  type        = string
  default     = "cloudvault"
}

variable "instance_type" {
  description = "EC2 instance type for the application server."
  type        = string
  default     = "t3.micro"
}

variable "db_instance_class" {
  description = "RDS instance class."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_username" {
  description = "Master username for the RDS database."
  type        = string
  default     = "cloudvault_user"
}

variable "db_password" {
  description = "Master password for the RDS database. Pass it with TF_VAR_db_password, never commit it."
  type        = string
  sensitive   = true
}

variable "app_origin" {
  description = "Public URL of the app (for S3 CORS), for example https://vault.example.com."
  type        = string
}

variable "db_skip_final_snapshot" {
  description = "Set to false for a real deployment so a snapshot is taken when the database is destroyed."
  type        = bool
  default     = true
}
