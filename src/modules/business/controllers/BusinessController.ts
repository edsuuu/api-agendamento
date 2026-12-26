/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { IBusinessController } from '../interface/IBusinessController';
import { IBusinessService } from '../interface/IBusinessService';

export class BusinessController implements IBusinessController {
    public constructor(private readonly businessService: IBusinessService) {}

    public async getAlldataUserAndBusiness(req: Request, res: Response) {
        try {
            const { id, permission } = res.locals.user;

            if (permission === Permissions.Client) {
                return ResponseHandler.error(res, 400, 'Usuário não possui comercio');
            }

            const dados = await this.businessService.getAlldataBusinessAndUser(id);

            return ResponseHandler.success(res, 200, dados, 'Sucesso ao trazer dados');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao trazer dados');
        }
    }

    public async createBusiness(req: Request, res: Response) {
        try {
            const { id, permission } = res.locals.user;

            if (permission !== Permissions.Costumer) {
                return ResponseHandler.error(res, 403, 'Acesso negado');
            }

            const { name, segment_type_id } = req.body;

            const created = await this.businessService.createBusiness(id, name, segment_type_id);

            if (created instanceof Error) {
                return ResponseHandler.error(res, 400, created.message);
            }

            return ResponseHandler.success(res, 201, created, 'Comércio criado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao criar comércio');
        }
    }

    public async updateBusiness(req: Request, res: Response) {
        try {
            const { businessId } = res.locals.user;

            if (!businessId) {
                return ResponseHandler.error(res, 400, 'Usuário não possui comércio');
            }

            const { name, documents, address, city, state, zip, photo } = req.body;

            const updated = await this.businessService.updateBusiness(businessId, {
                name,
                documents,
                address,
                city,
                state,
                zip,
                photo,
            });

            if (updated instanceof Error) {
                return ResponseHandler.error(res, 400, updated.message);
            }

            return ResponseHandler.success(res, 200, updated, 'Comércio atualizado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao atualizar comércio');
        }
    }
}
