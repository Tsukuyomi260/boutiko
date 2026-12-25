import { classifyFailure, failureFor, refusalReason } from './failure.js';
import { toInternational } from './networks.js';

describe('classifyFailure', () => {
  it.each([
    ['Solde opérateur insuffisant côté gateway', 'insufficient_funds'],
    ["Transaction annulée par l'utilisateur", 'cancelled'],
    ['Délai de validation expiré', 'timeout'],
    ['Transaction non confirmée par le client.', 'timeout'],
    ['Numéro invalide', 'invalid_number'],
    ['Plafond journalier atteint', 'limit_exceeded'],
    ['Transaction refusée', 'declined'],
    ['Gateway indisponible', 'technical'],
    [null, 'unknown'],
  ])('%s → %s', (message, expected) => {
    expect(classifyFailure(message)).toBe(expected);
  });
});

describe('failureFor', () => {
  const notConfirmed = 'Transaction non confirmée par le client.';
  it.each([
    ['orange_ci', notConfirmed, 'otp_invalid'],
    ['orange_bf', notConfirmed, 'otp_invalid'],
    ['orange_ci', 'Solde insuffisant', 'insufficient_funds'],
    ['mtn_bj', notConfirmed, 'timeout'],
    [null, notConfirmed, 'timeout'],
  ])('%s « %s » → %s', (network, message, expected) => {
    expect(failureFor(network, message)).toBe(expected);
  });
});

describe('refusalReason', () => {
  it.each([
    ['no_route_available', 'Réseau non routé.', 'unavailable'],
    ['invalid_method', 'Méthode inconnue', 'unavailable'],
    ['unreachable', 'fetch failed', 'technical'],
    ['invalid_customer', 'Client invalide', 'invalid_number'],
    ['autre_code', 'Solde insuffisant', 'insufficient_funds'],
    [null, 'Gateway indisponible', 'technical'],
  ])('%s « %s » → %s', (code, message, expected) => {
    expect(refusalReason(code, message)).toBe(expected);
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
  it.each(['077 12 34 56', '77 12 34 56', '+241 077 12 34 56', '00241 77 12 34 56', '07 12 34 56'])('writes a Gabon number without its national 0: %s', (typed) => {
    expect(toInternational('GA', typed)).toBe('+24177123456');
  });
  it('upgrades the other old Gabon prefixes (2019)', () => {
    expect(toInternational('GA', '05 12 34 56')).toBe('+24165123456');
    expect(toInternational('GA', '062 12 34 56')).toBe('+24162123456');
  });
  it('keeps the leading 0 where it belongs to the number', () => {
    expect(toInternational('CI', '0707070707')).toBe('+2250707070707');
  });
  it('accepts Orange Mali and both Guinea networks (via Money Fusion), not Moov Mali', async () => {
    const { isKnownNetwork } = await import('./networks.js');
    expect(isKnownNetwork('ML', 'orange_ml')).toBe(true);
    expect(isKnownNetwork('ML', 'moov_ml')).toBe(false);
    expect(isKnownNetwork('GN', 'mtn_gn')).toBe(true);
    expect(isKnownNetwork('GN', 'orange_gn')).toBe(true);
    expect(isKnownNetwork('BF', 'moov_bf')).toBe(true);
  });
  it('gives back the local number for Money Fusion', async () => {
    const { toLocal } = await import('./networks.js');
    expect(toLocal('GN', '+224620000000')).toBe('620000000');
    expect(toLocal('ML', '+22376123456')).toBe('76123456');
    expect(toLocal('GN', '620000000')).toBe('620000000');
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
