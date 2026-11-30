// This file extends the express library's types to include custom request properties.

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        email: string;
        role: string;
      };
      file?: any;
      files?: any[];
    }
  }
}

export {};
