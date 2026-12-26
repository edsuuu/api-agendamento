import { NextFunction, Request, Response } from 'express';
import validator from 'validator';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { AppointmentStatus } from '../interfaces/EnumAppointmentStatus';

interface FieldRule {
    isValid: boolean;
    message: string;
    campo: string;
}

const instant = /^2\d{3}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/;

export class AppointmentsMiddleware {
    public requiresOwner(_req: Request, res: Response, next: NextFunction): void | Response {
        const { permission, businessId } = res.locals.user;

        if (permission !== Permissions.Client && !businessId) {
            return ResponseHandler.error(res, 400, 'Usuário não possui comércio');
        }

        return next();
    }

    public listedSlots(req: Request, res: Response, next: NextFunction): void | Response {
        const { procedure_id, date } = req.query;

        return AppointmentsMiddleware.finish(
            [
                AppointmentsMiddleware.procedureRule(procedure_id),
                AppointmentsMiddleware.dateRule(date, 'Data'),
            ],
            res,
            next,
        );
    }

    public listedAppointments(req: Request, res: Response, next: NextFunction): void | Response {
        const { from, to, page = '1', per_page = '20' } = req.query;

        return AppointmentsMiddleware.finish(
            [
                AppointmentsMiddleware.dateRule(from, 'Início'),
                AppointmentsMiddleware.dateRule(to, 'Fim'),
                {
                    isValid: String(from) <= String(to),
                    message: 'Campo Fim não pode ser antes do Início',
                    campo: 'Fim',
                },
                {
                    isValid: validator.isInt(String(page), { min: 1, max: 1_000_000 }),
                    message: 'Campo Página deve ser um número a partir de 1',
                    campo: 'Página',
                },
                {
                    isValid: validator.isInt(String(per_page), { min: 1, max: 100 }),
                    message: 'Campo Itens por página deve ser um número de 1 a 100',
                    campo: 'Itens por página',
                },
            ],
            res,
            next,
        );
    }

    public createdAppointment(req: Request, res: Response, next: NextFunction): void | Response {
        const { procedure_id, starts_at, client_name } = req.body;

        return AppointmentsMiddleware.finish(
            [
                AppointmentsMiddleware.procedureRule(procedure_id),
                AppointmentsMiddleware.instantRule(starts_at),
                {
                    isValid:
                        res.locals.user.permission === Permissions.Client ||
                        (typeof client_name === 'string' &&
                            client_name.trim().length >= 3 &&
                            client_name.length <= 128),
                    message: 'Campo Nome do cliente deve ter de 3 a 128 caracteres',
                    campo: 'Nome do cliente',
                },
            ],
            res,
            next,
        );
    }

    public rescheduled(req: Request, res: Response, next: NextFunction): void | Response {
        return AppointmentsMiddleware.finish(
            [AppointmentsMiddleware.instantRule(req.body.starts_at)],
            res,
            next,
        );
    }

    public changedStatus(req: Request, res: Response, next: NextFunction): void | Response {
        const allowed = Object.values(AppointmentStatus).filter(
            (status) => status !== AppointmentStatus.Scheduled,
        );

        return AppointmentsMiddleware.finish(
            [
                {
                    isValid: allowed.includes(req.body.status),
                    message: `Campo Estado deve ser um destes: ${allowed.join(', ')}`,
                    campo: 'Estado',
                },
            ],
            res,
            next,
        );
    }

    private static procedureRule(value: unknown): FieldRule {
        return {
            isValid: typeof value === 'string' && value !== '',
            message: 'Campo ID do procedimento não pode ficar vazio',
            campo: 'ID do procedimento',
        };
    }

    private static dateRule(value: unknown, campo: string): FieldRule {
        return {
            isValid:
                typeof value === 'string' &&
                value.startsWith('2') &&
                validator.isDate(value, {
                    format: 'YYYY-MM-DD',
                    strictMode: true,
                    delimiters: ['-'],
                }),
            message: `Campo ${campo} deve ser uma data no formato AAAA-MM-DD`,
            campo,
        };
    }

    private static instantRule(value: unknown): FieldRule {
        return {
            isValid:
                typeof value === 'string' &&
                instant.test(value) &&
                validator.isISO8601(value, { strict: true }),
            message: 'Campo Horário deve ter data, hora e fuso, como 2030-01-31T09:00:00-03:00',
            campo: 'Horário',
        };
    }

    private static finish(rules: FieldRule[], res: Response, next: NextFunction): void | Response {
        const errors = rules
            .filter(({ isValid }) => !isValid)
            .map(({ message, campo }) => ({ message, campo }));

        if (errors.length > 0) {
            return res.status(400).json({ errors });
        }

        return next();
    }
}
