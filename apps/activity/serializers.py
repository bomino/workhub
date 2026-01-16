from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from .models import Activity


class ActivitySerializer(serializers.ModelSerializer):
    actor = UserListSerializer(read_only=True)
    object_type = serializers.SerializerMethodField()

    class Meta:
        model = Activity
        fields = [
            'id', 'actor', 'action', 'description',
            'object_type', 'object_id', 'project', 'changes',
            'created_at',
        ]

    def get_object_type(self, obj):
        return obj.content_type.model
