
            import { createRequire } from 'module';
            const require = createRequire(import.meta.url);
        

// src/app.ts
import CookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

// src/middleware/globalErrorHandler.ts
var globalErrorHandler = (err, req, res, next) => {
  res.status(500).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
};
var globalErrorHandler_default = globalErrorHandler;

// src/middleware/logger.ts
import fs from "fs";
var logger = (req, res, next) => {
  console.log("Method - URL - Time:", req.method, req.url, Date.now());
  const log = `
Method -> ${req.method} - Time -> ${Date.now()} - URL -> ${req.url}
`;
  fs.appendFile("logger.txt", log, (err) => {
  });
  next();
};
var logger_default = logger;

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/modules/auth/auth.service.ts
import bcrypt from "bcryptjs";

// src/db/index.ts
import { Pool } from "pg";

// src/config/index.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
var config = {
  connection_string: process.env.CONNECTIONSTRING,
  port: process.env.PORT,
  secret: process.env.JWT_SECRET,
  refresh_secret: process.env.JWT_REFRESH_SECRET
};
var config_default = config;

// src/db/index.ts
var pool = new Pool({
  connectionString: config_default.connection_string,
  ssl: {
    rejectUnauthorized: false
  }
});
var initDB = async () => {
  try {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users(
        id SERIAL PRIMARY KEY,
        name VARCHAR(20) NOT NULL,
        email VARCHAR(20) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'contributor' CHECK (role IN ('contributor', 'maintainer')),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
        )
        `);
    await pool.query(`
            CREATE TABLE IF NOT EXISTS issues (
                id SERIAL PRIMARY KEY,
                title VARCHAR(150) NOT NULL,
                description TEXT NOT NULL,
                type VARCHAR(20) NOT NULL CHECK (type IN ('bug', 'feature_request')),
                status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
                reporter_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
        `);
    console.log("Database connected successfully!");
  } catch (error) {
    console.log(error);
  }
};

// src/modules/auth/auth.service.ts
import jwt from "jsonwebtoken";
var createUserIntoDB = async (payload) => {
  const { name, email, password, role } = payload;
  const hashPassword = await bcrypt.hash(password, 8);
  const result = await pool.query(
    `
        INSERT INTO users (name, email, password, role)
        VALUES ($1, $2, $3, COALESCE($4,'contributor'))
        RETURNING id, name, email, role
        `,
    [name, email, hashPassword, role]
  );
  return result.rows[0];
};
var loginUserIntoDB = async (payload) => {
  const { email, password } = payload;
  const userData = await pool.query(
    `SELECT * FROM users WHERE email=$1`,
    [email]
  );
  if (userData.rows.length === 0) {
    throw new Error("Invalid Credentials!");
  }
  const user = userData.rows[0];
  const matchPassword = await bcrypt.compare(
    password,
    user.password
  );
  if (!matchPassword) {
    throw new Error("Invalid Credentials!");
  }
  const jwtpayload = {
    id: user.id,
    name: user.name,
    role: user.role,
    email: user.email
  };
  const token = jwt.sign(
    jwtpayload,
    config_default.secret,
    {
      expiresIn: "7d"
    }
  );
  const { password: _, ...userWithoutPassword } = user;
  return {
    token,
    user: userWithoutPassword
    //refreshToken
  };
};
var generateFreshToken = async (token) => {
  if (!token) {
    throw new Error("Unauthorized");
  }
  const decoded = jwt.verify(
    token,
    config_default.refresh_secret
  );
  const userData = await pool.query(
    `SELECT * FROM users WHERE email=$1`,
    [decoded.email]
  );
  if (userData.rows.length === 0) {
    throw new Error("User not found!!");
  }
  const user = userData.rows[0];
  if (!user?.is_active) {
    throw new Error("Forbidden!!");
  }
  const jwtpayload = {
    id: user.id,
    name: user.name,
    role: user.role,
    email: user.email
  };
  const accessToken = jwt.sign(
    jwtpayload,
    config_default.secret,
    {
      expiresIn: "1d"
    }
  );
  return { accessToken };
};
var authService = {
  loginUserIntoDB,
  generateFreshToken,
  createUserIntoDB
};

// src/modules/auth/auth.controller.ts
var loginUser = async (req, res) => {
  try {
    const result = await authService.loginUserIntoDB(req.body);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error.message,
      error
    });
  }
};
var signupUser = async (req, res) => {
  try {
    const result = await authService.createUserIntoDB(req.body);
    res.status(201).json({
      success: true,
      message: "User login successfully!",
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
      error
    });
  }
};
var authController = {
  loginUser,
  //refreshToken,
  signupUser
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/login", authController.loginUser);
router.post("/signup", authController.signupUser);
var authRoute = router;

// src/modules/Issue/Issue.route.ts
import { Router as Router2 } from "express";

// src/modules/Issue/Issue.service.ts
var createIssueIntoDB = async (payload, reporter_id) => {
  const { title, description, type } = payload;
  const result = await pool.query(
    `INSERT INTO issues (title, description, type, reporter_id)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
    [title, description, type, reporter_id]
  );
  return result.rows[0];
};
var getAllIssueFromDB = async (queryParams) => {
  const { sort = "newest", type, status } = queryParams;
  let issueQuery = `SELECT * FROM issues`;
  const values = [];
  const conditions = [];
  if (type) {
    values.push(type);
    conditions.push(`type = $${values.length}`);
  }
  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (conditions.length) {
    issueQuery += ` WHERE ` + conditions.join(" AND ");
  }
  issueQuery += ` ORDER BY created_at ${sort === "oldest" ? "ASC" : "DESC"}`;
  const issuesResult = await pool.query(issueQuery, values);
  const issues = issuesResult.rows;
  const reporterIds = [...new Set(issues.map((i) => i.reporter_id))];
  let reportersMap = {};
  if (reporterIds.length > 0) {
    const reporterResult = await pool.query(
      `SELECT id, name, role FROM users WHERE id = ANY($1)`,
      [reporterIds]
    );
    reporterResult.rows.forEach((user) => {
      reportersMap[user.id] = user;
    });
  }
  const formatted = issues.map((issue) => ({
    id: issue.id,
    title: issue.title,
    description: issue.description,
    type: issue.type,
    status: issue.status,
    created_at: issue.created_at,
    updated_at: issue.updated_at,
    reporter: reportersMap[issue.reporter_id] || null
  }));
  return formatted;
};
var getSingleIssueFromDB = async (id) => {
  const result = await pool.query(
    `
        SELECT 
            i.id,
            i.title,
            i.description,
            i.type,
            i.status,
            i.created_at,
            i.updated_at,

            json_build_object(
                'id', u.id,
                'name', u.name,
                'role', u.role
            ) AS reporter

        FROM issues i
        JOIN users u ON i.reporter_id = u.id
        WHERE i.id = $1
        `,
    [id]
  );
  return result;
};
var updateIssueFromDB = async (payload, id) => {
  const { title, description, type } = payload;
  const result = await pool.query(
    `
            UPDATE issues
            SET
                title = COALESCE($1, title),
                description = COALESCE($2, description),
                type = COALESCE($3, type),
                updated_at = NOW()
                WHERE id = $4
                RETURNING *
        `,
    [title, description, type, id]
  );
  return result.rows[0];
};
var updateIssueIntoDB = async (payload, issueId, userId, role) => {
  const issueResult = await pool.query(
    `SELECT * FROM issues WHERE id = $1`,
    [issueId]
  );
  const issue = issueResult.rows[0];
  if (!issue) {
    throw new Error("Issue not found");
  }
  if (role === "contributor") {
    if (issue.reporter_id !== userId) {
      throw new Error("You are not authorized");
    }
    if (issue.status !== "open") {
      throw new Error("Only open issues can be updated");
    }
  }
  const updatedIssue = await updateIssueFromDB(payload, issueId);
  return updatedIssue;
};
var deleteIssueFromDB = async (issueId) => {
  const result = await pool.query(
    `
            DELETE FROM issues
            WHERE id = $1
            RETURNING *
        `,
    [issueId]
  );
  return result.rows[0];
};
var IssueService = {
  createIssueIntoDB,
  getAllIssueFromDB,
  getSingleIssueFromDB,
  updateIssueIntoDB,
  deleteIssueFromDB
};

// src/modules/Issue/Issue.controller.ts
var createIssue = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized"
      });
    }
    const result = await IssueService.createIssueIntoDB(
      req.body,
      user.id
    );
    res.status(201).json({
      success: true,
      message: "Issue created successfully",
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
var getAllIssues = async (req, res) => {
  try {
    const result = await IssueService.getAllIssueFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Issue All successfully!",
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
      error
    });
  }
};
var getSingleIssue = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await IssueService.getSingleIssueFromDB(id);
    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "User Not found!",
        data: {}
      });
    }
    res.status(200).json({
      success: true,
      // message: "User retrived successfully!",
      data: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
      error
    });
  }
};
var updateIssue = async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;
    const result = await IssueService.updateIssueIntoDB(
      req.body,
      id,
      user.id,
      user.role
    );
    res.status(200).json({
      success: true,
      message: "Issue updated successfully",
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
      error
    });
  }
};
var deleteIssue = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await IssueService.deleteIssueFromDB(id);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Issue not found"
      });
    }
    res.status(200).json({
      success: true,
      message: "Issue deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
var issueController = {
  createIssue,
  getAllIssues,
  getSingleIssue,
  updateIssue,
  deleteIssue
};

// src/types/index.ts
var USER_ROLE = {
  contributor: "contributor",
  maintainer: "maintainer"
};

// src/middleware/auth.ts
import jwt2 from "jsonwebtoken";
var auth = (...roles) => {
  return async (req, res, next) => {
    try {
      const token = req.headers.authorization;
      if (!token) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized access!!"
        });
      }
      const decoded = jwt2.verify(
        token,
        config_default.secret
      );
      const userData = await pool.query(
        `SELECT * FROM users WHERE email=$1`,
        [decoded.email]
      );
      if (userData.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found!"
        });
      }
      const user = userData.rows[0];
      if (roles.length > 0 && !roles.includes(user.role)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden! You don't have access."
        });
      }
      req.user = {
        ...decoded,
        id: user.id,
        email: user.email,
        role: user.role
      };
      next();
    } catch (error) {
      next(error);
    }
  };
};
var auth_default = auth;

// src/modules/Issue/Issue.route.ts
var router2 = Router2();
router2.post("/issues", auth_default(USER_ROLE.contributor, USER_ROLE.maintainer), issueController.createIssue);
router2.get("/issues", issueController.getAllIssues);
router2.get("/issues/:id", issueController.getSingleIssue);
router2.patch("/issues/:id", auth_default(USER_ROLE.contributor, USER_ROLE.maintainer), issueController.updateIssue);
router2.delete("/issues/:id", auth_default(USER_ROLE.maintainer), issueController.deleteIssue);
var issurRoute = router2;

// src/app.ts
var app = express();
app.use(CookieParser());
app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));
app.use(logger_default);
app.use(
  cors({
    origin: "http://localhost:3000"
  })
);
app.get("/", (req, res) => {
  res.status(200).json({
    message: "Express Server",
    author: "Next Level"
  });
});
app.use("/api/auth", authRoute);
app.use("/api", issurRoute);
app.use(globalErrorHandler_default);
var app_default = app;

// src/server.ts
var main = () => {
  initDB();
  app_default.listen(config_default.port, () => {
    console.log(`Example app listening on port ${config_default.port}`);
  });
};
main();
//# sourceMappingURL=server.js.map