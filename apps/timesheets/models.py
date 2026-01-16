from django.db import models
from django.db.models import Sum
from decimal import Decimal

from core.models import TimeStampedModel


class Timesheet(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        SUBMITTED = 'submitted', 'Submitted'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='timesheets'
    )
    week_start = models.DateField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT
    )
    submitted_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_timesheets'
    )
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = 'timesheets'
        unique_together = [['user', 'week_start']]
        ordering = ['-week_start']

    def __str__(self):
        return f"{self.user} - Week of {self.week_start}"

    @property
    def total_hours(self):
        result = self.entries.aggregate(total=Sum('hours'))
        return result['total'] or Decimal('0.00')

    @property
    def billable_hours(self):
        result = self.entries.filter(is_billable=True).aggregate(total=Sum('hours'))
        return result['total'] or Decimal('0.00')

    @property
    def billable_amount(self):
        from django.db.models import F
        result = self.entries.filter(is_billable=True).aggregate(
            total=Sum(F('hours') * F('billing_rate'))
        )
        return result['total'] or Decimal('0.00')


class TimesheetComment(TimeStampedModel):
    timesheet = models.ForeignKey(
        Timesheet,
        on_delete=models.CASCADE,
        related_name='comments'
    )
    author = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='timesheet_comments'
    )
    content = models.TextField()

    class Meta:
        db_table = 'timesheet_comments'
        ordering = ['created_at']

    def __str__(self):
        return f"Comment on {self.timesheet} by {self.author}"


class OOOPeriod(TimeStampedModel):
    class OOOType(models.TextChoices):
        VACATION = 'vacation', 'Vacation'
        SICK = 'sick', 'Sick Leave'
        PERSONAL = 'personal', 'Personal'
        HOLIDAY = 'holiday', 'Holiday'
        OTHER = 'other', 'Other'

    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='ooo_periods'
    )
    start_date = models.DateField()
    end_date = models.DateField()
    ooo_type = models.CharField(
        max_length=20,
        choices=OOOType.choices,
        default=OOOType.VACATION
    )
    description = models.TextField(blank=True)
    is_approved = models.BooleanField(default=False)
    approved_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_ooo_periods'
    )

    class Meta:
        db_table = 'ooo_periods'
        ordering = ['-start_date']

    def __str__(self):
        return f"{self.user} - {self.ooo_type} ({self.start_date} to {self.end_date})"


class ApprovalDelegation(TimeStampedModel):
    delegator = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='delegations_given'
    )
    delegate = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='delegations_received'
    )
    start_date = models.DateField()
    end_date = models.DateField()
    is_active = models.BooleanField(default=True)
    reason = models.TextField(blank=True)

    class Meta:
        db_table = 'approval_delegations'
        ordering = ['-start_date']

    def __str__(self):
        return f"{self.delegator} -> {self.delegate} ({self.start_date} to {self.end_date})"


class AdminOverride(TimeStampedModel):
    class Action(models.TextChoices):
        FORCE_APPROVE = 'force_approve', 'Force Approve'
        FORCE_REJECT = 'force_reject', 'Force Reject'
        REOPEN = 'reopen', 'Reopen'

    timesheet = models.ForeignKey(
        Timesheet,
        on_delete=models.CASCADE,
        related_name='admin_overrides'
    )
    admin = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='admin_overrides'
    )
    action = models.CharField(max_length=20, choices=Action.choices)
    reason = models.TextField()
    previous_status = models.CharField(max_length=20)

    class Meta:
        db_table = 'admin_overrides'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.action} on {self.timesheet} by {self.admin}"
