import { Router } from 'express';

import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { BusinessRepository } from '../../business/repository/BusinessRepository';
import { ProceduresRepository } from '../../procedures/repository/ProceduresRepository';
import { AppointmentsController } from '../controller/AppointmentsController';
import { AppointmentsMiddleware } from '../middleware/AppointmentsMiddleware';
import { AppointmentsRepository } from '../repository/AppointmentsRepository';
import { BusinessHoursRepository } from '../repository/BusinessHoursRepository';
import { AppointmentsService } from '../service/AppointmentsService';

const appointmentsRouter = Router();

const appointmentsController = new AppointmentsController(
    new AppointmentsService(
        new AppointmentsRepository(),
        new BusinessHoursRepository(),
        new BusinessRepository(),
        new ProceduresRepository(),
    ),
);

const appointmentsMiddleware = new AppointmentsMiddleware();

appointmentsRouter.get('/slots', appointmentsMiddleware.listedSlots, (req, res) =>
    appointmentsController.getSlots(req, res),
);

appointmentsRouter.get(
    '/',
    AuthLoginRequired,
    appointmentsMiddleware.requiresOwner,
    appointmentsMiddleware.listedAppointments,
    (req, res) => appointmentsController.getAppointments(req, res),
);

appointmentsRouter.post(
    '/',
    AuthLoginRequired,
    appointmentsMiddleware.requiresOwner,
    appointmentsMiddleware.createdAppointment,
    (req, res) => appointmentsController.createAppointment(req, res),
);

appointmentsRouter.put(
    '/:id',
    AuthLoginRequired,
    appointmentsMiddleware.requiresOwner,
    appointmentsMiddleware.rescheduled,
    (req, res) => appointmentsController.reschedule(req, res),
);

appointmentsRouter.put(
    '/:id/status',
    AuthLoginRequired,
    appointmentsMiddleware.requiresOwner,
    appointmentsMiddleware.changedStatus,
    (req, res) => appointmentsController.changeStatus(req, res),
);

export { appointmentsRouter };
