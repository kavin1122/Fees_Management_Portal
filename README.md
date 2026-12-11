# Fee Management Portal

A full-stack MERN fee management system with **Razorpay Checkout**, server-verified online fee payments, PDF receipts, in-app notifications, and financial reports and audit logs.

---

## Architecture & Tech Stack

- **Frontend (`client/`)**: React 19, Vite, Tailwind CSS v4, Framer Motion, Lucide React, Axios, React Router v7, jsPDF + jspdf-autotable
- **Backend (`server/`)**: Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit`, `multer`, `pdfkit`, `xlsx`, `nodemailer`
- **Database**: MongoDB (`User`, `Student`, `Admin`, `AcademicYear`, `FeeStructure`, `StudentFee`, `PaymentSubmission`, `Transaction`, `Receipt`, `Notification`, `AuditLog`)

---

## Setup Instructions

### 1. Prerequisites
- **Node.js** v18+ (tested with v22.14.0)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 2. Backend Configuration (`server/.env`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/fee_management
JWT_SECRET=replace_with_a_long_random_value
CLIENT_URL=http://localhost:5173
ADMIN_REGISTRATION_KEY=replace_with_a_secure_value
RAZORPAY_MODE=test
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_key_secret
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@example.com
```

Get the Key ID and Key Secret from the **Test Mode** section of your Razorpay Dashboard. Keep both values in `server/.env` only; the secret must never be added to client environment variables or frontend code. The backend defaults to Test Mode and rejects a key ID that does not start with `rzp_test_`. Restart the backend after changing environment variables. A safe template is provided in `server/.env.example`.

### 3. Install Dependencies & Seed Database
```bash
# Backend (seed only an empty local development database)
cd server
npm install
npm run seed

# Frontend
cd ../client
npm install
```

### 4. Run Application
Start both servers in separate terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
cd client
npm run dev
```

### Default Seeded Credentials
- **Admin Login**: `admin@example.com` / `admin123` (use the configured admin registration key)
- **Student Login**: Register a student account linked to a student record; the seed script does not create a sample student.

---

## Razorpay Test Payment Workflow

1. A logged-in student selects an unpaid fee item. The backend reads its current balance from MongoDB and creates a Razorpay order in paise; the browser never supplies the amount.
2. Razorpay Checkout handles the payment. The backend verifies the HMAC signature and confirms the order, currency, amount, and captured payment with Razorpay before updating any fee balance.
3. After successful verification, the app records a transaction and unique receipt (`FEE-YYYY-...`), writes an audit log, and makes the receipt available in payment history.
4. Admins can view Razorpay order/payment statuses and transaction history in the Payment History dashboard. Pending and failed attempts do not change a student's fee balance.

To test a transaction, configure Razorpay **Test Mode** credentials and use a test payment method from Razorpay's current test-integration documentation. No real payment is made in Test Mode.

---

## REST API Documentation

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register-student` | Public | Register a new student account |
| POST | `/api/auth/register-admin` | Key / Admin | Register an admin (requires `adminSecretKey` when admins exist) |
| POST | `/api/auth/login` | Public | Login for Student (Register No, Email, or unique Full Name) or Admin (Email) |
| POST | `/api/auth/logout` | Public | Clear authentication cookie |
| GET | `/api/auth/me` | Protected | Fetch logged-in user and profile |
| PUT | `/api/auth/change-password` | Protected | Update password with current password check |
| POST | `/api/auth/forgot-password` | Public | Generate password reset token |
| POST | `/api/auth/reset-password/:token` | Public | Reset password using valid token |

### Student Portal (`/api/students`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/students/dashboard` | Student | Dynamic dashboard totals, category breakdown, recent activity |
| GET | `/api/students/me` | Student | Fetch authenticated student profile |
| PUT | `/api/students/me` | Student | Update safe contact fields (`email`, `mobileNumber`, `dob`) |

### Fee Management (`/api/fees`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/fees/categories` | Protected | List supported fee categories |
| GET | `/api/fees/academic-years` | Protected | List academic years |
| POST | `/api/fees/academic-years` | Admin | Create academic year |
| PUT | `/api/fees/academic-years/:id/current` | Admin | Mark academic year as active |
| GET | `/api/fees/structures` | Protected | List fee structures |
| POST | `/api/fees/structures` | Admin | Create fee structure (duplicate-protected) |
| PUT | `/api/fees/structures/:id` | Admin | Update fee structure |
| DELETE | `/api/fees/structures/:id` | Admin | Delete unassigned fee structure |
| GET | `/api/fees/my-breakdown` | Student | Student's semester/category fee breakdown |
| GET | `/api/fees/student/:studentId` | Admin | View a student's assigned fees |
| POST | `/api/fees/assign-student` | Admin | Assign fee to individual student (duplicate-protected) |
| POST | `/api/fees/assign-bulk` | Admin | Bulk assign fee by Dept / Academic Year / Semester |
| PUT | `/api/fees/student-fee/:id` | Admin | Update assigned student fee |
| DELETE | `/api/fees/student-fee/:id` | Admin | Remove unpaid assigned fee |

### Razorpay Payments (`/api/payments`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/payments/orders` | Student | Create/reuse an order for a database-assigned fee balance |
| POST | `/api/payments/verify` | Student | Verify Checkout signature and captured payment server-side |
| GET | `/api/payments/mine` | Student | Search/filter own payment attempts, transactions, and receipts |
| GET | `/api/payments` | Admin | List/filter Razorpay payment attempts |
| GET | `/api/payments/:id` | Owner / Admin | View payment attempt, transaction, and receipt |
| GET | `/api/payments/receipt/:id` | Owner / Admin | Fetch verified receipt JSON |
| GET | `/api/payments/receipt/:id/pdf` | Owner / Admin | Download server-generated receipt PDF |

### Admin, Notifications & Reports
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/admin/stats` | Admin | Overview statistics, department stats & monthly trend |
| GET | `/api/admin/students` | Admin | Search & filter students |
| POST | `/api/admin/students` | Admin | Add single student |
| PUT | `/api/admin/students/:id` | Admin | Edit student details |
| DELETE | `/api/admin/students/:id` | Admin | Delete student (blocked if verified payments exist) |
| POST | `/api/admin/upload` | Admin | Bulk import/update students from Excel/CSV |
| GET | `/api/admin/audit-logs` | Admin | View verification & system audit logs |
| GET | `/api/notifications` | Protected | Get user notifications + unread count |
| PUT | `/api/notifications/:id/read` | Protected | Mark single notification as read |
| PUT | `/api/notifications/read-all` | Protected | Mark all notifications as read |
| GET | `/api/reports` | Admin | Query `daily`, `monthly`, `annual`, `department`, `semester`, `pending`, `verified`, and `failed` reports |
| GET | `/api/reports/export` | Admin | Export report as `xlsx` or `csv` |

## Deploy Backend to Render

The repository includes a Render Blueprint in `render.yaml`. In the Render Dashboard, create a new Blueprint from this GitHub repository and select the `main` branch. Render will build from `server/`, run `npm ci` and `npm start`, and health-check `/api/health`.

Before deploying, create a remote MongoDB Atlas database. The local MongoDB address (`127.0.0.1`) cannot be used by Render. Add the Atlas connection string and the other prompted values in Render's environment settings:

- `MONGODB_URI`: Atlas connection string for the application database.
- `ADMIN_REGISTRATION_KEY`: a long, unique value; keep it private.
- `CLIENT_URL`: the deployed frontend origin (multiple origins can be comma-separated).
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`: matching Razorpay Test Mode credentials.

Render generates `JWT_SECRET`. Do not commit credentials or copy the local `.env` file to Render. The Blueprint uses Razorpay Test Mode and a free web-service plan for initial testing; free services may spin down when idle. Upgrade the plan before production use.

Existing local MongoDB data is not automatically copied to Atlas. Back up and migrate existing student and fee records before switching the deployed application to the new database. Do not run the seed script against a database containing production data.

### Deploy Frontend to Render

The Render Blueprint also defines a static site for `client/`. It builds with `npm ci && npm run build`, publishes `client/dist`, and rewrites client-side routes to `index.html`. The frontend uses `VITE_API_BASE_URL` to call the backend service.

After the static site is created, set the backend's `CLIENT_URL` environment variable to the frontend's `onrender.com` origin, then redeploy the backend so its CORS policy allows the frontend. Keep the frontend origin separate from the backend API URL; `CLIENT_URL` is the frontend origin, and `VITE_API_BASE_URL` is the backend origin.
