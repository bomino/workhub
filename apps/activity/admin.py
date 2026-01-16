from django.contrib import admin
from .models import Activity


@admin.register(Activity)
class ActivityAdmin(admin.ModelAdmin):
    list_display = ['actor', 'action', 'content_type', 'object_id', 'project', 'created_at']
    list_filter = ['action', 'content_type', 'created_at']
    search_fields = ['actor__email', 'description']
    raw_id_fields = ['actor', 'project']
    date_hierarchy = 'created_at'
