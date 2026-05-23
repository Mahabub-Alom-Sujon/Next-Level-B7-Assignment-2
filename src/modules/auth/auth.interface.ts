export interface IUser {
    name: string;
    email: string;
    password: string;
    role?: string; // contributor, maintainer => Task
}