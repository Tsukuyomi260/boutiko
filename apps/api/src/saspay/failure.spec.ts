import { classifyFailure } from './failure.js';
import { toInternational } from './networks.js';

describe('classifyFailure', () => {
  it.each([
    ['Solde opérateur insuffisant côté gateway', 'insufficient_funds'],
    ["Transaction annulée par l'utilisateur", 'cancelled'],
    ['Délai de validation expiré', 'timeout'],
    ['Numéro invalide', 'invalid_number'],
    ['Plafond journalier atteint', 'limit_exceeded'],
    ['Transaction refusée', 'declined'],
    ['Gateway indisponible', 'technical'],
    [null, 'unknown'],
  ])('%s → %s', (message, expected) => {
    expect(classifyFailure(message)).toBe(expected);
  });
});

describe('toInternational', () => {
  it('adds the dialing code and keeps the local leading 0 (Bénin)', () => {
    expect(toInternational('BJ', '01 97 50 50 50')).toBe('+2290197505050');
  });
  it('keeps an international number', () => {
    expect(toInternational('BJ', '+229 01 97 50 50 50')).toBe('+2290197505050');
    expect(toInternational('CI', '002250707070707')).toBe('+2250707070707');
  });
  it('upgrades an old 8-digit Benin number to 10 digits', () => {
    expect(toInternational('BJ', '97 50 50 50')).toBe('+2290197505050');
  });
  it('drops the national leading 0 in DR Congo (9 local digits)', () => {
    expect(toInternational('CD', '0812345678')).toBe('+243812345678');
    expect(toInternational('CD', '+243 0812345678')).toBe('+243812345678');
    expect(toInternational('CD', '081 234 5678')).toBe('+243812345678');
    expect(toInternational('CD', '812345678')).toBe('+243812345678');
    expect(toInternational('CD', '+243812345678')).toBe('+243812345678');
  });
  it('keeps the leading 0 where it belongs to the number', () => {
    expect(toInternational('CI', '0707070707')).toBe('+2250707070707');
  });
  it('no longer accepts Mali (no SasPay route)', async () => {
    const { isKnownNetwork } = await import('./networks.js');
    expect(isKnownNetwork('ML', 'moov_ml')).toBe(false);
    expect(isKnownNetwork('BF', 'moov_bf')).toBe(true);
  });
  it('accepts Gabon and Congo-Brazzaville networks', async () => {
    const { isKnownNetwork } = await import('./networks.js');
    expect(isKnownNetwork('GA', 'airtel_ga')).toBe(true);
    expect(isKnownNetwork('GA', 'moov_ga')).toBe(true);
    expect(isKnownNetwork('CG', 'mtn_cg')).toBe(true);
    expect(isKnownNetwork('CG', 'airtel_cg')).toBe(true);
    expect(isKnownNetwork('CG', 'moov_ga')).toBe(false);
    expect(toInternational('CG', '06 123 4567')).toBe('+242061234567');
    expect(toInternational('GA', '+241 77 12 34 56')).toBe('+24177123456');
  });
  it('rejects garbage', () => {
    expect(toInternational('BJ', '12')).toBeNull();
  });
});
