import bcrypt from "bcryptjs";
import { pool } from "../../db";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../../config";
import type { IUser } from "./auth.interface";

const createUserIntoDB = async (payload: IUser) => {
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

const loginUserIntoDB = async (payload: {
    email: string;
    password: string;
}) => {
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
        email: user.email,
    };

    const token = jwt.sign(
        jwtpayload, config.secret as string,
        {
            expiresIn: "7d",
        }
    );

    // const refreshToken = jwt.sign(
    //     jwtpayload,
    //     config.refresh_secret as string,
    //     {
    //         expiresIn: "10d",
    //     }
    // );

    const { password: _, ...userWithoutPassword } = user;
    return {
        token,
        user: userWithoutPassword,
        //refreshToken
    };
};

const generateFreshToken = async (token: string) => {
    if (!token) {
        throw new Error("Unauthorized");
    }

    const decoded = jwt.verify(
        token,
        config.refresh_secret as string
    ) as JwtPayload;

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
        email: user.email,
    };

    const accessToken = jwt.sign(
        jwtpayload,
        config.secret as string,
        {
            expiresIn: "1d",
        }
    );

    return { accessToken };
};

export const authService = {
    loginUserIntoDB,
    generateFreshToken,
    createUserIntoDB,
};