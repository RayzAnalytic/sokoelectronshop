from rest_framework.permissions import BasePermission

from .models import PosCashier


def _active_cashier(user):
    if not user or not user.is_authenticated:
        return None
    return PosCashier.objects.filter(user=user, active=True).first()


def _is_manager_or_superuser(user, cashier) -> bool:
    if getattr(user, "is_superuser", False):
        return True
    if not cashier:
        return False
    return cashier.role in {
        PosCashier.Role.POS_ADMIN,
        PosCashier.Role.POS_MANAGER,
    }


class IsAdminOrPosCashier(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if getattr(user, "is_superuser", False) or getattr(user, "is_staff", False):
            return True
        return _active_cashier(user) is not None


class IsPosManagerOrAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if getattr(user, "is_superuser", False):
            return True
        cashier = _active_cashier(user)
        if cashier:
            return cashier.role in {
                PosCashier.Role.POS_ADMIN,
                PosCashier.Role.POS_MANAGER,
            }
        return bool(getattr(user, "is_staff", False))


class CanApplyPosDiscount(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        cashier = _active_cashier(user)
        if _is_manager_or_superuser(user, cashier):
            return True
        return bool(cashier and cashier.can_apply_discounts)


class CanProcessPosReturn(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        cashier = _active_cashier(user)
        if _is_manager_or_superuser(user, cashier):
            return True
        return bool(cashier and cashier.can_process_returns)


class CanProcessPosRefund(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        cashier = _active_cashier(user)
        if _is_manager_or_superuser(user, cashier):
            return True
        return bool(cashier and cashier.can_process_refunds)


class CanManagePosCashDrawer(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        cashier = _active_cashier(user)
        if _is_manager_or_superuser(user, cashier):
            return True
        return bool(cashier and cashier.can_manage_cash_drawer)


class CanVoidPosTransaction(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        cashier = _active_cashier(user)
        if _is_manager_or_superuser(user, cashier):
            return True
        return bool(cashier and cashier.can_void_transactions)