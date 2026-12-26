import { NextFunction, Request, Response } from 'express';

import { PhotoUrl } from '../../../utils/PhotoUrl';

interface ErrorsProtocol {
    message: string;
    campo: string;
}

export class BusinessMiddleware {
    public createdBusiness(req: Request, res: Response, next: NextFunction): void | Response {
        const { name, segment_type_id } = req.body;

        const errors: Array<ErrorsProtocol> = [];

        if (!BusinessMiddleware.isText(name, 3, 255)) {
            errors.push({ message: 'Campo Nome deve ter de 3 a 255 caracteres', campo: 'Nome' });
        }

        if (!BusinessMiddleware.isText(segment_type_id, 1, 255)) {
            errors.push({
                message: 'Campo ID do segmento não pode ficar vazio',
                campo: 'ID do segmento',
            });
        }

        return BusinessMiddleware.finish(errors, res, next);
    }

    public updatedBusiness(req: Request, res: Response, next: NextFunction): void | Response {
        const { name, documents, address, city, state, zip, photo } = req.body;

        const fieldsToValidate = [
            {
                value: name,
                isValid: BusinessMiddleware.isText(name, 3, 255),
                message: 'Campo Nome deve ter de 3 a 255 caracteres',
                campo: 'Nome',
            },
            {
                value: documents,
                isValid: BusinessMiddleware.matches(
                    documents,
                    /^(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/,
                ),
                message: 'Campo Documento deve ser um CPF ou CNPJ formatado',
                campo: 'Documento',
            },
            {
                value: address,
                isValid: BusinessMiddleware.isText(address, 1, 60),
                message: 'Campo Endereço deve ter de 1 a 60 caracteres',
                campo: 'Endereço',
            },
            {
                value: city,
                isValid: BusinessMiddleware.isText(city, 1, 255),
                message: 'Campo Cidade deve ter de 1 a 255 caracteres',
                campo: 'Cidade',
            },
            {
                value: state,
                isValid: BusinessMiddleware.matches(state, /^[A-Za-z]{2}$/),
                message: 'Campo Estado deve ter 2 letras',
                campo: 'Estado',
            },
            {
                value: zip,
                isValid: BusinessMiddleware.matches(zip, /^\d{5}-\d{3}$/),
                message: 'Campo CEP deve estar no formato 00000-000',
                campo: 'CEP',
            },
            {
                value: photo,
                isValid: PhotoUrl.isValid(photo, 255),
                message: 'Campo Foto deve ser uma URL de até 255 caracteres',
                campo: 'Foto',
            },
        ];

        const errors = fieldsToValidate
            .filter(({ value, isValid }) => value !== undefined && !isValid)
            .map(({ message, campo }) => ({ message, campo }));

        return BusinessMiddleware.finish(errors, res, next);
    }

    private static isText(value: unknown, minLength: number, maxLength: number): boolean {
        return typeof value === 'string' && value.length >= minLength && value.length <= maxLength;
    }

    private static matches(value: unknown, format: RegExp): boolean {
        return typeof value === 'string' && format.test(value);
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
