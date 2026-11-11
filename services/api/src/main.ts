import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_PREFIX, API_VERSION, APP_NAME } from '@makhzan/shared';
import { AppModule } from './app.module.js';
import { AppConfigService } from './config/app-config.service.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(AppConfigService);

  app.setGlobalPrefix(`${API_PREFIX}/${API_VERSION}`);
  app.enableShutdownHooks();
  app.enableCors({ origin: config.get('CORS_ORIGINS') });

  if (config.get('NODE_ENV') !== 'production') {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle(`${APP_NAME} API`)
        .setDescription('REST API for the Makhzan agricultural export trading platform')
        .setVersion(API_VERSION)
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
