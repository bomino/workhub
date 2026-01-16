from django.contrib import admin
from .models import Rate


@admin.register(Rate)
class RateAdmin(admin.ModelAdmin):
    list_display = ['company', 'employee', 'project', 'rate_type', 'hourly_rate', 'effective_from', 'effective_to', 'is_active']
    list_filter = ['rate_type', 'is_active', 'company']
    search_fields = ['employee__email', 'project__name']
    raw_id_fields = ['employee', 'project']
