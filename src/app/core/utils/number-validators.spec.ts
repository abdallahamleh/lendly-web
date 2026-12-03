import { FormControl } from '@angular/forms';
import { integerValidator } from './number-validators';

describe('integerValidator', () => {
  it('passes a whole number', () => {
    expect(integerValidator(new FormControl(100))).toBeNull();
  });

  it('fails a decimal number', () => {
    expect(integerValidator(new FormControl(12.5))).toEqual({ notInteger: true });
  });

  it('passes an empty value (leaves emptiness to Validators.required)', () => {
    expect(integerValidator(new FormControl(null))).toBeNull();
    expect(integerValidator(new FormControl(''))).toBeNull();
  });

  it('fails a negative decimal', () => {
    expect(integerValidator(new FormControl(-5.5))).toEqual({ notInteger: true });
  });

  it('passes a negative whole number', () => {
    expect(integerValidator(new FormControl(-5))).toBeNull();
  });
});
