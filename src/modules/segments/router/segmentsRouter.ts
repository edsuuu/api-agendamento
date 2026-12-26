import { Router } from 'express';

import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { authPermission } from '../../../middleware/AuthPermission';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { SegmentsController } from '../controller/SegmentsController';
import { SegmentsMiddleware } from '../middleware/SegmentsMiddleware';
import { SegmentsRepository } from '../repositories/SegmentsRepository';
import { SegmentsTypesRepository } from '../repositories/SegmentsTypesRepository';
import { SegmentsService } from '../services/SegmentsService';

const segmentsRoute = Router();

const segmentsTypesRepository = new SegmentsTypesRepository();

const segmentsRepository = new SegmentsRepository();

const segmentsService = new SegmentsService(segmentsRepository, segmentsTypesRepository);

const segmentsController = new SegmentsController(segmentsService);

const segmentsMiddleware = new SegmentsMiddleware();

segmentsRoute.get('/', (req, res) => segmentsController.getAllSegments(req, res));
segmentsRoute.get('/id/:id', (req, res) => segmentsController.getSegmentById(req, res));
segmentsRoute.get('/types', (req, res) => segmentsController.getAllSegmentTypes(req, res));
segmentsRoute.get('/types/id/:id', (req, res) => segmentsController.getSegmentTypeById(req, res));

segmentsRoute.post(
    '/',
    AuthLoginRequired,
    authPermission([Permissions.Admin]),
    segmentsMiddleware.createdSegment,
    (req, res) => segmentsController.createSegment(req, res),
);

segmentsRoute.post(
    '/types',
    AuthLoginRequired,
    authPermission([Permissions.Admin]),
    segmentsMiddleware.createdSegmentType,
    (req, res) => segmentsController.createSegmentType(req, res),
);

export { segmentsRoute };
