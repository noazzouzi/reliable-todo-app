# System Architecture Design

## Technology Stack Decision

### Frontend
- **React 18** with TypeScript - Component-based UI with type safety
- **Vite** - Fast development server and building
- **Tailwind CSS** - Utility-first styling for responsive design
- **React Query** - Server state management and caching
- **React Hook Form** - Efficient form handling with validation

### Backend
- **Node.js** with Express - Proven, lightweight API server
- **TypeScript** - Consistent typing across frontend and backend
- **Prisma** - Type-safe database ORM with migrations
- **SQLite** - Simple, serverless database (production can scale to PostgreSQL)
- **bcrypt** - Secure password hashing
- **jsonwebtoken** - JWT-based authentication

### Development Tools
- **Jest** - Unit and integration testing
- **Playwright** - End-to-end testing
- **ESLint + Prettier** - Code quality and formatting
- **Husky** - Git hooks for quality gates

## Database Schema

```prisma
// prisma/schema.prisma

model User {
  id           String    @id @default(cuid())
  email        String    @unique
  username     String?
  passwordHash String
  emailVerified Boolean  @default(false)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  
  // Relations
  tasks        Task[]
  categories   Category[]
}

model Category {
  id        String   @id @default(cuid())
  name      String
  color     String   @default("#3B82F6")
  userId    String
  createdAt DateTime @default(now())
  
  // Relations
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tasks     Task[]
  
  @@unique([userId, name])
}

model Task {
  id          String    @id @default(cuid())
  title       String
  description String?
  priority    Priority  @default(MEDIUM)
  completed   Boolean   @default(false)
  dueDate     DateTime?
  completedAt DateTime?
  userId      String
  categoryId  String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  
  // Relations
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  category    Category? @relation(fields: [categoryId], references: [id], onDelete: SetNull)
}

enum Priority {
  LOW
  MEDIUM
  HIGH
}
```

## API Design

### Authentication Endpoints
```typescript
POST   /api/auth/register    // User registration
POST   /api/auth/login       // User login
POST   /api/auth/logout      // User logout
GET    /api/auth/me          // Get current user
POST   /api/auth/refresh     // Refresh JWT token
POST   /api/auth/forgot      // Password reset request
POST   /api/auth/reset       // Password reset with token
```

### Task Management Endpoints
```typescript
GET    /api/tasks            // List user's tasks (with filters)
POST   /api/tasks            // Create new task
GET    /api/tasks/:id        // Get specific task
PUT    /api/tasks/:id        // Update task
DELETE /api/tasks/:id        // Delete task
PATCH  /api/tasks/:id/toggle // Toggle task completion
```

### Category Management Endpoints
```typescript
GET    /api/categories       // List user's categories
POST   /api/categories       // Create new category
PUT    /api/categories/:id   // Update category
DELETE /api/categories/:id   // Delete category (tasks become uncategorized)
```

## Component Architecture

### Frontend Structure
```
src/
├── components/           # Reusable UI components
│   ├── ui/              # Base UI components (Button, Input, Modal)
│   ├── forms/           # Form components (LoginForm, TaskForm)
│   └── layout/          # Layout components (Header, Sidebar, Footer)
├── pages/               # Route components
│   ├── auth/            # Authentication pages
│   ├── dashboard/       # Main todo dashboard
│   └── settings/        # User settings
├── hooks/               # Custom React hooks
├── services/            # API communication layer
├── store/               # Global state management
├── utils/               # Utility functions
└── types/               # TypeScript type definitions
```

### Key Components

#### TaskList Component
```typescript
interface TaskListProps {
  tasks: Task[];
  onTaskUpdate: (id: string, updates: Partial<Task>) => void;
  onTaskDelete: (id: string) => void;
  filter?: TaskFilter;
  sortBy?: SortOption;
}
```

#### TaskForm Component
```typescript
interface TaskFormProps {
  task?: Task;
  categories: Category[];
  onSubmit: (task: CreateTaskData | UpdateTaskData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}
```

#### CategoryManager Component
```typescript
interface CategoryManagerProps {
  categories: Category[];
  onCategoryCreate: (category: CreateCategoryData) => void;
  onCategoryUpdate: (id: string, updates: Partial<Category>) => void;
  onCategoryDelete: (id: string) => void;
}
```

## Security Considerations

### Authentication & Authorization
- JWT tokens with reasonable expiration (15 min access, 7 day refresh)
- Password hashing with bcrypt (10+ rounds)
- Email verification required for account activation
- Rate limiting on authentication endpoints
- CORS configuration for frontend domain

### Data Protection
- Input validation and sanitization on all endpoints
- SQL injection protection via Prisma ORM
- XSS prevention through proper output encoding
- HTTPS enforcement in production
- Secure cookie settings for tokens

### Privacy
- User data isolation (users can only access their own data)
- Soft delete for data recovery
- Data export functionality for user control
- Clear privacy policy and data handling

## Performance Optimization

### Frontend Performance
- Code splitting by route
- React.memo for expensive components
- Virtualization for large task lists
- Optimistic updates for better UX
- Efficient re-rendering with proper dependencies

### Backend Performance
- Database indexing on frequently queried fields
- Pagination for large datasets
- Query optimization with Prisma
- Response caching where appropriate
- Database connection pooling

### Deployment Strategy
- Frontend: Static hosting (Vercel, Netlify)
- Backend: Node.js hosting (Railway, Heroku)
- Database: PostgreSQL in production (easy migration from SQLite)
- CDN for static assets
- Environment-based configuration

---
*Architecture design complete - Ready for Development phase* 🏗️➡️👨‍💻