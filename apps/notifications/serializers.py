from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    actor = UserListSerializer(read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id', 'notification_type', 'title', 'message',
            'is_read', 'read_at', 'actor',
            'task', 'project', 'timesheet',
            'created_at',
        ]
        read_only_fields = ['id', 'notification_type', 'title', 'message', 'actor', 'created_at']
