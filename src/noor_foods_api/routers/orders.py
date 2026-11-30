from decimal import Decimal
from typing import Any

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import text
from sqlmodel import Field, SQLModel, select

from ..dependencies import SessionDep
from ..models import Product

router = APIRouter(prefix="/orders", tags=["orders"])


class OrderItemCreate(SQLModel):
    product_id: int
    quantity: int = Field(gt=0, le=50)


class OrderCreate(SQLModel):
    customer_name: str = Field(min_length=2, max_length=120)
    customer_email: str = Field(min_length=5, max_length=255)
    phone: str | None = Field(default=None, max_length=30)
    city_id: int = Field(default=1, gt=0)
    items: list[OrderItemCreate] = Field(min_length=1, max_length=100)


class OrderRead(SQLModel):
    order_id: int
    status: str
    subtotal: Decimal
    delivery_fee: Decimal
    total: Decimal


class OrderStatusRead(SQLModel):
    order_id: int
    status: str


@router.get("/{order_id}", response_model=OrderStatusRead)
def get_order_status(order_id: int, session: SessionDep) -> Any:
    order = session.exec(
        text("SELECT order_id, status FROM orders WHERE order_id = :order_id"),
        params={"order_id": order_id},
    ).first()

    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    return {"order_id": order[0], "status": order[1]}


@router.post("", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate, session: SessionDep) -> Any:
    quantities: dict[int, int] = {}
    for item in payload.items:
        quantities[item.product_id] = (
            quantities.get(item.product_id, 0) + item.quantity
        )

    with session.begin():
        products = list(
            session.exec(
                select(Product).where(Product.product_id.in_(quantities.keys()))
            ).all()
        )
        products_by_id = {product.product_id: product for product in products}
        missing = set(quantities) - set(products_by_id)
        if missing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product not found: {sorted(missing)[0]}",
            )

        for product_id, quantity in quantities.items():
            product = products_by_id[product_id]
            if product.is_discontinued or product.stock_quantity < quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Not enough stock for {product.name}",
                )

        customer_row = session.exec(
            text(
                """INSERT INTO customers (
                       full_name, email, phone, city_id, signed_up_at
                   ) VALUES (:name, :email, :phone, :city_id, now())
                   ON CONFLICT (email) DO UPDATE SET
                       full_name = EXCLUDED.full_name,
                       phone = EXCLUDED.phone,
                       city_id = EXCLUDED.city_id
                   RETURNING customer_id"""
            ),
            params={
                "name": payload.customer_name,
                "email": payload.customer_email,
                "phone": payload.phone,
                "city_id": payload.city_id,
            },
        ).one()
        customer_id = customer_row[0]
        subtotal = sum(
            (products_by_id[product_id].unit_price * quantity)
            for product_id, quantity in quantities.items()
        )
        delivery_fee = (
            Decimal("0") if subtotal >= Decimal("2500") else Decimal("150")
        )
        order_row = session.exec(
            text(
                """INSERT INTO orders (
                       customer_id, ordered_at, status, delivery_fee
                   )
                   VALUES (:customer_id, now(), 'pending', :delivery_fee)
                   RETURNING order_id"""
            ),
            params={"customer_id": customer_id, "delivery_fee": delivery_fee},
        ).one()
        order_id = order_row[0]

        for product_id, quantity in quantities.items():
            product = products_by_id[product_id]
            session.exec(
                text(
                    """INSERT INTO order_items (
                           order_id, product_id, quantity, unit_price
                       ) VALUES (
                           :order_id, :product_id, :quantity, :unit_price
                       )"""
                ),
                params={
                    "order_id": order_id,
                    "product_id": product_id,
                    "quantity": quantity,
                    "unit_price": product.unit_price,
                },
            )
            product.stock_quantity -= quantity
            session.add(product)

    return {
        "order_id": order_id,
        "status": "pending",
        "subtotal": subtotal,
        "delivery_fee": delivery_fee,
        "total": subtotal + delivery_fee,
    }
