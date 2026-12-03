import { FormControl } from '@angular/forms';
import { normalizePhone, phoneValidator } from './phone';

describe('phone utils', () => {
  it('drops spaces', () => {
    expect(normalizePhone(' +420 777 123 456 ')).toBe('+420777123456');
  });

  it('accepts a number typed with spaces', () => {
    expect(phoneValidator(new FormControl('+420 777 123 456'))).toBeNull();
  });

  it('rejects a number without + or too short', () => {
    expect(phoneValidator(new FormControl('777123456'))).toEqual({ pattern: true });
    expect(phoneValidator(new FormControl('+420'))).toEqual({ pattern: true });
  });
});
