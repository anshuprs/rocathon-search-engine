import winston from "winston";

const isProduction = process.env.NODE_ENV === "production";

const logFormat = winston.format.printf(({ timestamp, level, message, stack }) =>
  stack
    ? `${timestamp} [${level}]: ${message}\n${stack}`
    : `${timestamp} [${level}]: ${message}`
);

const logger = winston.createLogger({
  level: isProduction ? "info" : "debug",
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    logFormat
  ),
  transports: isProduction
    ? [new winston.transports.File({ filename: "logs/app.log" })]
    : [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.timestamp({ format: "HH:mm:ss" }),
            logFormat
          ),
        }),
      ],
});

export default logger;
