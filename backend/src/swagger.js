import swaggerJSDoc from 'swagger-jsdoc';

// Swagger reads the @openapi JSDoc comments in the route files and builds an
// OpenAPI spec from them. swaggerSpec is then served as the /api-docs page.
const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Roundmates API',
      version: '1.0.0',
    },
    // Declare a reusable "bearer token" auth scheme. Endpoints that set
    // `security: - bearerAuth: []` will show a lock + an "Authorize" button
    // in Swagger UI where you paste the sessionToken from /login or /register.
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  // Files to scan for @openapi comment blocks.
  apis: ['./src/routes/*.js'],
};

export const swaggerSpec = swaggerJSDoc(options);
