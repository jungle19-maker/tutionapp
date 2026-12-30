# Rishi Classes – Tuition Management System Architecture

## 1. Overview
Production-ready, admin-only MERN Stack tuition management system for **Rishi Classes**.

- **Frontend**: React 18 + Vite + Tailwind CSS + Lucide React + Recharts + jsPDF (`jspdf-autotable`)
- **Backend**: Node.js + Express.js + Mongoose + Zod + Multer + ExcelJS + Helmet + express-rate-limit
- **Database**: MongoDB
- **Image Storage**: Cloudinary (`authenticated` private delivery with signed URLs) with automatic fallback to protected local storage (`server/private_uploads/`, served solely through JWT-protected endpoint)
- **Authentication**: Admin-only JWT (`HttpOnly` cookie + `tokenVersion` revocation) + `bcryptjs` (cost 12). Zero public registration routes.

## 2. Directory Structure
```text
tutionapp/
├── package.json                  # Root convenience scripts
├── ARCHITECTURE.md               # System design & schema reference
├── docs/
│   └── BACKUP_RECOVERY.md        # Backup, restore & security runbook
├── server/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── private_uploads/          # Gitignored private student photos (non-public)
│   ├── backups/                  # Gitignored DB snapshots
│   └── src/
│       ├── config/               # env, db, cloudinary
│       ├── models/               # Mongoose schemas
│       ├── validators/           # Zod request schemas
│       ├── middleware/           # auth, validate, upload, rateLimit, errorHandler
│       ├── utils/                # grades, dates, imageStorage, receipt, excel
│       ├── controllers/          # Business logic per module
│       ├── routes/               # Express routers per module
│       ├── scripts/              # seedAdmin, seedDemo, backupDb, restoreDb
│       ├── app.js                # Express app assembly
│       └── server.js             # Bootstrapping & graceful shutdown
└── client/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js            # Dev proxy /api -> http://localhost:5000
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── api/                  # Axios client & domain API wrappers
        ├── context/              # AuthContext, ThemeContext, ToastContext
        ├── utils/                # format, grades, exportPdf, exportExcel
        ├── components/
        │   ├── ui/               # Reusable accessible primitives
        │   ├── layout/           # AppShell, Sidebar, Topbar, ProtectedRoute
        │   └── ...               # Feature-specific modals/charts/tables
        └── pages/                # Route pages
```

## 3. Database Schema (MongoDB / Mongoose)

### `Admin`
| Field | Type | Notes |
|---|---|---|
| `name` | String | Required |
| `email` | String | Required, unique, lowercase |
| `passwordHash` | String | bcryptjs cost 12, `select: false` |
| `role` | String | Enum `['admin']`, default `'admin'` |
| `tokenVersion` | Number | Incremented on logout / password change to revoke existing JWTs |
| `lastLoginAt` | Date | Updated on successful sign-in |
| `timestamps` | Date | `createdAt`, `updatedAt` |

### `Student`
| Field | Type | Notes |
|---|---|---|
| `admissionNumber` | String | Required, unique, uppercase trimmed |
| `fullName` | String | Required, indexed |
| `className` | String | Required (e.g. `"8"`, `"9"`, `"10"`, `"11"`, `"12"`), indexed |
| `section` | String | Required (e.g. `"A"`, `"B"`), indexed |
| `schoolName` | String | Required |
| `parentName` | String | Required |
| `parentPhone` | String | Required |
| `address` | String | Required |
| `admissionDate` | String | Canonical `YYYY-MM-DD` |
| `monthlyFee` | Number | Required, `>= 0` |
| `isActive` | Boolean | Default `true`, indexed |
| `photo` | Object | `{ provider: 'none'\|'local'\|'cloudinary', key, mimeType, originalName, updatedAt }` |
| `notes` | String | Optional internal admin notes |

### `Attendance`
- **Unique Compound Index**: `{ student: 1, date: 1 }` prevents duplicate daily records.
- `date`: canonical `YYYY-MM-DD` string (avoids UTC/IST timezone shift).
- `className`, `section`: snapshot for fast filtering.
- `status`: `'Present' | 'Absent' | 'Late'`.
- `remark`: optional string.
- `markedBy`: ObjectId (`Admin`).
- `auditHistory`: array of `{ previousStatus, newStatus, previousRemark, newRemark, reason, changedBy, changedAt }`.

### `WeeklyTest`
- `title`, `className`, `section` (`'ALL'` or specific section), `subject`, `testDate` (`YYYY-MM-DD`), `maxMarks` (`> 0`), `topic`, `createdBy`.
- Compound index `{ className: 1, testDate: -1 }`.

### `TestResult`
- **Unique Compound Index**: `{ test: 1, student: 1 }`.
- `test`: ObjectId (`WeeklyTest`), `student`: ObjectId (`Student`).
- `subject`, `className`, `section`, `testDate`: denormalized for fast aggregation.
- `isAbsent`: Boolean.
- `marksObtained`: Number (`0..maxMarks`).
- `maxMarks`: Number.
- `percentage`: Number (computed server-side).
- `grade`: String (`A+`, `A`, `B+`, `B`, `C`, `D`, `F`, or `AB`).
- `remark`: optional string.

### `FeePeriod` (per-student monthly fee configuration)
- **Unique Compound Index**: `{ student: 1, month: 1 }` (`month` = `YYYY-MM`).
- Stores configured monthly tuition fee snapshot so updating a student's future fee does not distort historical months.

### `FeePayment` (append-only immutable ledger)
- Never overwritten! No PUT/PATCH/DELETE mutation route.
- `receiptNumber`: unique string (`RC-YYYYMM-XXXX`).
- `student`: ObjectId (`Student`).
- `month`: `YYYY-MM` (billing month the payment applies to).
- `amount`: Number (`> 0` for payment; explicit reversal uses `entryType: 'REVERSAL'` referencing `reversesPaymentId`).
- `entryType`: `'PAYMENT' | 'REVERSAL'`.
- `paymentMethod`: `'Cash' | 'UPI' | 'Bank Transfer'`.
- `paymentDate`: `YYYY-MM-DD`.
- `transactionRef`: String (optional for Cash, recommended/supported for UPI & Bank Transfer).
- `notes`: String.
- `recordedBy`: ObjectId (`Admin`).
- `studentSnapshot`: `{ fullName, admissionNumber, className, section, parentName }`.

### `Homework`
- `title`, `className`, `section` (`'ALL'` or specific), `subject`, `description`, `assignedDate` (`YYYY-MM-DD`), `dueDate` (`YYYY-MM-DD`), `createdBy`.

### `HomeworkStatus`
- **Unique Compound Index**: `{ homework: 1, student: 1 }`.
- `status`: `'Completed' | 'Not Completed' | 'Not Assigned'`.
- `remark`: String (teacher remarks).
- `completedAt`: Date | null.
- `updatedBy`: ObjectId (`Admin`).

### `TeacherRemark`
- Dated academic progress remarks per student: `{ student, month ('YYYY-MM'), category ('Academic'|'Behavior'|'Attendance'|'General'), text, createdBy }`.

### `AuditEvent`
- System-wide security & operational log (login, logout, password change, student archive/delete, payment recorded/reversed, DB backup triggered).

## 4. API Modules (`/api/*`)
All endpoints except `/api/auth/login` and `/api/health` require valid admin JWT (`requireAdmin`).

- `/api/auth`: `POST /login`, `POST /logout`, `GET /me`, `POST /change-password`
- `/api/dashboard`: `GET /summary`
- `/api/students`: `GET /`, `GET /meta`, `POST /`, `GET /:id`, `PUT /:id`, `PATCH /:id/status`, `DELETE /:id`, `POST /:id/photo`, `DELETE /:id/photo`, `GET /:id/photo` (authenticated binary/signed redirect), `GET /:id/overview`
- `/api/attendance`: `GET /sheet`, `POST /bulk`, `PATCH /:id`, `GET /monthly`, `GET /absents`, `GET /history/:studentId`
- `/api/tests`: `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `PUT /:id/results`, `GET /analytics`
- `/api/fees`: `GET /dashboard`, `GET /student/:studentId`, `PUT /period`, `POST /payments`, `POST /payments/:id/reverse`, `GET /payments`, `GET /payments/:id/receipt`
- `/api/homework`: `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `PUT /:id/statuses`, `GET /pending`, `GET /reports`
- `/api/progress`: `GET /student/:studentId`, `GET /overview`, `POST /remarks`, `PUT /remarks/:id`, `DELETE /remarks/:id`
- `/api/reports`: `GET /attendance`, `GET /tests`, `GET /fees`, `GET /homework`, `GET /export/:type/excel`
- `/api/system`: `GET /audit-logs`, `POST /backup`, `GET /backups`, `GET /status`
