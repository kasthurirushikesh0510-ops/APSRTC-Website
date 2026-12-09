// Small schema validator: v.check(body, { field: rule }) -> cleaned object or HttpError(422)
import { HttpError } from './app.js';

const strip = (s) => String(s).replace(/[<>]/g, '').trim();

export const rules = {
  str: (o = {}) => ({ type: 'str', ...o }),
  num: (o = {}) => ({ type: 'num', ...o }),
  int: (o = {}) => ({ type: 'num', int: true, ...o }),
  bool: (o = {}) => ({ type: 'bool', ...o }),
  oneOf: (values, o = {}) => ({ type: 'enum', values, ...o }),
  date: (o = {}) => ({ type: 'date', ...o }),
  mobile: (o = {}) => ({ type: 'str', pattern: /^[6-9]\d{9}$/, msg: 'Enter a valid 10-digit Indian mobile number', ...o }),
  email: (o = {}) => ({ type: 'str', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, msg: 'Enter a valid email address', max: 120, ...o }),
  name: (o = {}) => ({ type: 'str', min: 2, max: 60, pattern: /^[\p{L}\p{M} .'-]+$/u, msg: 'Use letters only', ...o }),
  arr: (o = {}) => ({ type: 'arr', ...o }),
  any: (o = {}) => ({ type: 'any', ...o }),
};

export function check(input = {}, schema) {
  const out = {};
  const errors = {};
  for (const [k, r] of Object.entries(schema)) {
    let v = input[k];
    if (v === undefined || v === null || v === '') {
      if (r.required) errors[k] = r.requiredMsg || 'This field is required';
      else if (r.default !== undefined) out[k] = r.default;
      continue;
    }
    switch (r.type) {
      case 'str':
        v = strip(v);
        if (r.upper) v = v.toUpperCase();
        if (r.min && v.length < r.min) errors[k] = `Must be at least ${r.min} characters`;
        else if (r.max && v.length > r.max) errors[k] = `Must be at most ${r.max} characters`;
        else if (r.pattern && !r.pattern.test(v)) errors[k] = r.msg || 'Invalid format';
        break;
      case 'num':
        v = Number(v);
        if (!Number.isFinite(v) || (r.int && !Number.isInteger(v))) errors[k] = 'Must be a number';
        else if (r.min != null && v < r.min) errors[k] = `Must be at least ${r.min}`;
        else if (r.max != null && v > r.max) errors[k] = `Must be at most ${r.max}`;
        break;
      case 'bool': v = v === true || v === 'true'; break;
      case 'enum': if (!r.values.includes(v)) errors[k] = 'Invalid choice'; break;
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v))) errors[k] = 'Invalid date';
        break;
      case 'arr':
        if (!Array.isArray(v)) errors[k] = 'Must be a list';
        else if (r.min && v.length < r.min) errors[k] = `Select at least ${r.min}`;
        else if (r.max && v.length > r.max) errors[k] = `At most ${r.max} allowed`;
        break;
    }
    if (!errors[k]) out[k] = v;
  }
  if (Object.keys(errors).length) throw new HttpError(422, 'Please correct the highlighted fields', errors);
  return out;
}
