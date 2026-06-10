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

    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'sessionToken',
        },
      },
    },
  },
  // Files to scan for @openapi comment blocks.
  apis: ['./src/routes/*.js'],
};

export const swaggerSpec = swaggerJSDoc(options);
