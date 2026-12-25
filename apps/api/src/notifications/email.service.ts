import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/** E-mails transactionnels via l'API Resend. Sans clé : rien n'est envoyé (journalisé). */
@Injectable()
export class EmailService {
  private readonly log = new Logger('Email');
  private readonly key: string;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    this.key = config.get('RESEND_API_KEY', { infer: true });
    this.from = config.get('EMAIL_FROM', { infer: true });
  }

  async send(input: { to: string; subject: string; html: string; replyTo?: string | null; fromName?: string }): Promise<boolean> {
    if (!this.key) {
      this.log.warn(`RESEND_API_KEY absente : e-mail « ${input.subject} » non envoyé.`);
      return false;
    }
    // « Studio Awa via Boutiko <commandes@boutiko.site> »
    const address = this.from.match(/<([^>]+)>/)?.[1] ?? this.from;
    const from = input.fromName ? `${input.fromName.replace(/[<>"]/g, '')} via Boutiko <${address}>` : this.from;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          from,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          reply_to: input.replyTo || undefined,
        }),
      });
      if (!res.ok) {
        this.log.warn(`Resend a refusé l'e-mail (${res.status}) : ${await res.text().catch(() => '')}`);
        return false;
      }
      return true;
    } catch (e) {
      this.log.warn(`E-mail non envoyé : ${(e as Error).message}`);
      return false;
    }
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type Cta = { label: string; url: string; color?: string };

/** Gabarit simple, lisible sur tous les téléphones (tableaux + styles en ligne). */
export function emailLayout(o: { preheader: string; title: string; intro: string; rows?: [string, string][]; cta?: Cta | Cta[]; footer: string }): string {
  const rows = (o.rows ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 0;color:#6b7280;font-size:14px">${esc(k)}</td><td style="padding:8px 0;font-size:14px;font-weight:600;text-align:right">${esc(v)}</td></tr>`,
    )
    .join('');
  const ctas = [o.cta ?? []].flat();
  const cta = ctas
    .map(
      (c, i) =>
        `<tr><td style="padding:8px 0 ${i === ctas.length - 1 ? 24 : 4}px"><a href="${esc(c.url)}" style="display:block;background:${c.color ?? '#0D6A6A'};color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;text-align:center;padding:15px 20px;border-radius:12px">${esc(c.label)}</a></td></tr>`,
    )
    .join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f6f6f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#171717">
<span style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e2e2e4;border-radius:16px;padding:28px 24px">
<tr><td style="font-size:22px;font-weight:700;letter-spacing:-0.02em;padding-bottom:8px">${esc(o.title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;color:#4b5563;padding-bottom:16px">${esc(o.intro)}</td></tr>
${rows ? `<tr><td style="border-top:1px solid #eeeeef;border-bottom:1px solid #eeeeef;padding:8px 0;margin-bottom:20px"><table role="presentation" width="100%">${rows}</table></td></tr><tr><td style="height:20px"></td></tr>` : ''}
${cta}
<tr><td style="font-size:12px;line-height:1.6;color:#6b7280">${esc(o.footer)}</td></tr>
</table>
<p style="font-size:12px;color:#9ca3af;margin:16px 0 0">Propulsé par Boutiko · boutiko.site</p>
</td></tr></table></body></html>`;
}
