import { Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { IBusinessHoursService } from '../interfaces/IBusinessHoursService';

export class BusinessHoursController {
    public constructor(private readonly businessHoursService: IBusinessHoursService) {}

    public async getHours(req: Request, res: Response): Promise<Response> {
        try {
            const hours = await this.businessHoursService.getHours(req.params.business);

            if (!hours) {
                return ResponseHandler.error(res, 404, 'Comércio não encontrado');
            }

            return ResponseHandler.success(res, 200, hours, 'Funcionamento retornado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao buscar funcionamento');
        }
    }

    public async replaceHours(req: Request, res: Response): Promise<Response> {
        try {
            const { businessId } = res.locals.user;

            if (!businessId) {
                return ResponseHandler.error(res, 400, 'Usuário não possui comércio');
            }

            const hours = await this.businessHoursService.replaceHours(
                businessId,
                req.body.periods,
            );

            return ResponseHandler.success(res, 200, hours, 'Funcionamento atualizado com sucesso');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao atualizar funcionamento');
        }
    }
}
