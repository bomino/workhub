from django.contrib import admin
from .models import Company, CompanySettings, CompanySettingsAudit


class CompanySettingsInline(admin.StackedInline):
    model = CompanySettings
    can_delete = False


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ['name', 'slug', 'timezone', 'is_active', 'created_at']
    list_filter = ['is_active', 'week_start_day']
    search_fields = ['name', 'slug']
    inlines = [CompanySettingsInline]


@admin.register(CompanySettingsAudit)
class CompanySettingsAuditAdmin(admin.ModelAdmin):
    list_display = ['company', 'field_name', 'changed_by', 'changed_at']
    list_filter = ['company', 'field_name']
    readonly_fields = ['company', 'changed_by', 'field_name', 'old_value', 'new_value', 'changed_at']
