/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { IUserController } from '../interfaces/IUserController';
import { IUserService } from '../interfaces/IUserService';

export class UserController implements IUserController {
    public constructor(private readonly userService: IUserService) {}

    public async createAdminUser(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name, email, password, photo, number_phone } = req.body;

            const result = await this.userService.createUserAdmin(
                name,
                email,
                password,
                photo,
                number_phone,
            );

            if (!result) {
                return ResponseHandler.error(res, 400, 'Erro ao usuário cliente');
            }

            if (result instanceof Error) {
                return ResponseHandler.error(res, 400, result.message);
            }

            return ResponseHandler.success(res, 201, result, 'Usuario cliente criado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }
    public async createBusinessUser(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name, email, name_business, password, photo, number_phone, segment_type_id } =
                req.body;

            const result = await this.userService.createUserBusiness(
                name,
                email,
                name_business,
                password,
                photo,
                number_phone,
                segment_type_id,
            );

            if (!result) {
                return ResponseHandler.error(res, 400, 'Erro ao usuário cliente');
            }

            if (result instanceof Error) {
                return ResponseHandler.error(res, 400, result.message);
            }

            return ResponseHandler.success(res, 201, result, 'Usuario cliente criado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }
    public async createClientUser(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name, email, password, photo, number_phone } = req.body;

            const result = await this.userService.createUserClient(
                name,
                email,
                password,
                photo,
                number_phone,
            );

            if (!result) {
                return ResponseHandler.error(res, 400, 'Erro ao usuário cliente');
            }

            if (result instanceof Error) {
                return ResponseHandler.error(res, 400, result.message);
            }

            return ResponseHandler.success(res, 201, result, 'Usuario cliente criado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }

    public async updateProfile(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name, number_phone, photo } = req.body;

            const updated = await this.userService.updateProfile(
                res.locals.user.id,
                name,
                number_phone,
                photo,
            );

            return ResponseHandler.success(res, 200, updated, 'Dados atualizados com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }

    public async updatePassword(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { current_password, new_password } = req.body;

            const error = await this.userService.updatePassword(
                res.locals.user.id,
                current_password,
                new_password,
                req.cookies.sid,
            );

            if (error) {
                return ResponseHandler.error(res, 400, error.message);
            }

            return ResponseHandler.success(res, 200, null, 'Senha alterada com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }
}
