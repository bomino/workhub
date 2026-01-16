from django.db import models

from core.models import TimeStampedModel


class Notification(TimeStampedModel):
    class NotificationType(models.TextChoices):
        TASK_ASSIGNED = 'task_assigned', 'Task Assigned'
        TASK_UPDATED = 'task_updated', 'Task Updated'
        TASK_COMMENTED = 'task_commented', 'Task Commented'
        TASK_DUE_SOON = 'task_due_soon', 'Task Due Soon'
        TIMESHEET_SUBMITTED = 'timesheet_submitted', 'Timesheet Submitted'
        TIMESHEET_APPROVED = 'timesheet_approved', 'Timesheet Approved'
        TIMESHEET_REJECTED = 'timesheet_rejected', 'Timesheet Rejected'
        PROJECT_ADDED = 'project_added', 'Added to Project'
        MENTION = 'mention', 'Mentioned'

    recipient = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='notifications'
    )
    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices
    )
    title = models.CharField(max_length=255)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)

    actor = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='triggered_notifications'
    )

    task = models.ForeignKey(
        'tasks.Task',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications'
    )
    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications'
    )
    timesheet = models.ForeignKey(
        'timesheets.Timesheet',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications'
    )

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'is_read']),
        ]

    def __str__(self):
        return f"{self.notification_type} for {self.recipient}"

    def mark_as_read(self):
        if not self.is_read:
            from django.utils import timezone
            self.is_read = True
            self.read_at = timezone.now()
            self.save(update_fields=['is_read', 'read_at'])
