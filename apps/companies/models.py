from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal

from core.models import SoftDeleteModel


class Company(SoftDeleteModel):
    class WeekStartDay(models.IntegerChoices):
        SUNDAY = 0, 'Sunday'
        MONDAY = 1, 'Monday'
        SATURDAY = 6, 'Saturday'

    name = models.CharField(max_length=255)
    slug = models.SlugField(max_length=100, unique=True)
    logo_url = models.URLField(blank=True)
    timezone = models.CharField(max_length=50, default='UTC')
    week_start_day = models.IntegerField(
        choices=WeekStartDay.choices,
        default=WeekStartDay.MONDAY
    )
    default_hourly_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))]
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'companies'
        verbose_name_plural = 'companies'
        ordering = ['name']

    def __str__(self):
        return self.name


class CompanySettings(models.Model):
    company = models.OneToOneField(
        Company,
        on_delete=models.CASCADE,
        related_name='settings'
    )
    require_timesheet_approval = models.BooleanField(default=True)
    allow_future_time_entries = models.BooleanField(default=False)
    max_hours_per_day = models.DecimalField(
        max_digits=4,
        decimal_places=2,
        default=Decimal('24.00')
    )
    default_billable = models.BooleanField(default=True)
    fiscal_year_start_month = models.IntegerField(default=1)
    overtime_threshold_weekly = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=Decimal('40.00')
    )
    overtime_multiplier = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        default=Decimal('1.50')
    )

    class Meta:
        db_table = 'company_settings'
        verbose_name_plural = 'company settings'

    def __str__(self):
        return f"Settings for {self.company.name}"


class CompanySettingsAudit(models.Model):
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='settings_audit'
    )
    changed_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True
    )
    field_name = models.CharField(max_length=100)
    old_value = models.TextField(blank=True)
    new_value = models.TextField(blank=True)
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'company_settings_audit'
        ordering = ['-changed_at']

    def __str__(self):
        return f"{self.company.name} - {self.field_name} changed at {self.changed_at}"
