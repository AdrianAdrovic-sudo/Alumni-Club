import { Request, Response } from 'express';
import prisma from '../prisma';

export const healthCheck = async (req: Request, res: Response) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.status(200).json({ status: 'UP' });
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : 'Unknown error';
        res.status(500).json({ status: 'DOWN', error: message });
    }
};
