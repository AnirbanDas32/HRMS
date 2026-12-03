import { getOrganization, updateOrganization } from '../services/organizationService.js';

export async function getOrganizationController(request, response) {
  const organization = await getOrganization(request.auth.organizationId);
  response.status(200).json({ success: true, data: { organization } });
}

export async function updateOrganizationController(request, response) {
  const organization = await updateOrganization(request.auth.organizationId, request.validatedBody);
  response.status(200).json({ success: true, data: { organization } });
}
