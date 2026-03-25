import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'newton-error.log', level: 'error' }),
    new winston.transports.File({ filename: 'newton-combined.log' }),
  ],
});

export default logger;
