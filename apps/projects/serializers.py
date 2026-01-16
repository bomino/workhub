from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from .models import Project, ProjectMember, Milestone


class ProjectMemberSerializer(serializers.ModelSerializer):
    user = UserListSerializer(read_only=True)

    class Meta:
        model = ProjectMember
        fields = ['id', 'user', 'role', 'joined_at']


class MilestoneSerializer(serializers.ModelSerializer):
    task_count = serializers.ReadOnlyField()
    completed_task_count = serializers.ReadOnlyField()
    progress_percentage = serializers.ReadOnlyField()

    class Meta:
        model = Milestone
        fields = [
            'id', 'name', 'description', 'due_date', 'status', 'position',
            'task_count', 'completed_task_count', 'progress_percentage',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class ProjectListSerializer(serializers.ModelSerializer):
    owner = UserListSerializer(read_only=True)
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            'id', 'name', 'key', 'description', 'owner', 'status',
            'priority', 'visibility', 'color', 'icon', 'member_count',
            'start_date', 'end_date', 'created_at',
        ]

    def get_member_count(self, obj):
        return obj.members.count()


class ProjectSerializer(serializers.ModelSerializer):
    owner = UserListSerializer(read_only=True)
    owner_id = serializers.IntegerField(write_only=True, required=False)
    members = ProjectMemberSerializer(source='project_members', many=True, read_only=True)
    milestones = MilestoneSerializer(many=True, read_only=True)
    total_hours_logged = serializers.ReadOnlyField()
    total_amount_logged = serializers.ReadOnlyField()

    class Meta:
        model = Project
        fields = [
            'id', 'company', 'name', 'key', 'description',
            'owner', 'owner_id', 'status', 'priority', 'visibility',
            'color', 'icon', 'start_date', 'end_date',
            'budget_hours', 'budget_amount', 'default_hourly_rate',
            'members', 'milestones',
            'total_hours_logged', 'total_amount_logged',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'company', 'created_at', 'updated_at']


class ProjectCreateSerializer(serializers.ModelSerializer):
    owner_id = serializers.IntegerField(required=False)

    class Meta:
        model = Project
        fields = [
            'name', 'key', 'description', 'owner_id', 'status', 'priority',
            'visibility', 'color', 'icon', 'start_date', 'end_date',
            'budget_hours', 'budget_amount', 'default_hourly_rate',
        ]

    def validate_key(self, value):
        value = value.upper()
        company = self.context['request'].user.company
        if Project.objects.filter(company=company, key=value).exists():
            raise serializers.ValidationError('Project key already exists')
        return value

    def create(self, validated_data):
        owner_id = validated_data.pop('owner_id', None)
        user = self.context['request'].user

        validated_data['company'] = user.company
        validated_data['key'] = validated_data['key'].upper()

        if owner_id:
            validated_data['owner_id'] = owner_id
        else:
            validated_data['owner'] = user

        project = super().create(validated_data)

        ProjectMember.objects.create(
            project=project,
            user=project.owner,
            role=ProjectMember.Role.MANAGER
        )

        return project


class ProjectUpdateSerializer(serializers.ModelSerializer):
    owner_id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Project
        fields = [
            'name', 'description', 'owner_id', 'status', 'priority',
            'visibility', 'color', 'icon', 'start_date', 'end_date',
            'budget_hours', 'budget_amount', 'default_hourly_rate',
        ]

    def update(self, instance, validated_data):
        owner_id = validated_data.pop('owner_id', None)
        if owner_id is not None:
            instance.owner_id = owner_id if owner_id else None

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


class AddMemberSerializer(serializers.Serializer):
    user_id = serializers.IntegerField()
    role = serializers.ChoiceField(choices=ProjectMember.Role.choices, default='member')
