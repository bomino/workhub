from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from .models import Comment


class CommentSerializer(serializers.ModelSerializer):
    author = UserListSerializer(read_only=True)
    reply_count = serializers.ReadOnlyField()
    replies = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            'id', 'task', 'author', 'content', 'parent',
            'is_edited', 'edited_at', 'reply_count', 'replies',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'author', 'is_edited', 'edited_at', 'created_at', 'updated_at']

    def get_replies(self, obj):
        if obj.parent is None:
            replies = Comment.objects.filter(parent=obj).select_related('author')
            return CommentSerializer(replies, many=True).data
        return []


class CommentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ['task', 'content', 'parent']

    def create(self, validated_data):
        validated_data['author'] = self.context['request'].user
        return super().create(validated_data)


class CommentUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ['content']

    def update(self, instance, validated_data):
        from django.utils import timezone
        instance.content = validated_data.get('content', instance.content)
        instance.is_edited = True
        instance.edited_at = timezone.now()
        instance.save()
        return instance
