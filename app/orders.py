import logging
import re
import uuid
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app import payments
from app.models import Order, OrderItem, ProductVariant, ShippingRate, User

PENDING = "pending_payment"
PAID = "paid"
PACKED = "packed"
SHIPPED = "shipped"
DELIVERED = "delivered"
EXPIRED = "expired"
CANCELLED = "cancelled"
NEEDS_REFUND = "needs_refund"
REFUND_PENDING = "refund_pending"
REFUNDED = "refunded"
REFUND_FAILED = "refund_failed"

FULFILMENT_FLOW = [PAID, PACKED, SHIPPED, DELIVERED]
PAID_OR_LATER = {PAID, PACKED, SHIPPED, DELIVERED, NEEDS_REFUND, REFUND_PENDING, REFUNDED, REFUND_FAILED}
REFUNDABLE = {PAID, PACKED, SHIPPED, DELIVERED, NEEDS_REFUND, REFUND_FAILED}

UNPAID_EXPIRY_MINUTES = 30
MAX_PENDING_PER_USER = 3
MAX_QTY_PER_LINE = 10
PHONE_RE = re.compile(r"^[0-9+()\- ]{7,20}$")


def new_reference() -> str:
    return "ord_" + uuid.uuid4().hex


def short_ref(order: Order) -> str:
    return order.reference[4:12].upper()


def release_order_stock(db: Session, order: Order) -> None:
    if not order.stock_reserved:
        return
    for item in order.items:
        variant = (
            db.query(ProductVariant)
            .filter(ProductVariant.id == item.variant_id)
            .with_for_update()
            .first()
        )
        if variant:
            variant.stock += item.quantity
    order.stock_reserved = False


def reserve_order_stock(db: Session, order: Order) -> bool:
    if order.stock_reserved:
        return True
    taken = []
    for item in order.items:
        variant = (
            db.query(ProductVariant)
            .filter(ProductVariant.id == item.variant_id)
            .with_for_update()
            .first()
        )
        if variant is None or variant.stock < item.quantity:
            return False
        taken.append((variant, item.quantity))
    for variant, quantity in taken:
        variant.stock -= quantity
    order.stock_reserved = True
    return True


def build_order(
    db: Session,
    user: User,
    lines,
    rate_id,
    recipient_name: str,
    recipient_phone: str,
    delivery_area: str,
    collection_point: str,
) -> Order:
    name = (recipient_name or "").strip()
    phone = (recipient_phone or "").strip()
    area = (delivery_area or "").strip()
    point = (collection_point or "").strip()
    if not name or not area or not point:
        raise HTTPException(status_code=400, detail="Please fill in your name, delivery area and collection point.")
    if not PHONE_RE.match(phone):
        raise HTTPException(status_code=400, detail="Please enter a valid phone number.")
    pending = db.query(Order).filter(Order.user_id == user.id, Order.status == PENDING).count()
    if pending >= MAX_PENDING_PER_USER:
        raise HTTPException(
            status_code=400,
            detail="You have unpaid orders. Pay for them or wait a few minutes for them to expire.",
        )
    quantities = {}
    for variant_id, quantity in lines:
        quantities[variant_id] = quantities.get(variant_id, 0) + quantity
    if any(q > MAX_QTY_PER_LINE for q in quantities.values()):
        raise HTTPException(status_code=400, detail="You can order at most 10 of one item.")
    rate = (
        db.query(ShippingRate)
        .filter(ShippingRate.id == rate_id, ShippingRate.is_active.is_(True))
        .first()
    )
    if not rate:
        raise HTTPException(status_code=400, detail="Please choose a delivery option.")
    variants = (
        db.query(ProductVariant)
        .filter(ProductVariant.id.in_(list(quantities.keys())))
        .with_for_update()
        .all()
    )
    by_id = {v.id: v for v in variants}
    order = Order(
        reference=new_reference(),
        user_id=user.id,
        status=PENDING,
        delivery_method=rate.method,
        shipping_label=rate.label,
        shipping_cents=rate.price_cents,
        recipient_name=name,
        recipient_phone=phone,
        delivery_area=area,
        collection_point=point,
        stock_reserved=True,
        subtotal_cents=0,
        total_cents=0,
    )
    subtotal = 0
    for variant_id, quantity in quantities.items():
        variant = by_id.get(variant_id)
        product = variant.product if variant else None
        if variant is None or product is None or not product.is_active:
            raise HTTPException(status_code=400, detail="One of the items is no longer available.")
        label = product.name + " (" + variant.label + ")"
        if variant.stock <= 0:
            raise HTTPException(status_code=400, detail=label + " is sold out.")
        if variant.stock < quantity:
            raise HTTPException(status_code=400, detail="Only " + str(variant.stock) + " left of " + label + ".")
        subtotal += product.price_cents * quantity
        order.items.append(
            OrderItem(
                variant_id=variant.id,
                product_name=product.name,
                variant_label=variant.label,
                unit_price_cents=product.price_cents,
                quantity=quantity,
            )
        )
    for variant_id, quantity in quantities.items():
        by_id[variant_id].stock -= quantity
    order.subtotal_cents = subtotal
    order.total_cents = subtotal + rate.price_cents
    db.add(order)
    db.commit()
    db.refresh(order)
    return order


def mark_order_paid(db: Session, order: Order, amount_cents, currency) -> str:
    if order.status in PAID_OR_LATER:
        return "already_paid"
    try:
        amount_ok = int(amount_cents) == order.total_cents
    except (TypeError, ValueError):
        amount_ok = False
    if not amount_ok or (currency or "").upper() != payments.CURRENCY:
        logging.warning("Payment for order %s did not match the order total or currency.", order.reference)
        return "mismatch"
    reserved = True if order.status == PENDING else reserve_order_stock(db, order)
    order.status = PAID if reserved else NEEDS_REFUND
    order.paid_at = datetime.utcnow()
    db.commit()
    if not reserved:
        logging.warning("Order %s was paid after it expired and stock ran out: refund needed.", order.reference)
    return order.status


def expire_unpaid_orders(db: Session, max_age_minutes: int = UNPAID_EXPIRY_MINUTES, now=None) -> int:
    cutoff = (now or datetime.utcnow()) - timedelta(minutes=max_age_minutes)
    stale = db.query(Order).filter(Order.status == PENDING, Order.created_at <= cutoff).all()
    for order in stale:
        release_order_stock(db, order)
        order.status = EXPIRED
    if stale:
        db.commit()
    return len(stale)
