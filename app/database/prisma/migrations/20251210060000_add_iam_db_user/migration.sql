-- Create IAM database user for RDS IAM authentication
-- This user does not have a password - authentication is via IAM tokens
-- Must be run by the master postgres user

-- Create the IAM user (no password needed for IAM auth)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'iam_user') THEN
        CREATE USER iam_user WITH LOGIN;
    END IF;
END
$$;

-- Grant the rds_iam role (required for IAM authentication)
GRANT rds_iam TO iam_user;

-- Grant connection privilege to the database
GRANT CONNECT ON DATABASE platformdb TO iam_user;

-- Grant permissions on the platformdb schema
GRANT USAGE ON SCHEMA platformdb TO iam_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA platformdb TO iam_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA platformdb TO iam_user;

-- Ensure future tables/sequences are also accessible
ALTER DEFAULT PRIVILEGES IN SCHEMA platformdb GRANT ALL ON TABLES TO iam_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA platformdb GRANT ALL ON SEQUENCES TO iam_user;
