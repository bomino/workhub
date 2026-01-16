from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from .models import Attachment


class AttachmentSerializer(serializers.ModelSerializer):
    uploaded_by = UserListSerializer(read_only=True)
    file_url = serializers.SerializerMethodField()
    file_extension = serializers.ReadOnlyField()
    is_image = serializers.ReadOnlyField()

    class Meta:
        model = Attachment
        fields = [
            'id', 'task', 'uploaded_by', 'file', 'file_url',
            'filename', 'file_size', 'content_type',
            'file_extension', 'is_image', 'created_at',
        ]
        read_only_fields = ['id', 'uploaded_by', 'filename', 'file_size', 'content_type', 'created_at']

    def get_file_url(self, obj):
        request = self.context.get('request')
        if obj.file and request:
            return request.build_absolute_uri(obj.file.url)
        return None


class AttachmentUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model = Attachment
        fields = ['task', 'file']

    def create(self, validated_data):
        file = validated_data['file']
        validated_data['uploaded_by'] = self.context['request'].user
        validated_data['filename'] = file.name
        validated_data['file_size'] = file.size
        validated_data['content_type'] = file.content_type
        return super().create(validated_data)
