import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';

/** Toutes les 10 min, l'API revérifie chez SasPay les paiements restés « en attente ». */
export const RECONCILE_EVERY_MS = 10 * 60_000;
/** Premier passage peu après le démarrage (un redéploiement ne fait pas attendre 10 min). */
const FIRST_RUN_MS = 60_000;

@Injectable()
export class PaymentReconciler implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger('Rattrapage');
  private timers: NodeJS.Timeout[] = [];
  private running = false;

  constructor(private readonly payments: PaymentsService) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    this.timers.push(setTimeout(() => void this.run(), FIRST_RUN_MS).unref());
    this.timers.push(setInterval(() => void this.run(), RECONCILE_EVERY_MS).unref());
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
      const { checked, settled } = await this.payments.reconcilePending();
      if (checked) this.log.log(`${checked} paiement(s) en attente revérifié(s), ${settled} réglé(s).`);
    } catch (e) {
      this.log.error(`Rattrapage en échec : ${(e as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
