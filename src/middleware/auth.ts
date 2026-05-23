import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../config";
import { pool } from "../db";
import type { ROLES } from "../types";

const auth = (...roles: ROLES[]) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const token = req.headers.authorization;

            if (!token) {
                return res.status(401).json({
                    success: false,
                    message: "Unauthorized access!!",
                });
            }

            const decoded = jwt.verify(
                token,
                config.secret as string
            ) as JwtPayload;

            const userData = await pool.query(
                `SELECT * FROM users WHERE email=$1`,
                [decoded.email]
            );

            if (userData.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "User not found!",
                });
            }

            const user = userData.rows[0];

            // Role check
            if (roles.length > 0 && !roles.includes(user.role)) {
                return res.status(403).json({
                    success: false,
                    message: "Forbidden! You don't have access.",
                });
            }

            // attach full user (better than decoded)
            req.user = {
                ...decoded,
                id: user.id,
                email: user.email,
                role: user.role,
            };

            next();
        } catch (error) {
            next(error);
        }
    };
};

export default auth;