from django.db import models
from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from apps.projects.serializers import ProjectListSerializer
from apps.tasks.serializers import TaskListSerializer
from .models import TimeEntry


class TimeEntrySerializer(serializers.ModelSerializer):
    user = UserListSerializer(read_only=True)
    project = ProjectListSerializer(read_only=True)
    task = TaskListSerializer(read_only=True)
    billable_amount = serializers.ReadOnlyField()

    class Meta:
        model = TimeEntry
        fields = [
            'id', 'user', 'project', 'task', 'timesheet', 'date',
            'hours', 'description', 'is_billable',
            'billing_rate', 'rate_source', 'billable_amount',
            'is_locked', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'billing_rate', 'rate_source', 'is_locked', 'created_at', 'updated_at']


class TimeEntryCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TimeEntry
        fields = ['project', 'task', 'date', 'hours', 'description', 'is_billable']

    def validate(self, data):
        from apps.companies.models import CompanySettings

        user = self.context['request'].user
        company = user.company

        if not company:
            raise serializers.ValidationError('User must belong to a company')

        settings = getattr(company, 'settings', None)
        if settings:
            if not settings.allow_future_time_entries:
                from django.utils import timezone
                if data['date'] > timezone.now().date():
                    raise serializers.ValidationError('Future time entries are not allowed')

            if data['hours'] > settings.max_hours_per_day:
                raise serializers.ValidationError(
                    f'Hours cannot exceed {settings.max_hours_per_day} per day'
                )

        return data

    def create(self, validated_data):
        from apps.rates.models import Rate

        user = self.context['request'].user
        validated_data['user'] = user

        rate, source = Rate.get_rate_for_entry(
            user.company,
            user,
            validated_data['project'],
            validated_data['date']
        )
        validated_data['billing_rate'] = rate
        validated_data['rate_source'] = source

        return super().create(validated_data)


class TimeEntryUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TimeEntry
        fields = ['task', 'hours', 'description', 'is_billable']

    def validate(self, data):
        if self.instance.is_locked:
            raise serializers.ValidationError('Cannot edit a locked time entry')

        if self.instance.timesheet and self.instance.timesheet.status != 'draft':
            raise serializers.ValidationError('Cannot edit time entry in a submitted timesheet')

        return data


class DailySummarySerializer(serializers.Serializer):
    date = serializers.DateField()
    total_hours = serializers.DecimalField(max_digits=5, decimal_places=2)
    billable_hours = serializers.DecimalField(max_digits=5, decimal_places=2)
    non_billable_hours = serializers.DecimalField(max_digits=5, decimal_places=2)
    entry_count = serializers.IntegerField()


class WeeklySummarySerializer(serializers.Serializer):
    week_start = serializers.DateField()
    week_end = serializers.DateField()
    total_hours = serializers.DecimalField(max_digits=6, decimal_places=2)
    billable_hours = serializers.DecimalField(max_digits=6, decimal_places=2)
    billable_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    by_project = serializers.ListField()
