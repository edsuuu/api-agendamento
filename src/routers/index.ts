import { Router } from 'express';

import { appointmentsRouter } from '../modules/appointments/router/AppointmentsRouter';
import { businessHoursRouter } from '../modules/appointments/router/BusinessHoursRouter';
import { authRoute } from '../modules/auth/routes/authRoute';
import { businessRouter } from '../modules/business/routes/businessRouter';
import { proceduresRouter } from '../modules/procedures/router/ProceduresRouter';
import { segmentsRoute } from '../modules/segments/router/segmentsRouter';
import { usersRoute } from '../modules/users/routes/usersRoute';

class Routers {
    private router: Router = Router();
    private versionApiV1: string = '/api/v1';

    public constructor() {
        this.initializeRoutes(this.versionApiV1);
    }

    private initializeRoutes(versionApi: string): void {
        this.router.get(`${versionApi}/`, (req, res) => res.json('Hello World!'));
        this.router.use(`${versionApi}/auth`, authRoute);
        this.router.use(`${versionApi}/users`, usersRoute);
        this.router.use(`${versionApi}/segments`, segmentsRoute);
        this.router.use(`${versionApi}/business`, businessRouter);
        this.router.use(`${versionApi}/procedures`, proceduresRouter);
        this.router.use(`${versionApi}/business-hours`, businessHoursRouter);
        this.router.use(`${versionApi}/appointments`, appointmentsRouter);
    }

    public getRouter(): Router {
        return this.router;
    }
}

export { Routers };
