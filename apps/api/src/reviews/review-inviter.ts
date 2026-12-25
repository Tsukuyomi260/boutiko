import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { ReviewsService } from './reviews.service.js';

/** Toutes les 30 min, l'API invite à donner son avis ceux qui ont acheté il y a plus de 24 h. */
export const INVITE_EVERY_MS = 30 * 60_000;
const FIRST_RUN_MS = 2 * 60_000;

@Injectable()
export class ReviewInviter implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Avis');
  private timers: NodeJS.Timeout[] = [];
  private running = false;

  constructor(private readonly reviews: ReviewsService) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    this.timers.push(setTimeout(() => void this.run(), FIRST_RUN_MS).unref());
    this.timers.push(setInterval(() => void this.run(), INVITE_EVERY_MS).unref());
  }

  onApplicationShutdown() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }

  /** Un seul passage à la fois ; une erreur n'arrête jamais le minuteur. */
  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const { sent, failed } = await this.reviews.inviteRecent();
      if (sent || failed) this.log.log(`${sent} demande(s) d'avis envoyée(s), ${failed} en échec.`);
    } catch (e) {
      this.log.error(`Demandes d'avis en échec : ${(e as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
