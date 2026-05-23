import { Router } from "express";
import {issueController} from "./Issue.controller";
import { USER_ROLE } from "../../types";
import auth from "../../middleware/auth";

const router = Router();

router.post("/issues", auth (USER_ROLE.contributor, USER_ROLE.maintainer) , issueController.createIssue);
router.get("/issues", issueController.getAllIssues);
router.get("/issues/:id", issueController.getSingleIssue);
router.patch("/issues/:id", auth (USER_ROLE.contributor, USER_ROLE.maintainer), issueController.updateIssue);
router.delete("/issues/:id", auth(USER_ROLE.maintainer), issueController.deleteIssue);

export const issurRoute = router;