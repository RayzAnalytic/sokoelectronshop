import logging

from django.contrib.auth import get_user_model
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from authentication.models import Role as AuthRole

from .constants import ROLE_ADMIN
from .models import StaffProfile

logger = logging.getLogger(__name__)
User = get_user_model()


@receiver(post_save, sender=StaffProfile)
def sync_auth_user_on_staff_profile_save(sender, instance, **kwargs):
    try:
        user_id = instance.user_id
        if not user_id:
            return
        if not User.objects.filter(pk=user_id).exists():
            return

        is_admin_role = instance.role == ROLE_ADMIN
        target_auth_role = AuthRole.OWNER if is_admin_role else AuthRole.STAFF

        current = User.objects.filter(pk=user_id).values("role", "is_staff").first()
        if current is None:
            return

        updates = {}
        if current["role"] != target_auth_role:
            updates["role"] = target_auth_role
        if not current["is_staff"]:
            updates["is_staff"] = True
        if updates:
            User.objects.filter(pk=user_id).update(**updates)
    except Exception:
        logger.exception(
            "Failed to sync auth user for StaffProfile %s", instance.pk,
        )


@receiver(post_delete, sender=StaffProfile)
def sync_auth_user_on_staff_profile_delete(sender, instance, **kwargs):
    try:
        user_id = instance.user_id
        if not user_id:
            return
        if not User.objects.filter(pk=user_id).exists():
            return
        User.objects.filter(pk=user_id).update(
            role=AuthRole.CUSTOMER,
            is_staff=False,
        )
    except Exception:
        logger.exception(
            "Failed to demote auth user after StaffProfile %s delete", instance.pk,
        )