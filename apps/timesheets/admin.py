from django.contrib import admin
from .models import Timesheet, TimesheetComment, OOOPeriod, ApprovalDelegation, AdminOverride


class TimesheetCommentInline(admin.TabularInline):
    model = TimesheetComment
    extra = 0
    readonly_fields = ['author', 'created_at']


class AdminOverrideInline(admin.TabularInline):
    model = AdminOverride
    extra = 0
    readonly_fields = ['admin', 'action', 'reason', 'previous_status', 'created_at']


@admin.register(Timesheet)
class TimesheetAdmin(admin.ModelAdmin):
    list_display = ['user', 'week_start', 'status', 'submitted_at', 'approved_at', 'approved_by']
    list_filter = ['status', 'week_start']
    search_fields = ['user__email']
    raw_id_fields = ['user', 'approved_by']
    inlines = [TimesheetCommentInline, AdminOverrideInline]


@admin.register(OOOPeriod)
class OOOPeriodAdmin(admin.ModelAdmin):
    list_display = ['user', 'ooo_type', 'start_date', 'end_date', 'is_approved', 'approved_by']
    list_filter = ['ooo_type', 'is_approved']
    search_fields = ['user__email', 'description']
    raw_id_fields = ['user', 'approved_by']


@admin.register(ApprovalDelegation)
class ApprovalDelegationAdmin(admin.ModelAdmin):
    list_display = ['delegator', 'delegate', 'start_date', 'end_date', 'is_active']
    list_filter = ['is_active']
    search_fields = ['delegator__email', 'delegate__email']
    raw_id_fields = ['delegator', 'delegate']
