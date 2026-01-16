from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser

from .models import Attachment
from .serializers import AttachmentSerializer, AttachmentUploadSerializer


class AttachmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        task_id = self.request.query_params.get('task')
        queryset = Attachment.objects.select_related('uploaded_by')
        if task_id:
            queryset = queryset.filter(task_id=task_id)
        return queryset

    def get_serializer_class(self):
        if self.action == 'create':
            return AttachmentUploadSerializer
        return AttachmentSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        attachment = serializer.save()
        return Response(
            {'success': True, 'data': AttachmentSerializer(attachment, context={'request': request}).data},
            status=status.HTTP_201_CREATED
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        if instance.uploaded_by_id != request.user.id and request.user.role != 'admin':
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Cannot delete another user\'s attachment'}},
                status=status.HTTP_403_FORBIDDEN
            )

        instance.file.delete(save=False)
        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)
