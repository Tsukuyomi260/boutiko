import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/auth.guard.js';

@Controller()
export class AppController {
  /** Santé de l'API (utilisé par Render pour vérifier que le service tourne). */
  @Public()
  @Get()
  health() {
    return { status: 'ok', service: 'boutiko-api' };
  }
}
