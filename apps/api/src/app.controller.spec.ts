import { AppController } from './app.controller.js';

describe('AppController', () => {
  it('reports the service as healthy', () => {
    expect(new AppController().health()).toEqual({ status: 'ok', service: 'boutiko-api' });
  });
});
