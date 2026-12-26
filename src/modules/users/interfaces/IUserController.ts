import { Request, Response } from 'express';

export interface IUserController {
    updateProfile(req: Request, res: Response): Promise<Response<string, Record<string, string>>>;
    updatePassword(req: Request, res: Response): Promise<Response<string, Record<string, string>>>;
    createAdminUser(req: Request, res: Response): Promise<Response<string, Record<string, string>>>;
    createBusinessUser(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>>;
    createClientUser(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>>;
}
