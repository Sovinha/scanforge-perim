/**
 * Tiny, dependency-free JSON Schema subset validator used in CI to validate
 * Camada 1 fixtures against scripts/ai/fixture.schema.json before instantiating
 * a duel (catches typos in `op`/`path`/enum fields early).
 *
 * Supports the keywords used by that schema: $ref (local #/$defs/...), type,
 * enum, const, required, properties, additionalProperties (boolean|schema),
 * items, minItems, maxItems, minLength, pattern, minimum, maximum.
 */

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function typeMatches(value: unknown, type: string): boolean {
  switch (type) {
    case 'null':
      return value === null;
    case 'boolean':
      return typeof value === 'boolean';
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'array':
      return Array.isArray(value);
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    default:
      return true;
  }
}

function resolveRef(root: Json, ref: string): Json | undefined {
  if (!ref.startsWith('#')) return undefined;
  const parts = ref
    .slice(1)
    .split('/')
    .filter(Boolean)
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur: Json | undefined = root;
  for (const p of parts) {
    if (cur === null || typeof cur !== 'object' || Array.isArray(cur)) return undefined;
    cur = (cur as { [k: string]: Json })[p];
  }
  return cur;
}

export function validateAgainstSchema(
  schema: Json,
  value: unknown
): string[] {
  const errors: string[] = [];

  const visit = (node: Json, v: unknown, path: string): void => {
    if (node === true || node === undefined) return;
    if (node === false) {
      errors.push(`${path || '$'}: valor não permitido`);
      return;
    }
    if (node === null || typeof node !== 'object' || Array.isArray(node)) return;

    const s = node as { [k: string]: Json };

    if (typeof s.$ref === 'string') {
      const target = resolveRef(schema, s.$ref);
      if (target === undefined) {
        errors.push(`${path || '$'}: $ref não resolvido (${s.$ref})`);
        return;
      }
      visit(target, v, path);
      return;
    }

    if (s.type !== undefined) {
      const allowed = Array.isArray(s.type) ? (s.type as string[]) : [s.type as string];
      if (!allowed.some((t) => typeMatches(v, t))) {
        errors.push(`${path || '$'}: tipo esperado ${allowed.join('|')}, recebido ${JSON.stringify(v)}`);
        return;
      }
    }

    if (Array.isArray(s.enum) && !s.enum.some((e) => deepEqual(e, v))) {
      errors.push(
        `${path || '$'}: valor ${JSON.stringify(v)} fora do enum [${s.enum
          .map((e) => JSON.stringify(e))
          .join(', ')}]`
      );
    }

    if (s.const !== undefined && !deepEqual(v, s.const)) {
      errors.push(`${path || '$'}: deve ser ${JSON.stringify(s.const)}`);
    }

    if (typeof v === 'string') {
      if (typeof s.minLength === 'number' && v.length < s.minLength) {
        errors.push(`${path || '$'}: string menor que minLength ${s.minLength}`);
      }
      if (typeof s.pattern === 'string') {
        try {
          if (!new RegExp(s.pattern).test(v)) {
            errors.push(`${path || '$'}: string não casa com pattern ${s.pattern}`);
          }
        } catch {
          // ignore invalid pattern in schema
        }
      }
    }

    if (typeof v === 'number') {
      if (typeof s.minimum === 'number' && v < s.minimum) {
        errors.push(`${path || '$'}: valor ${v} < minimum ${s.minimum}`);
      }
      if (typeof s.maximum === 'number' && v > s.maximum) {
        errors.push(`${path || '$'}: valor ${v} > maximum ${s.maximum}`);
      }
    }

    if (Array.isArray(v)) {
      if (typeof s.minItems === 'number' && v.length < s.minItems) {
        errors.push(`${path || '$'}: array com menos de minItems ${s.minItems}`);
      }
      if (typeof s.maxItems === 'number' && v.length > s.maxItems) {
        errors.push(`${path || '$'}: array com mais de maxItems ${s.maxItems}`);
      }
      if (s.items !== undefined) {
        v.forEach((item, i) => visit(s.items as Json, item, `${path}[${i}]`));
      }
    }

    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const obj = v as { [k: string]: unknown };
      const props = (s.properties ?? {}) as { [k: string]: Json };

      if (Array.isArray(s.required)) {
        for (const key of s.required as string[]) {
          if (!Object.prototype.hasOwnProperty.call(obj, key)) {
            errors.push(`${path || '$'}: campo obrigatório ausente '${key}'`);
          }
        }
      }

      for (const [key, val] of Object.entries(obj)) {
        if (Object.prototype.hasOwnProperty.call(props, key)) {
          visit(props[key], val, `${path ? path + '.' : ''}${key}`);
        } else if (s.additionalProperties === false) {
          errors.push(`${path || '$'}: campo desconhecido '${key}'`);
        } else if (
          s.additionalProperties !== undefined &&
          s.additionalProperties !== true
        ) {
          visit(s.additionalProperties as Json, val, `${path ? path + '.' : ''}${key}`);
        }
      }
    }
  };

  visit(schema, value, '$');
  return errors;
}
