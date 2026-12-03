import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_PREFIX, API_VERSION, APP_NAME } from '@makhzan/shared';
import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(AppConfigService);

  app.disable('x-powered-by');
  // Behind a reverse proxy/load balancer set TRUST_PROXY so req.ip (rate limits, audit) is the client.
  app.set('trust proxy', config.get('TRUST_PROXY'));
  app.setGlobalPrefix(`${API_PREFIX}/${API_VERSION}`);
  app.enableShutdownHooks();
  // Bearer tokens travel in headers, not cookies, so credentialed CORS is not needed.
  app.enableCors({
    origin: config.get('CORS_ORIGINS'),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
    maxAge: 600,
  });

  if (config.get('NODE_ENV') !== 'production') {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle(`${APP_NAME} API`)
        .setDescription('REST API for the Makhzan agricultural export trading platform')
        .setVersion(API_VERSION)
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
        .build(),
    );
    SwaggerModule.setup('docs', app, document);
  }

  const port = config.get('API_PORT');
  await app.listen(port);
  new Logger('Bootstrap').log(
    `API listening on http://localhost:${port}/${API_PREFIX}/${API_VERSION}`,
  );
}

void bootstrap();
