import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { asyncLocalStorage } from '../services/logger.service';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = uuidv4();
    (req as any).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    
    asyncLocalStorage.run(requestId, () => {
      next();
    });
  }
}
