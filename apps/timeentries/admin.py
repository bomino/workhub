from django.contrib import admin
from .models import TimeEntry


@admin.register(TimeEntry)
class TimeEntryAdmin(admin.ModelAdmin):
    list_display = ['user', 'project', 'task', 'date', 'hours', 'is_billable', 'billing_rate', 'is_locked']
    list_filter = ['is_billable', 'is_locked', 'rate_source', 'date', 'project']
    search_fields = ['user__email', 'project__name', 'description']
    raw_id_fields = ['user', 'project', 'task', 'timesheet']
    date_hierarchy = 'date'
