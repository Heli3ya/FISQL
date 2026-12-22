from fastapi import APIRouter
from app.api.v1 import analytics, auth, checks, contracts, customers, defense, portal, products, wallets

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(portal.router)
api_router.include_router(customers.router)
api_router.include_router(wallets.router)
api_router.include_router(products.router)
api_router.include_router(contracts.router)
api_router.include_router(checks.router)
api_router.include_router(analytics.router)
api_router.include_router(defense.router)