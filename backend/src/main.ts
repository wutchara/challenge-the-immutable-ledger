import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('The Immutable Ledger')
    .setDescription('Optimistic Concurrency Control Demonstration API')
    .setVersion('1.0')
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/swagger-ui', app, documentFactory);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`\n🚀 Application is running on: http://localhost:${port}`);
  console.log(`📄 Swagger UI is available at: http://localhost:${port}/api/swagger-ui`);
  console.log(`⏱️  Artificial Delay configured to: ${process.env.ARTIFICIAL_DELAY_MS || 0} ms\n`);
}
bootstrap();
