"""SMTP email delivery for CloudVault."""

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger("cloudvault")


def send_email(*, recipient: str, subject: str, body: str) -> None:
    """Send an email using configured SMTP credentials."""

    if not settings.SMTP_HOST or not settings.SMTP_FROM_EMAIL:
        if not settings.is_production:
            logger.warning(
                "DEV ONLY - Email to %s | Subject: %s | Body: %s",
                recipient,
                subject,
                body,
            )
            return

        raise RuntimeError("SMTP email delivery is not configured.")

    message = EmailMessage()
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            server.ehlo()

            if settings.SMTP_USE_TLS:
                server.starttls()
                server.ehlo()

            if settings.SMTP_USERNAME:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)

            server.send_message(message)

    except (OSError, smtplib.SMTPException):
        logger.exception("Failed to send email to %s", recipient)
        raise
