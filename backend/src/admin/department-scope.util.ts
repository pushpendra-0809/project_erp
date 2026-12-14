import { ForbiddenException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { SessionUser } from '../common/decorators/current-user.decorator';

const DEPARTMENT_ALIASES: Record<string, string[]> = {
  CSE: ['CSE', 'COMPUTER SCIENCE', 'COMPUTER SCIENCE & ENGINEERING'],
  IT: ['IT', 'INFORMATION TECHNOLOGY'],
  ECE: ['ECE', 'ELECTRONICS', 'ELECTRONICS & COMMUNICATION ENGINEERING'],
  EEE: ['EEE', 'ELECTRICAL', 'ELECTRICAL & ELECTRONICS ENGINEERING'],
  ME: ['ME', 'MECHANICAL', 'MECHANICAL ENGINEERING'],
  CE: ['CE', 'CIVIL', 'CIVIL ENGINEERING'],
  AIML: ['AIML', 'AI & ML', 'ARTIFICIAL INTELLIGENCE'],
};

const DEPARTMENT_SCOPE_PATTERN = /^[A-Z0-9_-]{2,32}$/;

/**
 * Normalizes a department code or full name into a trimmed uppercase token.
 */
export function normalizeDepartmentToken(value?: string | null): string {
  return (value ?? '').trim().toUpperCase();
}

/**
 * Validates that a departmentScope token is well-formed (2-32 chars, A-Z/0-9/_/-).
 */
export function isValidDepartmentScope(scope?: string | null): boolean {
  const normalized = normalizeDepartmentToken(scope);
  return DEPARTMENT_SCOPE_PATTERN.test(normalized);
}

/**
 * Resolves the active department scope for a DEPARTMENT_ADMIN, failing closed
 * if the administrator does not have a valid scope configured.
 */
export function requireDepartmentScope(actor?: SessionUser): string | null {
  if (!actor || actor.role !== Role.DEPARTMENT_ADMIN) {
    return null;
  }

  const scope = normalizeDepartmentToken(actor.departmentScope);
  if (!scope || !DEPARTMENT_SCOPE_PATTERN.test(scope)) {
    throw new ForbiddenException(
      'Department scope is missing or malformed for this administrator',
    );
  }

  return scope;
}

/**
 * Checks whether a section identifier (e.g. "CSE-A") belongs to the given department scope.
 */
export function isSectionInDepartmentScope(
  section: string,
  departmentScope: string,
): boolean {
  const cleanSection = normalizeDepartmentToken(section);
  const cleanScope = normalizeDepartmentToken(departmentScope);
  if (!cleanSection || !cleanScope) {
    return false;
  }

  return (
    cleanSection === cleanScope ||
    cleanSection.startsWith(`${cleanScope}-`) ||
    cleanSection.startsWith(`${cleanScope} `)
  );
}

/**
 * Checks whether a faculty/entity department name or code matches the given department scope.
 */
export function isDepartmentInScope(
  department: string,
  departmentScope: string,
): boolean {
  const cleanDept = normalizeDepartmentToken(department);
  const cleanScope = normalizeDepartmentToken(departmentScope);
  if (!cleanDept || !cleanScope) {
    return false;
  }

  if (cleanDept === cleanScope) {
    return true;
  }

  const aliases = DEPARTMENT_ALIASES[cleanScope] ?? [cleanScope];
  return aliases.some(
    (alias) =>
      cleanDept === alias ||
      cleanDept.startsWith(`${alias} `) ||
      cleanDept.startsWith(`${alias}-`),
  );
}

/**
 * Returns Prisma StudentProfile where filter enforcing department scope via section prefix.
 */
export function buildStudentScopeWhere(
  departmentScope: string,
): Prisma.StudentProfileWhereInput {
  const scope = normalizeDepartmentToken(departmentScope);
  return {
    OR: [
      { section: { equals: scope, mode: 'insensitive' } },
      { section: { startsWith: `${scope}-`, mode: 'insensitive' } },
      { section: { startsWith: `${scope} `, mode: 'insensitive' } },
    ],
  };
}

/**
 * Returns Prisma FacultyProfile where filter enforcing department scope via aliases.
 */
export function buildFacultyScopeWhere(
  departmentScope: string,
): Prisma.FacultyProfileWhereInput {
  const scope = normalizeDepartmentToken(departmentScope);
  const aliases = DEPARTMENT_ALIASES[scope] ?? [scope];
  return {
    OR: aliases.flatMap((alias) => [
      { department: { equals: alias, mode: 'insensitive' } },
      { department: { startsWith: `${alias} `, mode: 'insensitive' } },
      { department: { startsWith: `${alias}-`, mode: 'insensitive' } },
    ]),
  };
}
