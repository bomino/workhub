from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Comment
from .serializers import CommentSerializer, CommentCreateSerializer, CommentUpdateSerializer


class CommentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        task_id = self.request.query_params.get('task')
        queryset = Comment.objects.select_related('author').filter(parent__isnull=True)
        if task_id:
            queryset = queryset.filter(task_id=task_id)
        return queryset

    def get_serializer_class(self):
        if self.action == 'create':
            return CommentCreateSerializer
        if self.action in ['update', 'partial_update']:
            return CommentUpdateSerializer
        return CommentSerializer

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
        comment = serializer.save()
        return Response(
            {'success': True, 'data': CommentSerializer(comment).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()

        if instance.author_id != request.user.id:
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Cannot edit another user\'s comment'}},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': CommentSerializer(instance).data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        if instance.author_id != request.user.id and request.user.role != 'admin':
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Cannot delete another user\'s comment'}},
                status=status.HTTP_403_FORBIDDEN
            )

        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)
