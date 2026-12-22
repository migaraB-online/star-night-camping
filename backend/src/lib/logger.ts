import { pino } from 'pino';
import type { Env } from '../config/env.js';

export const createLogger = (level: Env['LOG_LEVEL']) => pino({ level });

export type Logger = ReturnType<typeof createLogger>;
