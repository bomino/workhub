import os
from django.db import models

from core.models import SoftDeleteModel


def attachment_upload_path(instance, filename):
    return f"attachments/{instance.task.project.company_id}/{instance.task.project_id}/{instance.task_id}/{filename}"


class Attachment(SoftDeleteModel):
    task = models.ForeignKey(
        'tasks.Task',
        on_delete=models.CASCADE,
        related_name='attachments'
    )
    uploaded_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='uploaded_attachments'
    )
    file = models.FileField(upload_to=attachment_upload_path)
    filename = models.CharField(max_length=255)
    file_size = models.BigIntegerField()
    content_type = models.CharField(max_length=100)

    class Meta:
        db_table = 'attachments'
        ordering = ['-created_at']

    def __str__(self):
        return self.filename

    def save(self, *args, **kwargs):
        if self.file and not self.filename:
            self.filename = os.path.basename(self.file.name)
        super().save(*args, **kwargs)

    @property
    def file_extension(self):
        return os.path.splitext(self.filename)[1].lower() if self.filename else ''

    @property
    def is_image(self):
        return self.content_type.startswith('image/')
