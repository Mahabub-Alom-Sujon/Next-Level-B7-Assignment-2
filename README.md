Live URL: https://next-level-b7-assignment-2.vercel.app
## Features
User Authentication
- JWT Authorization & Authorization System
-  User Registration
- User Login
- Create Issue / Get All Issues /  Get Single Issue
- Update Issue
-  Delete Issue Maintainer only
- Role-based Access Control

## Tech Stack

- Node.js
- Express.js
- TypeScript
- PostgreSQL
- pg
- JWT
- bcrypt
## API Endpoints
POST /api/auth/signup
POST /api/auth/login
POST /api/issues
GET /api/issues?sort=newest
GET /api/issues/:id
PATCH /api/issues/:id
DELETE /api/issues/:id
