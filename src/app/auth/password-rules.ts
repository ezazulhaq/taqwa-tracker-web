import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export interface PasswordRuleStatus {
  id: 'length' | 'uppercase' | 'lowercase' | 'digit' | 'special';
  label: string;
  met: boolean;
}

export type PasswordStrengthLabel = 'Empty' | 'Weak' | 'Fair' | 'Good' | 'Strong';

export interface PasswordEvaluation {
  score: 0 | 1 | 2 | 3 | 4;
  metCount: number;
  label: PasswordStrengthLabel;
  isValid: boolean;
  rules: PasswordRuleStatus[];
}

const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>]/;

export function evaluatePassword(password: string): PasswordEvaluation {
  const value = password ?? '';

  const rules: PasswordRuleStatus[] = [
    { id: 'length', label: '8+ characters', met: value.length >= 8 && value.length <= 128 },
    { id: 'uppercase', label: 'Uppercase (A-Z)', met: /[A-Z]/.test(value) },
    { id: 'lowercase', label: 'Lowercase (a-z)', met: /[a-z]/.test(value) },
    { id: 'digit', label: 'Number (0-9)', met: /\d/.test(value) },
    { id: 'special', label: 'Special (!@#$...)', met: SPECIAL_CHAR_REGEX.test(value) }
  ];

  const metCount = rules.filter(rule => rule.met).length;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  let label: PasswordStrengthLabel = 'Empty';

  if (value.length > 0) {
    if (metCount <= 2) {
      score = 1;
      label = 'Weak';
    } else if (metCount === 3) {
      score = 2;
      label = 'Fair';
    } else if (metCount === 4) {
      score = 3;
      label = 'Good';
    } else {
      score = 4;
      label = 'Strong';
    }
  }

  return {
    score,
    metCount,
    label,
    isValid: metCount === rules.length,
    rules
  };
}

export function strongPasswordValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '');
    if (!value) {
      return null;
    }
    if (value.length > 128) {
      return { maxLength128: true };
    }
    const evaluation = evaluatePassword(value);
    return evaluation.isValid ? null : { passwordStrength: true };
  };
}

export function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value ?? '';
  const confirmPassword = group.get('confirmPassword')?.value ?? '';

  if (!confirmPassword || password === confirmPassword) {
    return null;
  }

  return { passwordMismatch: true };
}
