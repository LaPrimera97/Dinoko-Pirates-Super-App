import os
import logging
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
from supabase import create_client, Client

from app.database import SessionLocal
from app.models import Status
from app.orders import expire_unpaid_orders

logger = logging.getLogger("dinoko.scheduler")

POST_MEDIA_BUCKET = "post-media"

_supabase_admin: Client = create_client(
    os.environ.get("SUPABASE_URL"),
    os.environ.get("SUPABASE_SERVICE_ROLE_KEY"),
)


def _storage_path_from_url(media_url: str):
    """Extract the storage object path from a Supabase public URL."""
    if not media_url:
        return None
    from urllib.parse import urlparse
    path_only = urlparse(media_url).path  # drops any ?query string
    marker = f"/{POST_MEDIA_BUCKET}/"
    if marker not in path_only:
        return None
    return path_only.split(marker, 1)[1]


def cleanup_expired_statuses():
    db = SessionLocal()
    try:
        expired = db.query(Status).filter(Status.expires_at <= datetime.utcnow()).all()
        if not expired:
            logger.info("Status cleanup: nothing expired.")
            return

        deleted_count = 0
        for status in expired:
            path = _storage_path_from_url(status.media_url)
            if path:
                try:
                    _supabase_admin.storage.from_(POST_MEDIA_BUCKET).remove([path])
                except Exception as e:
                    logger.warning(f"Status {status.id}: storage delete failed ({e}), deleting DB row anyway.")
            db.delete(status)
            deleted_count += 1

        db.commit()
        logger.info(f"Status cleanup: removed {deleted_count} expired status(es).")
    finally:
        db.close()


def cleanup_unpaid_orders():
    db = SessionLocal()
    try:
        count = expire_unpaid_orders(db)
        if count:
            logger.info(f"Order cleanup: expired {count} unpaid order(s).")
    except Exception as e:
        db.rollback()
        logger.warning(f"Order cleanup failed ({e}).")
    finally:
        db.close()


scheduler = BackgroundScheduler()


def start_scheduler():
    scheduler.add_job(
        cleanup_expired_statuses,
        trigger=CronTrigger(minute=0),  # runs every hour, on the hour
        id="cleanup_expired_statuses",
        replace_existing=True,
    )
    scheduler.add_job(
        cleanup_unpaid_orders,
        trigger=IntervalTrigger(minutes=10),
        id="cleanup_unpaid_orders",
        replace_existing=True,
    )
    scheduler.start()
    logger.info("Scheduler started: status cleanup will run hourly.")
