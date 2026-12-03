export const initialOrganizationRoles = [
  {
    key: 'super-admin',
    name: 'Super Admin',
    description: 'Full administrative access within the organization.',
    isSystem: true,
  },
  {
    key: 'organization-admin',
    name: 'Organization Admin',
    description: 'Manages organization settings, people, and access.',
    isSystem: true,
  },
  {
    key: 'hr-admin',
    name: 'HR Admin',
    description: 'Manages HR operations and employee records.',
    isSystem: true,
  },
  {
    key: 'hr-manager',
    name: 'HR Manager',
    description: 'Coordinates HR workflows and employee support.',
    isSystem: true,
  },
  {
    key: 'department-manager',
    name: 'Department Manager',
    description: 'Manages people and approvals within a department.',
    isSystem: true,
  },
  {
    key: 'employee',
    name: 'Employee',
    description: 'Standard employee access.',
    isSystem: true,
  },
];
