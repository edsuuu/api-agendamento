import { Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { ISegmentController } from '../intefaces/ISegmentController';
import { ISegmentsService } from '../intefaces/ISegmentsService';

export class SegmentsController implements ISegmentController {
    public constructor(private readonly segmentsService: ISegmentsService) {}

    public async createSegment(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const created = await this.segmentsService.createSegment(req.body.name);

            if (created instanceof Error) {
                return ResponseHandler.error(res, 400, created.message);
            }

            return ResponseHandler.success(res, 201, created, 'Segmento criado com sucesso!');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao criar segmento');
        }
    }

    public async createSegmentType(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const { name, segment_id } = req.body;

            const created = await this.segmentsService.createSegmentType(name, segment_id);

            if (created instanceof Error) {
                return ResponseHandler.error(res, 400, created.message);
            }

            return ResponseHandler.success(
                res,
                201,
                created,
                'Tipo de segmento criado com sucesso!',
            );
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao criar tipo de segmento');
        }
    }

    public async getAllSegments(
        req: Request,
        res: Response,
    ): Promise<Response<string[], Record<string, string>>> {
        try {
            const data = await this.segmentsService.getAllSegments();

            return ResponseHandler.success(
                res,
                200,
                data,
                'Todos segmentos retornado com sucesso!',
            );
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao buscar segmentos');
        }
    }
    public async getSegmentById(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const segmentId = req.params.id;

            if (!segmentId) {
                return ResponseHandler.error(res, 400, 'Sem Id do Segmento');
            }

            const data = await this.segmentsService.getOneSegment(segmentId);

            if (!data) {
                return ResponseHandler.error(res, 404, 'Segmento não encontrado');
            }

            return ResponseHandler.success(res, 200, data, 'Segmento retornado com sucesso!');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao buscar segmento');
        }
    }

    public async getAllSegmentTypes(
        req: Request,
        res: Response,
    ): Promise<Response<string[], Record<string, string>>> {
        try {
            const { segment_id } = req.query;

            const data = await this.segmentsService.getAllSegmentsTypes(
                segment_id ? String(segment_id) : undefined,
            );

            return ResponseHandler.success(
                res,
                200,
                data,
                'Todos tipos de segmento retornado com sucesso!',
            );
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao buscar tipos de segmento');
        }
    }

    public async getSegmentTypeById(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            const segmentTypeId = req.params.id;

            if (!segmentTypeId) {
                return ResponseHandler.error(res, 400, 'Sem Id do Segmento type');
            }

            const data = await this.segmentsService.getOneSegmentType(segmentTypeId);

            if (!data) {
                return ResponseHandler.error(res, 404, 'Tipo de segmento não encontrado');
            }

            return ResponseHandler.success(
                res,
                200,
                data,
                'Tipo de segmento retornado com sucesso!',
            );
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500, 'Erro ao buscar tipo de segmento');
        }
    }
}
