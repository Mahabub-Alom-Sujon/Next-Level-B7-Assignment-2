import type { Request, Response } from "express";
import  { IssueService } from "./Issue.service";

const createIssue =async (req: Request, res: Response) => {
    try {
        const user = req.user;

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized",
            });
        }

        const result = await IssueService.createIssueIntoDB(
            req.body,
            user.id
        );

        res.status(201).json({
            success: true,
            message: "Issue created successfully",
            data: result,
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
}

const getAllIssues = async (req: Request, res: Response) => {
    try {
        const result = await IssueService.getAllIssueFromDB(req.query);
        res.status(200).json({
            success: true,
            message: "Issue All successfully!",
            data: result,
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message,
            error: error,
        });
    }
}

const getSingleIssue = async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        const result = await IssueService.getSingleIssueFromDB(id as string);
        if (result.rows.length === 0) {
            res.status(404).json({
                success: false,
                message: "User Not found!",
                data: {},
            });
        }

        res.status(200).json({
            success: true,
            // message: "User retrived successfully!",
            data: result.rows[0],
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message,
            error: error,
        });
    }
}
const updateIssue = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const user = req.user;

        const result = await IssueService.updateIssueIntoDB(
            req.body,
            id as string,
            user!.id,
            user!.role as string
        );

        res.status(200).json({
            success: true,
            message: "Issue updated successfully",
            data: result,
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message,
            error: error,
        });
    }
};

const deleteIssue = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const result = await IssueService.deleteIssueFromDB(id as string);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Issue not found",
            });
        }

        res.status(200).json({
            success: true,
            message: "Issue deleted successfully",
        });
    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};
export const issueController = {
    createIssue,
    getAllIssues,
    getSingleIssue,
    updateIssue,
    deleteIssue,
}
