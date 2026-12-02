import Joi from 'joi';

// Validates general application metadata and runtime settings.
const createAppEnvValidation = () =>
  Joi.object({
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
    SWAGGER_ENABLED: Joi.boolean().default(false),
  });

// Validates authentication, password reset, and JWT configuration.
const createAuthEnvValidation = () =>
  Joi.object({
    BCRYPT_SALT_ROUNDS: Joi.number().default(10),
    JWT_USER_PASSWORD_RESET_EXPIRES_IN: Joi.string()
      .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
      .required(),
    JWT_CUSTOMER_PASSWORD_RESET_EXPIRES_IN: Joi.string()
      .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
      .required(),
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
    JWT_CUSTOMER_ACCESS_SECRET: Joi.string().required(),
    JWT_CUSTOMER_ACCESS_EXPIRES_IN: Joi.string()
      .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
      .required(),
    JWT_CUSTOMER_REFRESH_SECRET: Joi.string().required(),
    JWT_CUSTOMER_REFRESH_EXPIRES_IN: Joi.string()
      .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
      .required(),
    JWT_USER_EMAIL_VERIFICATION_EXPIRES_IN: Joi.string()
      .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
      .required(),
    JWT_CUSTOMER_EMAIL_VERIFICATION_EXPIRES_IN: Joi.string()
      .pattern(/^\d+(ms|s|m|h|d|w|y)$/)
      .required(),
  });

// Validates the primary database connection configuration.
const createDatabaseEnvValidation = () =>
  Joi.object({
    DATABASE_URL: Joi.string().required(),
  });

// Validates cross-origin request settings.
const createCorsEnvValidation = () =>
  Joi.object({
    CORS_ORIGIN: Joi.string().required(),
    CORS_METHODS: Joi.string().default('GET,POST,PUT,DELETE,PATCH'),
    CORS_CREDENTIALS: Joi.boolean().default(true),
    CORS_ALLOWED_HEADERS: Joi.string().default('Content-Type,Authorization'),
  });

// Validates Cloudinary credentials and storage configuration.
const createCloudinaryEnvValidation = () =>
  Joi.object({
    CLOUDINARY_CLOUD_NAME: Joi.string().required(),
    CLOUDINARY_API_KEY: Joi.string().required(),
    CLOUDINARY_API_SECRET: Joi.string().required(),
    CLOUDINARY_ROOT_FOLDER: Joi.string().required(),
  });

// Validates application logging configuration.
const createLoggingEnvValidation = () =>
  Joi.object({
    LOG_LEVEL: Joi.string()
      .valid('error', 'warn', 'info', 'debug', 'verbose')
      .default('info'),
  });

// Validates SMTP and Resend email delivery configuration.
const createEmailEnvValidation = () =>
  Joi.object({
    SMTP_HOST: Joi.string().required(),
    SMTP_PORT: Joi.number().required(),
    SMTP_SECURE: Joi.boolean().default(false),
    SMTP_USER: Joi.string().required(),
    SMTP_PASS: Joi.string().required(),
    SMTP_FROM: Joi.string().required(),
    RESEND_API_KEY: Joi.string().allow('').optional(),
    RESEND_FROM: Joi.string().allow('').optional(),
  });

// Validates Meta WhatsApp Cloud API integration settings.
const createWhatsAppEnvValidation = () =>
  Joi.object({
    META_WHATSAPP_ACCESS_TOKEN: Joi.string().allow('').optional(),
    META_WHATSAPP_PHONE_NUMBER_ID: Joi.string().allow('').optional(),
    META_WHATSAPP_BUSINESS_ACCOUNT_ID: Joi.string().allow('').optional(),
    META_WHATSAPP_GRAPH_API_VERSION: Joi.string().allow('').optional(),
    META_WHATSAPP_APP_SECRET: Joi.string().allow('').optional(),
    META_WHATSAPP_VERIFY_TOKEN: Joi.string().allow('').optional(),
    META_WHATSAPP_TEMPLATE_MAP: Joi.string().allow('').optional(),
  });

// Validates the active AI provider and credentials/model settings for all supported providers.
const createAIEnvValidation = () =>
  Joi.object({
    AI_DEFAULT_PROVIDER: Joi.string()
      .valid('openai', 'google', 'anthropic', 'meta')
      .default('openai'),

    // OpenAI
    OPENAI_API_KEY: Joi.string().allow('').optional(),
    AI_OPENAI_MODEL: Joi.string().allow('').optional(),

    // Google
    GOOGLE_GENERATIVE_AI_API_KEY: Joi.string().allow('').optional(),
    AI_GOOGLE_MODEL: Joi.string().allow('').optional(),

    // Anthropic
    ANTHROPIC_API_KEY: Joi.string().allow('').optional(),
    AI_ANTHROPIC_MODEL: Joi.string().allow('').optional(),

    // Meta
    MODEL_API_KEY: Joi.string().allow('').optional(),
    AI_META_MODEL: Joi.string().allow('').optional(),
  });

// Validates Redis connection and database settings.
const createRedisEnvValidation = () =>
  Joi.object({
    REDIS_HOST: Joi.string().default('127.0.0.1'),
    REDIS_PORT: Joi.number().port().default(6379),
    REDIS_USERNAME: Joi.string().allow('').optional(),
    REDIS_PASSWORD: Joi.string().allow('').optional(),
    REDIS_DB: Joi.number().integer().min(0).default(0),
    REDIS_TLS: Joi.boolean().default(false),
  });

// Validates Stripe API and webhook credentials.
const createStripeEnvValidation = () =>
  Joi.object({
    STRIPE_PUBLISHABLE_KEY: Joi.string().allow('').default(''),
    STRIPE_SECRET_KEY: Joi.string().allow('').default(''),
    STRIPE_WEBHOOK_SECRET: Joi.string().allow('').default(''),
  });

const envValidationSchema = Joi.object({})
  .concat(createAppEnvValidation())
  .concat(createAuthEnvValidation())
  .concat(createDatabaseEnvValidation())
  .concat(createCorsEnvValidation())
  .concat(createCloudinaryEnvValidation())
  .concat(createLoggingEnvValidation())
  .concat(createEmailEnvValidation())
  .concat(createWhatsAppEnvValidation())
  .concat(createAIEnvValidation())
  .concat(createRedisEnvValidation())
  .concat(createStripeEnvValidation());

export default envValidationSchema;
