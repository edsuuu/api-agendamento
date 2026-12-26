/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { IProceduresController } from '../interfaces/IProceduresController';
import { IProceduresService } from '../interfaces/IProceduresService';

export class ProceduresController implements IProceduresController {
    public constructor(private readonly proceduresService: IProceduresService) {}

    public async getallAndOneProcedures(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const businessId = req.params.business;

            const gellAll = await this.proceduresService.gellAllProceduresByBusiness(businessId);

            return ResponseHandler.success(
                res,
                200,
                gellAll,
                'Todos procedimentos retornados com sucesso',
            );
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async getOneProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const procedure = await this.proceduresService.getOneProcedure(req.params.id);

            if (!procedure) {
                return ResponseHandler.error(res, 404, 'Procedimento não encontrado');
            }

            return ResponseHandler.success(
                res,
                200,
                procedure,
                'Procedimento retornado com sucesso',
            );
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao buscar procedimento');
        }
    }

    public async createOneProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name, description, duration, price, photo, procedures_categories_id } =
                req.body;

            const { businessId } = res.locals.user;

            if (!businessId) {
                return ResponseHandler.error(res, 400, 'Usuário não possui comércio');
            }

            const created = await this.proceduresService.createdNewProcedure(
                name,
                description,
                duration,
                price,
                businessId,
                photo,
                procedures_categories_id,
            );

            if (!created) {
                return ResponseHandler.error(res, 400, 'Erro ao criar novo Procedimento ');
            }

            if (created instanceof Error) {
                return ResponseHandler.error(res, 400, created.message);
            }

            return ResponseHandler.success(res, 201, created, 'Procedimento criado com sucesso.');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async editOneProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { id } = req.params;

            const { name, description, duration, price, photo, procedures_categories_id } =
                req.body;

            const updated = await this.proceduresService.updateProcedure(
                name,
                description,
                duration,
                price,
                id,
                res.locals.user.businessId,
                procedures_categories_id,
                photo,
            );

            if (!updated) {
                return ResponseHandler.error(res, 404, 'Procedimento não encontrado');
            }

            if (updated instanceof Error) {
                return ResponseHandler.error(res, 400, updated.message);
            }

            return ResponseHandler.success(
                res,
                200,
                updated,
                'Procedimento atualizado com sucesso.',
            );
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async deleteOneProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { id } = req.params;

            const deleted = await this.proceduresService.deleteProcedure(
                id,
                res.locals.user.businessId,
            );

            if (!deleted) {
                return ResponseHandler.error(res, 404, 'Procedimento não encontrado');
            }

            return ResponseHandler.success(res, 200, deleted, 'Procedimento deletado com sucesso.');
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async createCategoryForProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name } = req.body;

            const { businessId } = res.locals.user;

            if (!businessId) {
                return ResponseHandler.error(res, 400, 'Usuário não possui comércio');
            }

            const created = await this.proceduresService.createdNewProcedureCategory(
                name,
                businessId,
            );
            if (created instanceof Error) {
                return ResponseHandler.error(res, 400, created.message);
            }

            return ResponseHandler.success(res, 201, created, 'Categoria criada com sucesso.');
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async getAllCategoriesForProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const businessId = req.params.business;

            const categories =
                await this.proceduresService.gellAllProceduresCategoryByBusiness(businessId);

            if (categories instanceof Error) {
                return ResponseHandler.error(res, 400, categories.message);
            }

            return ResponseHandler.success(
                res,
                200,
                categories,
                'Categorias retornadas com sucesso.',
            );
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async editOneCategoryProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { id } = req.params;

            const { name } = req.body;

            const updated = await this.proceduresService.updateProcedureCategory(
                name,
                id,
                res.locals.user.businessId,
            );

            if (!updated) {
                return ResponseHandler.error(res, 404, 'Categoria não encontrada');
            }

            if (updated instanceof Error) {
                return ResponseHandler.error(res, 400, updated.message);
            }

            return ResponseHandler.success(res, 200, updated, 'Categoria atualizada com sucesso.');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }

    public async deleteOneCategoryProcedure(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { id } = req.params;

            const deleted = await this.proceduresService.deleteProcedureCategory(
                id,
                res.locals.user.businessId,
            );

            if (!deleted) {
                return ResponseHandler.error(res, 404, 'Categoria não encontrada');
            }

            return ResponseHandler.success(res, 200, deleted, 'Categoria deletada com sucesso.');
        } catch (error: any) {
            emitConsole(error);
            return ResponseHandler.error(res, 400, error.message);
        }
    }
}
