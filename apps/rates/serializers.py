from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from apps.projects.serializers import ProjectListSerializer
from .models import Rate


class RateSerializer(serializers.ModelSerializer):
    employee = UserListSerializer(read_only=True)
    project = ProjectListSerializer(read_only=True)

    class Meta:
        model = Rate
        fields = [
            'id', 'company', 'employee', 'project', 'rate_type',
            'hourly_rate', 'effective_from', 'effective_to', 'is_active',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'company', 'created_at', 'updated_at']


class RateCreateSerializer(serializers.ModelSerializer):
    employee_id = serializers.IntegerField(required=False, allow_null=True)
    project_id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Rate
        fields = [
            'employee_id', 'project_id', 'rate_type',
            'hourly_rate', 'effective_from', 'effective_to', 'is_active',
        ]

    def validate(self, data):
        rate_type = data.get('rate_type')
        employee_id = data.get('employee_id')
        project_id = data.get('project_id')

        if rate_type == Rate.RateType.EMPLOYEE_PROJECT:
            if not employee_id or not project_id:
                raise serializers.ValidationError(
                    'Both employee and project are required for employee-project rates'
                )
        elif rate_type == Rate.RateType.EMPLOYEE_DEFAULT:
            if not employee_id:
                raise serializers.ValidationError('Employee is required for employee default rates')
            if project_id:
                raise serializers.ValidationError('Project should not be set for employee default rates')
        elif rate_type == Rate.RateType.PROJECT_DEFAULT:
            if not project_id:
                raise serializers.ValidationError('Project is required for project default rates')
            if employee_id:
                raise serializers.ValidationError('Employee should not be set for project default rates')
        elif rate_type == Rate.RateType.COMPANY_DEFAULT:
            if employee_id or project_id:
                raise serializers.ValidationError(
                    'Neither employee nor project should be set for company default rates'
                )

        return data

    def create(self, validated_data):
        employee_id = validated_data.pop('employee_id', None)
        project_id = validated_data.pop('project_id', None)

        validated_data['company'] = self.context['request'].user.company

        if employee_id:
            validated_data['employee_id'] = employee_id
        if project_id:
            validated_data['project_id'] = project_id

        return super().create(validated_data)


class RateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Rate
        fields = ['hourly_rate', 'effective_from', 'effective_to', 'is_active']
