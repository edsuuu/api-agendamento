import { NextFunction, Request, Response } from 'express';

interface ErrorsProtocol {
    message: string;
    campo: string;
}

export class SegmentsMiddleware {
    public createdSegment(req: Request, res: Response, next: NextFunction): void | Response {
        const errors: Array<ErrorsProtocol> = [];

        SegmentsMiddleware.validateName(req.body.name, 20, errors);

        return SegmentsMiddleware.finish(errors, res, next);
    }

    public createdSegmentType(req: Request, res: Response, next: NextFunction): void | Response {
        const { name, segment_id } = req.body;

        const errors: Array<ErrorsProtocol> = [];

        SegmentsMiddleware.validateName(name, 40, errors);

        if (typeof segment_id !== 'string' || segment_id === '') {
            errors.push({
                message: 'Campo ID do segmento não pode ficar vazio',
                campo: 'ID do segmento',
            });
        }

        return SegmentsMiddleware.finish(errors, res, next);
    }

    private static validateName(name: unknown, maxLength: number, errors: ErrorsProtocol[]): void {
        if (typeof name !== 'string' || name.trim() === '' || name.length > maxLength) {
            errors.push({
                message: `Campo Nome deve ter de 1 a ${maxLength} caracteres`,
                campo: 'Nome',
            });
        }
    }

    private static finish(
        errors: ErrorsProtocol[],
        res: Response,
        next: NextFunction,
    ): void | Response {
        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        return next();
    }
}
