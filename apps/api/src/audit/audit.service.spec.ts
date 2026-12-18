import { redactAuditPayload } from './audit.service';

describe('redactAuditPayload', () => {
  it('redacts sensitive keys recursively while preserving non-sensitive fields', () => {
    const input = {
      password: 'plain-password',
      newPassword: 'secret-new-password',
      accessToken: 'jwt-token',
      refresh_token: 'refresh-123',
      totpSecret: 'JBSWY3DPEHPK3PXP',
      emailOtp: '123456',
      code: '4455',
      deliveryCode: '9876',
      auth_code: '6543',
      nested: {
        token: 'inner-token',
        reasonCode: 'OUT_OF_STOCK',
        statusCode: 200,
        errorCode: 'VALIDATION_ERROR',
      },
      items: [{ otp: '1111', quantity: 2 }],
    };

    const output = redactAuditPayload(input) as Record<string, unknown>;

    expect(output['password']).toBe('[REDACTED]');
    expect(output['newPassword']).toBe('[REDACTED]');
    expect(output['accessToken']).toBe('[REDACTED]');
    expect(output['refresh_token']).toBe('[REDACTED]');
    expect(output['totpSecret']).toBe('[REDACTED]');
    expect(output['emailOtp']).toBe('[REDACTED]');
    expect(output['code']).toBe('[REDACTED]');
    expect(output['deliveryCode']).toBe('[REDACTED]');
    expect(output['auth_code']).toBe('[REDACTED]');

    expect(output['nested']).toEqual({
      token: '[REDACTED]',
      reasonCode: 'OUT_OF_STOCK',
      statusCode: 200,
      errorCode: 'VALIDATION_ERROR',
    });
    expect(output['items']).toEqual([{ otp: '[REDACTED]', quantity: 2 }]);
  });
});
