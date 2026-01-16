from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from apps.timeentries.serializers import TimeEntrySerializer
from .models import Timesheet, TimesheetComment, OOOPeriod, ApprovalDelegation, AdminOverride


class TimesheetCommentSerializer(serializers.ModelSerializer):
    author = UserListSerializer(read_only=True)

    class Meta:
        model = TimesheetComment
        fields = ['id', 'author', 'content', 'created_at']
        read_only_fields = ['id', 'author', 'created_at']


class TimesheetSerializer(serializers.ModelSerializer):
    user = UserListSerializer(read_only=True)
    approved_by = UserListSerializer(read_only=True)
    entries = TimeEntrySerializer(many=True, read_only=True)
    comments = TimesheetCommentSerializer(many=True, read_only=True)
    total_hours = serializers.ReadOnlyField()
    billable_hours = serializers.ReadOnlyField()
    billable_amount = serializers.ReadOnlyField()

    class Meta:
        model = Timesheet
        fields = [
            'id', 'user', 'week_start', 'status',
            'submitted_at', 'approved_at', 'approved_by', 'rejection_reason',
            'entries', 'comments',
            'total_hours', 'billable_hours', 'billable_amount',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'user', 'status', 'submitted_at', 'approved_at',
            'approved_by', 'rejection_reason', 'created_at', 'updated_at',
        ]


class TimesheetListSerializer(serializers.ModelSerializer):
    user = UserListSerializer(read_only=True)
    total_hours = serializers.ReadOnlyField()
    billable_hours = serializers.ReadOnlyField()

    class Meta:
        model = Timesheet
        fields = [
            'id', 'user', 'week_start', 'status',
            'submitted_at', 'approved_at',
            'total_hours', 'billable_hours',
        ]


class TimesheetSubmitSerializer(serializers.Serializer):
    comment = serializers.CharField(required=False, allow_blank=True)


class TimesheetApproveSerializer(serializers.Serializer):
    comment = serializers.CharField(required=False, allow_blank=True)


class TimesheetRejectSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True)
    comment = serializers.CharField(required=False, allow_blank=True)


class OOOPeriodSerializer(serializers.ModelSerializer):
    user = UserListSerializer(read_only=True)
    approved_by = UserListSerializer(read_only=True)

    class Meta:
        model = OOOPeriod
        fields = [
            'id', 'user', 'start_date', 'end_date', 'ooo_type',
            'description', 'is_approved', 'approved_by',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'is_approved', 'approved_by', 'created_at', 'updated_at']


class OOOPeriodCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = OOOPeriod
        fields = ['start_date', 'end_date', 'ooo_type', 'description']

    def validate(self, data):
        if data['start_date'] > data['end_date']:
            raise serializers.ValidationError('Start date must be before end date')
        return data

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)


class ApprovalDelegationSerializer(serializers.ModelSerializer):
    delegator = UserListSerializer(read_only=True)
    delegate = UserListSerializer(read_only=True)

    class Meta:
        model = ApprovalDelegation
        fields = [
            'id', 'delegator', 'delegate', 'start_date', 'end_date',
            'is_active', 'reason', 'created_at',
        ]
        read_only_fields = ['id', 'delegator', 'created_at']


class ApprovalDelegationCreateSerializer(serializers.ModelSerializer):
    delegate_id = serializers.IntegerField()

    class Meta:
        model = ApprovalDelegation
        fields = ['delegate_id', 'start_date', 'end_date', 'reason']

    def validate(self, data):
        if data['start_date'] > data['end_date']:
            raise serializers.ValidationError('Start date must be before end date')
        return data

    def create(self, validated_data):
        delegate_id = validated_data.pop('delegate_id')
        validated_data['delegator'] = self.context['request'].user
        validated_data['delegate_id'] = delegate_id
        return super().create(validated_data)


class AdminOverrideSerializer(serializers.ModelSerializer):
    admin = UserListSerializer(read_only=True)

    class Meta:
        model = AdminOverride
        fields = ['id', 'admin', 'action', 'reason', 'previous_status', 'created_at']
        read_only_fields = ['id', 'admin', 'previous_status', 'created_at']
