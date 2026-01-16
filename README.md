# WorkHub

Unified Project & Time Management Application - combining project management with time tracking and billing capabilities.

## Screenshots

### Dashboard
Modern dashboard with key metrics, recent activity, and quick actions.

### Time Tracking
Log time against projects and tasks with billable tracking and weekly timesheets.

### Admin Panel
User management, rate configuration, and company settings.

## Features

### Project Management
- **Projects**: Full lifecycle management with budget tracking, milestones, and team assignments
- **Tasks**: List view with filtering, subtasks, dependencies, checklists, tags, and watchers
- **Comments & Files**: Task discussions and file attachments
- **Activity Tracking**: Audit logs for all project changes

### Time Tracking
- **Time Entries**: Log hours against projects and tasks with billable/non-billable tracking
- **Timesheets**: Weekly approval workflow (draft → submitted → approved/rejected)
- **Billing Rates**: Flexible rate hierarchy (employee-project → project → employee → company default)
- **Rate Snapshotting**: Historical rates preserved on time entries

### Reporting & Analytics
- Time by project/user reports with charts
- Billable vs non-billable summary
- Approval metrics and trends
- Interactive dashboard with key metrics
- Date range filtering

### Administration
- **User Management**: Create users, assign roles, set managers, activate/deactivate
- **Rate Configuration**: Company default, employee default, project default, employee-project rates
- **Company Settings**: Timezone, week start day, overtime rules, approval requirements
- **Notifications**: In-app notification system with mark as read

## Tech Stack

### Backend
- Django 5.x + Django REST Framework
- PostgreSQL 15
- Redis 7 (caching & Celery broker)
- Celery (background tasks)
- Django Channels (WebSocket support)
- JWT authentication (SimpleJWT)
- drf-spectacular (OpenAPI docs)

### Frontend
- React 18 + TypeScript
- Vite
- TanStack Query (data fetching)
- Tailwind CSS v4
- shadcn/ui + Radix UI
- Recharts (charts)
- React Hook Form + Zod

## Getting Started

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local frontend development)
- Git

### Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/bomino/workhub.git
   cd workhub
   ```

2. **Start all services**
   ```bash
   docker-compose up -d
   ```

3. **Run database migrations**
   ```bash
   docker-compose exec backend python manage.py migrate
   ```

4. **Create a superuser**
   ```bash
   docker-compose exec backend python manage.py createsuperuser
   ```

5. **Access the application**
   - Frontend: http://localhost:13000
   - Backend API: http://localhost:18000
   - API Documentation: http://localhost:18000/api/docs/

### Service Ports

| Service  | Port  | Description |
|----------|-------|-------------|
| Frontend | 13000 | React application |
| Backend  | 18000 | Django REST API |
| PostgreSQL | 15432 | Database |
| Redis    | 16379 | Cache & message broker |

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
├── core/                # Shared utilities
├── frontend/
│   └── src/
│       ├── components/  # Reusable UI components
│       ├── features/    # Feature modules
│       ├── lib/         # Utilities & API client
│       └── types/       # TypeScript definitions
├── docker-compose.yml
├── Dockerfile
└── requirements.txt
```

## API Endpoints

### Authentication
- `POST /api/v1/auth/register/` - Register new user/company
- `POST /api/v1/auth/login/` - Login
- `POST /api/v1/auth/refresh/` - Refresh JWT token
- `GET /api/v1/users/me/` - Current user profile

### Projects & Tasks
- `GET/POST /api/v1/projects/` - List/create projects
- `GET/PUT/DELETE /api/v1/projects/{id}/` - Project details
- `GET/POST /api/v1/tasks/` - List/create tasks
- `PUT /api/v1/tasks/{id}/status/` - Update task status

### Time Tracking
- `GET/POST /api/v1/time-entries/` - List/create time entries
- `GET /api/v1/timesheets/current/` - Current week timesheet
- `POST /api/v1/timesheets/{id}/submit/` - Submit for approval
- `POST /api/v1/timesheets/{id}/approve/` - Approve timesheet
- `GET /api/v1/timesheets/pending-approval/` - Pending approvals

### Reports
- `GET /api/v1/reports/time-by-project/` - Time grouped by project
- `GET /api/v1/reports/time-by-user/` - Time grouped by user
- `GET /api/v1/reports/billable-summary/` - Billable hours summary

## User Roles

| Role     | Permissions |
|----------|-------------|
| Employee | Own time entries, own timesheets, assigned tasks |
| Manager  | + Approve team timesheets, view team reports |
| Admin    | + All users, rates, company settings |

## Development

### Backend Development
```bash
# Rebuild backend after code changes
docker-compose build backend && docker-compose up -d backend

# View logs
docker-compose logs backend -f

# Run Django shell
docker-compose exec backend python manage.py shell

# Run tests
docker-compose exec backend python manage.py test
```

### Frontend Development
```bash
cd frontend

# Install dependencies
npm install

# Start dev server (if not using Docker)
npm run dev

# Build for production
npm run build

# Type checking
npm run type-check
```

## Environment Variables

Create a `.env` file in the root directory:

```env
# Django
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Database
POSTGRES_DB=workhub
POSTGRES_USER=workhub
POSTGRES_PASSWORD=workhub

# Redis
REDIS_URL=redis://redis:6379/0

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:13000,http://127.0.0.1:13000
```

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
