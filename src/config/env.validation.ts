import Joi from 'joi';

const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test', 'provision')
    .default('development'),
  PORT: Joi.number().default(5000),
  REQUEST_TIMEOUT_MS: Joi.number().integer().positive().default(120_000),
  DOCUMENT_STORAGE_PATH: Joi.string().optional(),
  API_PREFIX: Joi.string().required(),
  API_VERSION: Joi.number().required(),
  APP_VERSION: Joi.string().required(),
  APP_NAME: Joi.string().required(),
  ADMIN_URL: Joi.string().uri().required(),
  STOREFRONT_URL: Joi.string().uri().required(),
  // Bcrypt salt rounds for hashing passwords
  BCRYPT_SALT_ROUNDS: Joi.number().default(10),
  // ============================
  // PASSWORD RESET CONFIGURATION
  // ============================
  JWT_USER_PASSWORD_RESET_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  JWT_CUSTOMER_PASSWORD_RESET_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  // ============================
  // USER JWT CONFIGURATION
  // ============================
  JWT_USER_ACCESS_SECRET: Joi.string().required(),
  JWT_USER_ACCESS_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  JWT_USER_REFRESH_SECRET: Joi.string().required(),
  JWT_USER_REFRESH_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  JWT_USER_REMEMBER_REFRESH_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  // ============================
  // CUSTOMER JWT CONFIGURATION
  // ============================
  JWT_CUSTOMER_ACCESS_SECRET: Joi.string().required(),
  JWT_CUSTOMER_ACCESS_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  JWT_CUSTOMER_REFRESH_SECRET: Joi.string().required(),
  JWT_CUSTOMER_REFRESH_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  // ============================
  // EMAIL VERIFICATION CONFIGURATION
  // ============================
  JWT_USER_EMAIL_VERIFICATION_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),
  JWT_CUSTOMER_EMAIL_VERIFICATION_EXPIRES_IN: Joi.string()
    .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
    .required(),

  // Cloudinary configuration for image uploads
  // Database URL for connecting to the database
  DATABASE_URL: Joi.string().required(),
  // Frontend URL for CORS configuration
  CORS_ORIGIN: Joi.string().required(),
  CORS_METHODS: Joi.string().default('GET,POST,PUT,DELETE,PATCH'),
  CORS_CREDENTIALS: Joi.boolean().default(true),
  CORS_ALLOWED_HEADERS: Joi.string().default('Content-Type,Authorization'),
  // Cloudinary configuration for image uploads
  CLOUDINARY_CLOUD_NAME: Joi.string().required(),
  CLOUDINARY_API_KEY: Joi.string().required(),
  CLOUDINARY_API_SECRET: Joi.string().required(),
  CLOUDINARY_ROOT_FOLDER: Joi.string().required(),
  // Swagger configuration for API documentation
  SWAGGER_ENABLED: Joi.boolean().default(false),
  // Log level for controlling the verbosity of logs
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug', 'verbose')
    .default('info'),
  // SMTP configuration for sending emails
  SMTP_HOST: Joi.string().required(),
  SMTP_PORT: Joi.number().required(),
  SMTP_SECURE: Joi.boolean().default(false),
  SMTP_USER: Joi.string().required(),
  SMTP_PASS: Joi.string().required(),
  SMTP_FROM: Joi.string().required(),

  // Stripe credentials are optional until the Stripe gateway is enabled.
  STRIPE_PUBLISHABLE_KEY: Joi.string().allow('').default(''),
  STRIPE_SECRET_KEY: Joi.string().allow('').default(''),
  STRIPE_WEBHOOK_SECRET: Joi.string().allow('').default(''),
});

export default envValidationSchema;
