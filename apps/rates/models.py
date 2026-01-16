from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal

from core.models import TimeStampedModel


class Rate(TimeStampedModel):
    class RateType(models.TextChoices):
        COMPANY_DEFAULT = 'company_default', 'Company Default'
        EMPLOYEE_DEFAULT = 'employee_default', 'Employee Default'
        PROJECT_DEFAULT = 'project_default', 'Project Default'
        EMPLOYEE_PROJECT = 'employee_project', 'Employee-Project Specific'

    company = models.ForeignKey(
        'companies.Company',
        on_delete=models.CASCADE,
        related_name='rates'
    )
    employee = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='rates'
    )
    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='rates'
    )
    rate_type = models.CharField(
        max_length=20,
        choices=RateType.choices,
        default=RateType.COMPANY_DEFAULT
    )
    hourly_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.00'))]
    )
    effective_from = models.DateField()
    effective_to = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'rates'
        ordering = ['-effective_from']

    def __str__(self):
        if self.employee and self.project:
            return f"{self.employee} - {self.project.key}: ${self.hourly_rate}/hr"
        if self.employee:
            return f"{self.employee}: ${self.hourly_rate}/hr"
        if self.project:
            return f"{self.project.key}: ${self.hourly_rate}/hr"
        return f"{self.company.name} default: ${self.hourly_rate}/hr"

    @classmethod
    def get_rate_for_entry(cls, company, employee, project, entry_date):
        """
        Get the applicable rate using hierarchy:
        1. Employee-Project specific rate
        2. Project default rate
        3. Employee default rate
        4. Company default rate
        """
        base_query = cls.objects.filter(
            company=company,
            is_active=True,
            effective_from__lte=entry_date
        ).filter(
            models.Q(effective_to__isnull=True) | models.Q(effective_to__gte=entry_date)
        )

        employee_project_rate = base_query.filter(
            employee=employee,
            project=project,
            rate_type=cls.RateType.EMPLOYEE_PROJECT
        ).first()
        if employee_project_rate:
            return employee_project_rate.hourly_rate, 'employee_project'

        project_rate = base_query.filter(
            project=project,
            employee__isnull=True,
            rate_type=cls.RateType.PROJECT_DEFAULT
        ).first()
        if project_rate:
            return project_rate.hourly_rate, 'project'

        employee_rate = base_query.filter(
            employee=employee,
            project__isnull=True,
            rate_type=cls.RateType.EMPLOYEE_DEFAULT
        ).first()
        if employee_rate:
            return employee_rate.hourly_rate, 'employee'

        company_rate = base_query.filter(
            employee__isnull=True,
            project__isnull=True,
            rate_type=cls.RateType.COMPANY_DEFAULT
        ).first()
        if company_rate:
            return company_rate.hourly_rate, 'company'

        if company.default_hourly_rate:
            return company.default_hourly_rate, 'company_default'

        return Decimal('0.00'), 'none'
