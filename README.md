# Enterprise Maintenance Management System (CMMS) - Backend

Backend API for the Enterprise Maintenance Management System (CMMS), a system designed to manage enterprise equipment, maintenance schedules, work orders, spare parts inventory, and IoT monitoring.

## 1. Tech Stack

| Technology              | Purpose                                      |
| ----------------------- | -------------------------------------------- |
| Node.js                 | JavaScript Runtime                           |
| Express.js 5            | Backend Framework                            |
| JavaScript (ES Modules) | Programming Language                         |
| TypeScript / TSX        | TypeScript execution and development tooling |
| PostgreSQL              | Relational Database                          |
| Prisma ORM              | Database access and ORM                      |
| Zod                     | Data validation                              |
| JWT                     | Authentication and authorization             |
| Bcrypt                  | Password hashing                             |
| Multer                  | File upload handling                         |
| Cloudinary              | Cloud-based file and image storage           |
| Nodemailer              | Email sending                                |
| Swagger                 | API documentation                            |
| Nodemon                 | Automatic server restart during development  |

### Security & Middleware

- Helmet: HTTP security headers.
- CORS: Cross-Origin Resource Sharing.
- Express Rate Limit: Request rate limiting.
- Morgan: HTTP request logging.

## 2. System Features

### 2.1 Authentication & User Management

- User login and authentication.
- JWT-based authentication.
- Role-based access control.
- User account management.
- Password hashing and security.
- Email-based verification and password recovery.

### 2.2 Equipment Management

- Manage equipment and asset information.
- Organize equipment by enterprise locations.
- Manage equipment status and priorities.
- Track equipment maintenance history.
- Manage equipment technical specifications.

### 2.3 Maintenance Management

- Create and manage maintenance schedules.
- Support time-based and meter-based maintenance.
- Automatically generate maintenance work orders.
- Manage preventive and corrective maintenance.
- Assign technicians based on specialties.
- Track work order progress and status.
- Record equipment failures and maintenance results.

### 2.4 Inventory Management

- Manage spare parts and inventory.
- Track stock quantities and minimum stock levels.
- Manage inventory receipts, issues, returns, and adjustments.
- Track spare parts usage for maintenance activities.

### 2.5 IoT Monitoring

- Receive equipment measurements from IoT devices.
- Authenticate IoT devices using API keys.
- Store telemetry data.
- Monitor equipment operating parameters.
- Compare measurements against warning and danger thresholds.
- Generate alerts when abnormal measurements are detected.

### 2.6 Dashboard & Reports

- Display maintenance and equipment statistics.
- Monitor work order progress.
- Track equipment conditions.
- Generate maintenance and inventory reports.
- Analyze equipment failure information.

### 2.7 System Management

- Manage work shifts and employee specialties.
- Manage equipment locations.
- Manage equipment failure codes.
- Record audit logs for system activities.
- Manage system notifications.
- Upload and manage files.

## 3. API Modules

The API is organized into the following modules:

| Endpoint         | Description                                | Authentication |
| ---------------- | ------------------------------------------ | -------------- |
| `/auth`          | Authentication and account operations      | Public         |
| `/device`        | IoT device data submission using X-API-Key | API Key        |
| `/`              | Dashboard and system statistics            | JWT            |
| `/users`         | User management                            | JWT            |
| `/specialties`   | Employee specialties management            | JWT            |
| `/work-shifts`   | Work shift management                      | JWT            |
| `/locations`     | Enterprise location management             | JWT            |
| `/failure-codes` | Equipment failure code management          | JWT            |
| `/assets`        | Equipment and asset management             | JWT            |
| `/work-orders`   | Maintenance work order management          | JWT            |
| `/inventory`     | Spare parts inventory management           | JWT            |
| `/schedules`     | Maintenance schedule management            | JWT            |
| `/iot`           | Telemetry and equipment monitoring         | JWT            |
| `/reports`       | Reports and data analysis                  | JWT            |
| `/audit-logs`    | System activity history                    | JWT            |
| `/notifications` | Notification management                    | JWT            |
| `/uploads`       | File upload management                     | JWT            |

**Note:** All protected endpoints require a valid JWT access token. IoT device submissions use API Key authentication.

## 4. Project Structure

```text
src/
├── common/           # Middleware, helper and constants
├── controllers/      # HTTP request handlers
├── repositories/     # Database operations
├── routers/          # API route definitions
├── services/         # Business logic

prisma/               # Prisma configuration and database contracts
server.js             # Application entry point
package.json
.env.example
README.md
```

## 5. Requirements

Make sure the following tools are installed:

- Node.js
- npm
- PostgreSQL
- Git

## 6. Installation & Configuration

### Step 1: Clone the repository

```bash
git clone <repository-url>
cd <project-folder>
```

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Configure environment variables

Create a `.env` file in the project root based on `.env.example`.

Configure the required database, authentication, email, and cloud storage credentials.

### Step 4: Configure the database

Make sure PostgreSQL is running and the database connection is correctly configured in `.env`.

If the project uses Prisma migrations, apply the migrations before starting the server:

```bash
npx prisma migrate deploy
```

### Step 5: Start the application

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

## 7. Environment Variables

The following is an example of environment variables. Update the names to match the actual application configuration.

| Variable                | Description                  |
| ----------------------- | ---------------------------- |
| `PORT`                  | Backend server port          |
| `DATABASE_URL`          | PostgreSQL connection string |
| `JWT_SECRET`            | JWT signing secret           |
| `CLIENT_URL`            | Frontend application URL     |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name        |
| `CLOUDINARY_API_KEY`    | Cloudinary API key           |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret        |
| `SMTP_HOST`             | Email server host            |
| `SMTP_PORT`             | Email server port            |
| `SMTP_USER`             | Email account                |
| `SMTP_PASS`             | Email account password       |

Additional environment variables may be required depending on the application configuration.

## 8. API Documentation

This project uses Swagger for API documentation.

After starting the server, access the Swagger UI at:

```text
http://localhost:<PORT>/api-docs
```

Replace `<PORT>` with the configured server port.

## 9. Available Scripts

| Command          | Description                                   |
| ---------------- | --------------------------------------------- |
| `npm install`    | Install project dependencies                  |
| `npm run dev`    | Start development server with Nodemon and TSX |
| `npm start`      | Start the application                         |
| `npm run prisma` | Infer and emit Prisma contracts               |
| `npm test`       | Test script (not configured yet)              |

## 10. Authentication

Protected API endpoints use JWT authentication.

Include the access token in the HTTP request header:

```http
Authorization: Bearer <access_token>
```

IoT devices authenticate when submitting telemetry data using the `X-API-Key` header.

## 11. Development Notes

- Never commit `.env` files or sensitive credentials.
- Use `.env.example` to document required environment variables.
- Validate incoming requests before processing business logic.
- Follow the existing project architecture when adding new modules.
- Ensure database changes are properly managed.

## 12. Author

**Project:** Enterprise Maintenance Management System (CMMS)

**Backend:** Development Team
