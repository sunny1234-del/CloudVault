output "app_public_ip" {
  description = "Public IP address of the application server."
  value       = aws_eip.app.public_ip
}

output "app_instance_id" {
  description = "Use with: aws ssm start-session --target <id>"
  value       = aws_instance.app.id
}

output "s3_bucket_name" {
  description = "Value for S3_BUCKET_NAME."
  value       = aws_s3_bucket.files.bucket
}

output "db_endpoint" {
  description = "Host and port of the RDS database, for DATABASE_URL."
  value       = aws_db_instance.main.endpoint
}
