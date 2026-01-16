from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status


ERROR_CODES = {
    'VAL_001': 'Validation error',
    'VAL_002': 'Invalid field value',
    'VAL_003': 'Missing required field',
    'VAL_004': 'Duplicate entry',
    'AUTH_001': 'Authentication required',
    'AUTH_002': 'Invalid credentials',
    'AUTH_003': 'Token expired',
    'AUTH_004': 'Insufficient permissions',
    'NOT_001': 'Resource not found',
    'NOT_002': 'Company not found',
    'NOT_003': 'Project not found',
    'NOT_004': 'User not found',
    'NOT_005': 'Task not found',
    'BIZ_001': 'Business rule violation',
    'BIZ_002': 'Circular dependency detected',
    'BIZ_003': 'Cannot modify approved timesheet',
    'BIZ_004': 'Rate not found for time entry',
    'BIZ_005': 'Incomplete dependencies',
}


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is not None:
        error_code = 'VAL_001'
        message = str(exc.detail) if hasattr(exc, 'detail') else str(exc)

        if response.status_code == status.HTTP_401_UNAUTHORIZED:
            error_code = 'AUTH_001'
        elif response.status_code == status.HTTP_403_FORBIDDEN:
            error_code = 'AUTH_004'
        elif response.status_code == status.HTTP_404_NOT_FOUND:
            error_code = 'NOT_001'

        response.data = {
            'success': False,
            'error': {
                'code': error_code,
                'message': message,
                'details': response.data if isinstance(response.data, dict) else None,
            }
        }

    return response


class APIException(Exception):
    def __init__(self, code, message=None, status_code=status.HTTP_400_BAD_REQUEST):
        self.code = code
        self.message = message or ERROR_CODES.get(code, 'Unknown error')
        self.status_code = status_code
        super().__init__(self.message)

    def to_response(self):
        return Response(
            {
                'success': False,
                'error': {
                    'code': self.code,
                    'message': self.message,
                }
            },
            status=self.status_code
        )
