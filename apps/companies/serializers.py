from rest_framework import serializers
from .models import Company, CompanySettings


class CompanySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanySettings
        fields = [
            'require_timesheet_approval',
            'allow_future_time_entries',
            'max_hours_per_day',
            'default_billable',
            'fiscal_year_start_month',
            'overtime_threshold_weekly',
            'overtime_multiplier',
        ]


class CompanySerializer(serializers.ModelSerializer):
    settings = CompanySettingsSerializer(read_only=True)

    class Meta:
        model = Company
        fields = [
            'id', 'name', 'slug', 'logo_url', 'timezone',
            'week_start_day', 'default_hourly_rate', 'is_active',
            'settings', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class CompanyCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ['name', 'slug', 'logo_url', 'timezone', 'week_start_day', 'default_hourly_rate']

    def create(self, validated_data):
        company = super().create(validated_data)
        CompanySettings.objects.create(company=company)
        return company


class CompanyListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ['id', 'name', 'slug', 'logo_url']
