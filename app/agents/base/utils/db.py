import logging
import os
from contextlib import asynccontextmanager
from typing import Any, AsyncGenerator, Dict
from urllib.parse import quote_plus

from dotenv import load_dotenv
from prisma import Prisma

load_dotenv()

import json

import boto3
from botocore.exceptions import ClientError

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def load_db_secrets() -> Dict[str, str]:
    """
    Load database secrets from AWS Secrets Manager.

    Returns:
        Dict containing database credentials with keys:
        - password
        - dbname
        - port
        - host
        - username

    Raises:
        Exception: If secret retrieval fails
    """
    secret_name = os.getenv("DB_SECRET_NAME")
    region_name = os.getenv("AWS_REGION", "us-east-1")

    if not secret_name:
        raise ValueError("DB_SECRET_NAME environment variable is not set")

    # Create a Secrets Manager client
    session = boto3.session.Session()
    client = session.client(service_name="secretsmanager", region_name=region_name)

    try:
        logger.info(f"Retrieving secret: {secret_name} from region: {region_name}")
        get_secret_value_response = client.get_secret_value(SecretId=secret_name)
    except ClientError as e:
        logger.error(f"Failed to retrieve secret: {e}")
        raise Exception(f"Unable to retrieve database secrets: {e}")

    # Parse and return the secret
    secret_string = get_secret_value_response.get("SecretString", "")

    if not secret_string:
        logger.error("Secret string is empty")
        raise ValueError(f"Secret '{secret_name}' exists but contains no data")

    logger.info(f"Secret string length: {len(secret_string)}")
    logger.debug(f"Secret string preview: {secret_string[:100]}...")

    try:
        secret_dict = json.loads(secret_string)
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse secret as JSON: {e}")
        logger.error(f"Secret content: {secret_string}")
        raise ValueError(
            f"Secret '{secret_name}' is not valid JSON. "
            f"Ensure the secret is stored as a key-value JSON object with keys: "
            f"password, dbname, port, host, username"
        )

    # Validate required keys (password not required for IAM auth)
    required_keys = ["dbname", "port", "host"]
    missing_keys = [key for key in required_keys if key not in secret_dict]

    if missing_keys:
        logger.error(f"Secret is missing required keys: {missing_keys}")
        logger.error(f"Available keys: {list(secret_dict.keys())}")
        raise ValueError(
            f"Secret '{secret_name}' is missing required keys: {missing_keys}. "
            f"Available keys: {list(secret_dict.keys())}"
        )

    logger.info("Successfully loaded database secrets")
    return secret_dict


def generate_iam_auth_token(host: str, port: int, username: str) -> str:
    """
    Generate an IAM authentication token for RDS.

    Args:
        host: RDS endpoint hostname
        port: RDS port
        username: Database username (must have rds_iam role)

    Returns:
        IAM authentication token (valid for 15 minutes)
    """
    region_name = os.getenv("AWS_REGION", "us-east-1")

    rds_client = boto3.client("rds", region_name=region_name)
    token = rds_client.generate_db_auth_token(
        DBHostname=host, Port=port, DBUsername=username
    )

    logger.info(f"Generated IAM auth token for {username}@{host}:{port}")
    return token


def get_database_url() -> str:
    """
    Get the database URL with IAM authentication token.

    Returns:
        PostgreSQL connection URL with IAM token
    """
    if os.getenv("ENV", "PROD") == "LOCAL":
        return os.getenv("DATABASE_URL", "")

    db_secrets = load_db_secrets()
    host = db_secrets["host"]
    port = int(db_secrets["port"])
    dbname = db_secrets["dbname"]

    # Use IAM authentication with iam_user
    username = "iam_user"
    token = generate_iam_auth_token(host, port, username)
    encoded_token = quote_plus(token)

    # SSL is required for IAM authentication
    database_url = (
        f"postgresql://{username}:{encoded_token}@{host}:{port}/{dbname}"
        f"?schema=platformdb&connect_timeout=30&sslmode=require"
    )

    return database_url


@asynccontextmanager
async def get_db() -> AsyncGenerator[Prisma, None]:
    """
    Async context manager for database connections.
    Automatically acquires and releases a Prisma client for each operation.

    Usage:
        async with get_db() as db:
            threads = await db.thread.find_many(where={"user_id": user_id})

    Yields:
        Connected Prisma client instance
    """
    database_url = get_database_url()
    db = Prisma(datasource={"url": database_url})

    try:
        await db.connect()
        logger.info("get_db() ACQUIRED database connection")
        yield db
    finally:
        await db.disconnect()
        logger.info("get_db() RELEASED database connection")
