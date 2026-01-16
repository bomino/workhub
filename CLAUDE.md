# WorkHub - Development Guidelines

## Project Overview

WorkHub is a unified Project & Time Management application combining project management with time tracking and billing capabilities. Built with Django REST Framework backend and React + TypeScript frontend.

## Tech Stack

**Backend:**
- Django 5.x + Django REST Framework
- PostgreSQL 15
- Redis 7 (caching & Celery broker)
- Celery (background tasks)
- Django Channels (WebSocket support)
- JWT authentication (SimpleJWT)
- drf-spectacular (OpenAPI docs)

**Frontend:**
- React 18 + TypeScript
- Vite
- TanStack Query (data fetching)
- Tailwind CSS v4
- shadcn/ui + Radix UI
- Recharts (charts)
- React Hook Form + Zod

## Project Structure

```
workhub/
├── apps/
│   ├── activity/        # Audit logs
│   ├── comments/        # Task comments
│   ├── companies/       # Multi-tenant company management
│   ├── files/           # File attachments
│   ├── notifications/   # In-app notifications
│   ├── projects/        # Projects & milestones
│   ├── rates/           # Billing rate configuration
│   ├── reports/         # Analytics endpoints
│   ├── tasks/           # Tasks, subtasks, dependencies
│   ├── timeentries/     # Time logging
│   ├── timesheets/      # Approval workflow
│   └── users/           # Authentication & user management
├── config/
│   ├── settings/        # Django settings (base, dev, prod)
│   └── urls.py          # URL routing
├── core/                # Shared utilities (models, permissions, pagination, exceptions)
├── frontend/
│   └── src/
│       ├── components/  # Reusable UI components (layout, ui)
│       ├── features/    # Feature modules (auth, dashboard, projects, tasks, etc.)
│       ├── lib/         # Utilities & API client
│       └── types/       # TypeScript definitions
├── docker-compose.yml
├── Dockerfile
└── requirements.txt
```

## Docker Commands

```bash
# Start all services
docker-compose up -d

# Rebuild backend after code changes
docker-compose build backend && docker-compose up -d backend

# View logs
docker-compose logs backend -f
docker-compose logs frontend -f

# Run Django management commands
docker-compose exec backend python manage.py migrate
docker-compose exec backend python manage.py createsuperuser
docker-compose exec backend python manage.py shell
docker-compose exec backend python manage.py test
```

## Service Ports

| Service    | Port  | URL                              |
|------------|-------|----------------------------------|
| Frontend   | 13000 | http://localhost:13000           |
| Backend    | 18000 | http://localhost:18000           |
| API Docs   | 18000 | http://localhost:18000/api/docs/ |
| PostgreSQL | 15432 | localhost:15432                  |
| Redis      | 16379 | localhost:16379                  |

## API Patterns

### Response Format

All API responses follow this structure:

```json
// Success
{
  "success": true,
  "data": { ... }
}

// Success with pagination
{
  "success": true,
  "data": {
    "results": [...],
    "count": 100,
    "page": 1,
    "total_pages": 10
  }
}

// Error
{
  "success": false,
  "error": {
    "code": "VAL_001",
    "message": "Validation error",
    "details": { ... }
  }
}
```

### Error Codes

| Code     | Description                    |
|----------|--------------------------------|
| VAL_001  | Validation error               |
| VAL_002  | Invalid field value            |
| VAL_003  | Missing required field         |
| VAL_004  | Duplicate entry                |
| AUTH_001 | Authentication required        |
| AUTH_002 | Invalid credentials            |
| AUTH_003 | Token expired                  |
| AUTH_004 | Insufficient permissions       |
| NOT_001  | Resource not found             |
| BIZ_001  | Business rule violation        |
| BIZ_002  | Circular dependency detected   |
| BIZ_003  | Cannot modify approved timesheet |

### Key Endpoints

```
# Authentication
POST /api/v1/auth/register/
POST /api/v1/auth/login/
POST /api/v1/auth/refresh/
GET  /api/v1/users/me/

# Projects & Tasks
GET/POST   /api/v1/projects/
GET/PUT    /api/v1/projects/{id}/
GET/POST   /api/v1/tasks/
PUT        /api/v1/tasks/{id}/status/

# Time Tracking
GET/POST   /api/v1/time-entries/
GET        /api/v1/timesheets/current/
POST       /api/v1/timesheets/{id}/submit/
POST       /api/v1/timesheets/{id}/approve/
GET        /api/v1/timesheets/pending-approval/

# Reports
GET /api/v1/reports/time-by-project/
GET /api/v1/reports/time-by-user/
GET /api/v1/reports/billable-summary/
```

## User Roles

| Role     | Permissions                                              |
|----------|----------------------------------------------------------|
| Employee | Own time entries, own timesheets, assigned tasks         |
| Manager  | + Approve team timesheets, view team reports             |
| Admin    | + All users, rates, company settings, full access        |

## Frontend Patterns

### API Client

Located at `frontend/src/lib/api-client.ts`:
- Axios instance with JWT interceptors
- Auto token refresh on 401
- Base URL: `http://localhost:18000/api/v1`

### Data Fetching

Using TanStack Query with paginated responses:

```typescript
// Fetch paginated data
const { data: users, isLoading } = useQuery({
  queryKey: ["users"],
  queryFn: async () => {
    const response = await apiClient.get<ApiResponse<{ results: User[]; count: number }>>("/users/");
    return response.data.data.results;
  },
});

// Mutations with cache invalidation
const mutation = useMutation({
  mutationFn: (data) => apiClient.post('/time-entries/', data),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['time-entries'] }),
});
```

### Component Library

Using shadcn/ui built on Radix UI primitives. Components in `frontend/src/components/ui/`:
- Button, Input, Select, Dialog, Card, Table
- Switch, Checkbox, Separator, ScrollArea
- Badge, Avatar, Dropdown, Popover

## Backend Patterns

### Base Models

Located in `core/models.py`:

```python
class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True

class SoftDeleteModel(TimeStampedModel):
    is_deleted = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)
```

### Permissions

Located in `core/permissions.py`:

```python
class IsAdmin(BasePermission)       # Admin role only
class IsManager(BasePermission)     # Manager or Admin
class IsCompanyMember(BasePermission)  # Same company
class IsOwner(BasePermission)       # Object owner
```

### ViewSet Action Naming

Avoid naming `@action` methods with names that conflict with DRF base class properties:
- Don't use: `settings`, `request`, `response`, `format_kwarg`
- Do use: `company_settings`, `user_settings`, etc.

```python
# Correct - use descriptive name with url_path for desired URL
@action(detail=True, methods=['get', 'put'], url_path='settings')
def company_settings(self, request, pk=None):
    ...
```

## Rate Hierarchy

Billing rates resolve in order of specificity:
1. Employee-Project rate (most specific)
2. Project default rate
3. Employee default rate
4. Company default rate (fallback)

## Timesheet Workflow

```
DRAFT → SUBMITTED → APPROVED
                  ↘ REJECTED → DRAFT
```

- Users submit weekly timesheets for approval
- Managers approve/reject team member timesheets
- Admins can override any timesheet
- Historical rates are snapshotted on time entries

## Testing

```bash
# Backend tests
docker-compose exec backend python manage.py test

# Frontend type checking
cd frontend && npm run type-check

# Frontend build
cd frontend && npm run build
```

## Common Issues

### API returns nested pagination
API responses with lists are paginated: `response.data.data.results` not `response.data.data`

### Radix UI Select empty value
SelectItem requires non-empty value. Use `value="none"` instead of `value=""`

### ViewSet action name conflicts
Don't name `@action` methods `settings` - conflicts with DRF's `self.settings`

### Tailwind v4 custom CSS variables
Custom CSS variable utilities (like `bg-sidebar`) don't auto-generate. Use standard color classes.

## Environment Variables

Create `.env` in root directory:

```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
POSTGRES_DB=workhub
POSTGRES_USER=workhub
POSTGRES_PASSWORD=workhub
REDIS_URL=redis://redis:6379/0
CORS_ALLOWED_ORIGINS=http://localhost:13000
```
