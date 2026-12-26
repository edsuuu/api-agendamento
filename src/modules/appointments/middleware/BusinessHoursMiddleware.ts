import { NextFunction, Request, Response } from 'express';

import { IBusinessPeriod } from '../interfaces/IBusinessPeriod';

const time = /^([01]\d|2[0-3]):[0-5]\d$/;

export class BusinessHoursMiddleware {
    public replacedHours(req: Request, res: Response, next: NextFunction): void | Response {
        const { periods } = req.body;

        if (!Array.isArray(periods) || !periods.every(BusinessHoursMiddleware.isPeriod)) {
            return BusinessHoursMiddleware.refuse(
                res,
                'Cada período precisa de weekday de 0 (domingo) a 6 (sábado) e de opens_at antes de closes_at, no formato HH:MM',
            );
        }

        if (BusinessHoursMiddleware.hasOverlap(periods)) {
            return BusinessHoursMiddleware.refuse(
                res,
                'Os períodos do mesmo dia não podem se sobrepor',
            );
        }

        return next();
    }

    private static isPeriod(period: Partial<IBusinessPeriod> | null): boolean {
        const { weekday, opens_at, closes_at } = period ?? {};

        return (
            Number.isInteger(weekday) &&
            Number(weekday) >= 0 &&
            Number(weekday) <= 6 &&
            typeof opens_at === 'string' &&
            typeof closes_at === 'string' &&
            time.test(opens_at) &&
            (time.test(closes_at) || closes_at === '24:00') &&
            opens_at < closes_at
        );
    }

    private static hasOverlap(periods: IBusinessPeriod[]): boolean {
        const sorted = periods.toSorted(
            (first, second) =>
                first.weekday - second.weekday || first.opens_at.localeCompare(second.opens_at),
        );

        return sorted.some(
            ({ weekday, opens_at }, index) =>
                index > 0 &&
                sorted[index - 1].weekday === weekday &&
                opens_at < sorted[index - 1].closes_at,
        );
    }

    private static refuse(res: Response, message: string): Response {
        return res.status(400).json({ errors: [{ message, campo: 'Períodos' }] });
    }
}
