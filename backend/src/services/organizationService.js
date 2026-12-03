import { Organization } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

export async function getOrganization(organizationId) {
  const organization = await Organization.findById(organizationId)
    .select('name legalName slug contactEmail status')
    .lean();
  if (!organization) throw httpError(404, 'Organization not found');
  return organization;
}

export async function updateOrganization(organizationId, updates) {
  const organization = await Organization.findOneAndUpdate(
    { _id: organizationId },
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  ).select('name legalName slug contactEmail status');
  if (!organization) throw httpError(404, 'Organization not found');
  return organization;
}
