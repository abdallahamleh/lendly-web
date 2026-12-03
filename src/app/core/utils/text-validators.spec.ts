import { FormControl } from '@angular/forms';
import { notBlankValidator, passwordsMatchValidator } from './text-validators';

describe('notBlankValidator', () => {
  it('passes a non-blank value', () => {
    expect(notBlankValidator(new FormControl(' Anna '))).toBeNull();
  });

  it('fails a whitespace-only value', () => {
    expect(notBlankValidator(new FormControl('   '))).toEqual({ blank: true });
  });

  it('passes an empty value (leaves emptiness to Validators.required)', () => {
    expect(notBlankValidator(new FormControl(null))).toBeNull();
    expect(notBlankValidator(new FormControl(''))).toBeNull();
  });
});

describe('passwordsMatchValidator', () => {
  it('passes matching passwords and fails different ones', () => {
    expect(
      passwordsMatchValidator({ value: { newPassword: 'a', confirmPassword: 'a' } }),
    ).toBeNull();
    expect(passwordsMatchValidator({ value: { newPassword: 'a', confirmPassword: 'b' } })).toEqual({
      mismatch: true,
    });
  });
});
