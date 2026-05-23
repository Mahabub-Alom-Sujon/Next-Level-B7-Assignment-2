import { pool } from "../../db";
import type {Issue} from "./Issue.interface";

const createIssueIntoDB = async (payload: Issue, reporter_id: number) => {
    const { title, description, type } = payload;

    const result = await pool.query(
        `INSERT INTO issues (title, description, type, reporter_id)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [title, description, type, reporter_id]
    );

    return result.rows[0];
};

const getAllIssueFromDB=async (queryParams: any) =>{
    const { sort = "newest", type, status } = queryParams;

    let issueQuery = `SELECT * FROM issues`;
    const values: any[] = [];
    const conditions: string[] = [];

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

    const reporterIds = [...new Set(issues.map(i => i.reporter_id))];

    let reportersMap: Record<number, any> = {};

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
        reporter: reportersMap[issue.reporter_id] || null,
    }));

    return formatted;
}

const getSingleIssueFromDB=async (id: string) =>{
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
}

const updateIssueFromDB = async (payload: Issue, id: string) => {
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

const updateIssueIntoDB = async (payload: Issue, issueId: string, userId: number, role: string) => {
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

const deleteIssueFromDB = async (issueId: string) => {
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
export const IssueService = {
    createIssueIntoDB,
    getAllIssueFromDB,
    getSingleIssueFromDB,
    updateIssueIntoDB,
    deleteIssueFromDB,
};

