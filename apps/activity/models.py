from django.db import models
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType

from core.models import TimeStampedModel


class Activity(TimeStampedModel):
    class Action(models.TextChoices):
        CREATED = 'created', 'Created'
        UPDATED = 'updated', 'Updated'
        DELETED = 'deleted', 'Deleted'
        STATUS_CHANGED = 'status_changed', 'Status Changed'
        ASSIGNED = 'assigned', 'Assigned'
        COMMENTED = 'commented', 'Commented'
        ATTACHED = 'attached', 'Attached'
        SUBMITTED = 'submitted', 'Submitted'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    actor = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='activities'
    )
    action = models.CharField(max_length=20, choices=Action.choices)
    description = models.TextField(blank=True)

    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveIntegerField()
    content_object = GenericForeignKey('content_type', 'object_id')

    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='activities'
    )

    changes = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = 'activities'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['content_type', 'object_id']),
            models.Index(fields=['project', '-created_at']),
        ]
        verbose_name_plural = 'activities'

    def __str__(self):
        return f"{self.actor} {self.action} {self.content_type.model}"


class ActivityService:
    @classmethod
    def log(cls, actor, action, obj, description='', changes=None, project=None):
        content_type = ContentType.objects.get_for_model(obj)

        if project is None and hasattr(obj, 'project'):
            project = obj.project

        return Activity.objects.create(
            actor=actor,
            action=action,
            content_type=content_type,
            object_id=obj.pk,
            description=description,
            project=project,
            changes=changes or {},
        )

    @classmethod
    def log_create(cls, actor, obj, project=None):
        model_name = obj._meta.model_name
        return cls.log(
            actor=actor,
            action=Activity.Action.CREATED,
            obj=obj,
            description=f"Created {model_name}: {obj}",
            project=project,
        )

    @classmethod
    def log_update(cls, actor, obj, changes, project=None):
        model_name = obj._meta.model_name
        return cls.log(
            actor=actor,
            action=Activity.Action.UPDATED,
            obj=obj,
            description=f"Updated {model_name}: {obj}",
            changes=changes,
            project=project,
        )

    @classmethod
    def log_status_change(cls, actor, obj, old_status, new_status, project=None):
        return cls.log(
            actor=actor,
            action=Activity.Action.STATUS_CHANGED,
            obj=obj,
            description=f"Changed status from {old_status} to {new_status}",
            changes={'old_status': old_status, 'new_status': new_status},
            project=project,
        )

    @classmethod
    def log_assignment(cls, actor, obj, assignee, project=None):
        assignee_name = assignee.full_name if assignee else 'Unassigned'
        return cls.log(
            actor=actor,
            action=Activity.Action.ASSIGNED,
            obj=obj,
            description=f"Assigned to {assignee_name}",
            changes={'assignee': assignee.id if assignee else None},
            project=project,
        )
