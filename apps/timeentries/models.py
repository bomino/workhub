from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from decimal import Decimal

from core.models import SoftDeleteModel


class TimeEntry(SoftDeleteModel):
    class RateSource(models.TextChoices):
        EMPLOYEE_PROJECT = 'employee_project', 'Employee-Project Rate'
        PROJECT = 'project', 'Project Rate'
        EMPLOYEE = 'employee', 'Employee Rate'
        COMPANY = 'company', 'Company Rate'
        COMPANY_DEFAULT = 'company_default', 'Company Default Rate'
        NONE = 'none', 'No Rate'

    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='time_entries'
    )
    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.CASCADE,
        related_name='time_entries'
    )
    task = models.ForeignKey(
        'tasks.Task',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='time_entries'
    )
    timesheet = models.ForeignKey(
        'timesheets.Timesheet',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='entries'
    )
    date = models.DateField()
    hours = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal('0.01')),
            MaxValueValidator(Decimal('24.00'))
        ]
    )
    description = models.TextField(blank=True)
    is_billable = models.BooleanField(default=True)

    billing_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))]
    )
    rate_source = models.CharField(
        max_length=20,
        choices=RateSource.choices,
        default=RateSource.NONE
    )

    is_locked = models.BooleanField(default=False)

    class Meta:
        db_table = 'time_entries'
        ordering = ['-date', '-created_at']

    def __str__(self):
        return f"{self.user} - {self.project.key} - {self.date} ({self.hours}h)"

    def save(self, *args, **kwargs):
        if not self.billing_rate and not self.rate_source:
            self._calculate_rate()
        super().save(*args, **kwargs)

    def _calculate_rate(self):
        from apps.rates.models import Rate
        rate, source = Rate.get_rate_for_entry(
            self.project.company,
            self.user,
            self.project,
            self.date
        )
        self.billing_rate = rate
        self.rate_source = source

    @property
    def billable_amount(self):
        if self.is_billable:
            return self.hours * self.billing_rate
        return Decimal('0.00')
