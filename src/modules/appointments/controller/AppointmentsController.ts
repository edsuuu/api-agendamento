import { Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { AppointmentError } from '../errors/AppointmentError';
import { IAppointmentUser } from '../interfaces/IAppointment';
import { IAppointmentsService } from '../interfaces/IAppointmentsService';
import { AppointmentResource } from '../resources/AppointmentResource';

export class AppointmentsController {
    public constructor(private readonly appointmentsService: IAppointmentsService) {}

    public async getSlots(req: Request, res: Response): Promise<Response> {
        try {
            const slots = await this.appointmentsService.getSlots(
                String(req.query.procedure_id),
                String(req.query.date),
            );

            return ResponseHandler.success(res, 200, slots, 'Horários livres retornados');
        } catch (error) {
            return this.fail(res, error, 'Erro ao buscar horários livres');
        }
    }

    public async getAppointments(req: Request, res: Response): Promise<Response> {
        try {
            const page = Number(req.query.page ?? 1);
            const perPage = Number(req.query.per_page ?? 20);

            const { rows, count } = await this.appointmentsService.getAppointments(
                this.userOf(res),
                { from: String(req.query.from), to: String(req.query.to), page, perPage },
            );

            return ResponseHandler.success(
                res,
                200,
                {
                    items: rows.map(AppointmentResource.toJson),
                    page,
                    per_page: perPage,
                    total: count,
                },
                'Agendamentos retornados com sucesso',
            );
        } catch (error) {
            return this.fail(res, error, 'Erro ao buscar agendamentos');
        }
    }

    public async createAppointment(req: Request, res: Response): Promise<Response> {
        try {
            const { procedure_id, starts_at, client_name } = req.body;

            const created = await this.appointmentsService.createAppointment(
                this.userOf(res),
                procedure_id,
                new Date(starts_at),
                client_name,
            );

            return ResponseHandler.success(
                res,
                201,
                AppointmentResource.toJson(created),
                'Horário marcado com sucesso',
            );
        } catch (error) {
            return this.fail(res, error, 'Erro ao marcar horário');
        }
    }

    public async reschedule(req: Request, res: Response): Promise<Response> {
        try {
            const updated = await this.appointmentsService.reschedule(
                this.userOf(res),
                req.params.id,
                new Date(req.body.starts_at),
            );

            return ResponseHandler.success(
                res,
                200,
                AppointmentResource.toJson(updated),
                'Horário remarcado com sucesso',
            );
        } catch (error) {
            return this.fail(res, error, 'Erro ao remarcar horário');
        }
    }

    public async changeStatus(req: Request, res: Response): Promise<Response> {
        try {
            const updated = await this.appointmentsService.changeStatus(
                this.userOf(res),
                req.params.id,
                req.body.status,
            );

            return ResponseHandler.success(
                res,
                200,
                AppointmentResource.toJson(updated),
                'Estado do agendamento atualizado com sucesso',
            );
        } catch (error) {
            return this.fail(res, error, 'Erro ao mudar o estado do agendamento');
        }
    }

    private userOf(res: Response): IAppointmentUser {
        return res.locals.session.user;
    }

    private fail(res: Response, error: unknown, message: string): Response {
        if (error instanceof AppointmentError) {
            return ResponseHandler.error(res, error.status, error.message);
        }

        emitConsole(error);
        return ResponseHandler.error(res, 500, message);
    }
}
