from django.contrib import admin
from .models import Attachment


@admin.register(Attachment)
class AttachmentAdmin(admin.ModelAdmin):
    list_display = ['filename', 'task', 'uploaded_by', 'file_size', 'content_type', 'created_at']
    list_filter = ['content_type', 'created_at']
    search_fields = ['filename']
    raw_id_fields = ['task', 'uploaded_by']
