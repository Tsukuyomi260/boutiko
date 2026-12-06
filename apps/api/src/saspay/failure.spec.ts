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
  it('rejects garbage', () => {
    expect(toInternational('BJ', '12')).toBeNull();
  });
});
