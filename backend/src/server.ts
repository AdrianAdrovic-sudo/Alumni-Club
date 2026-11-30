import dotenv from 'dotenv';
dotenv.config();

import app from './app';

import prisma from './prisma';

if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET nije postavljen u .env');
}

const PORT = process.env.PORT || 4000;

const startServer = async () => {
    try {
        await prisma.$connect();
        console.log('Connected to the database');

        app.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Error connecting to the database:', error);
        process.exit(1);
    }
};

startServer();
