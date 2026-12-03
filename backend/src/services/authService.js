import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  Invitation,
  Organization,
  RefreshToken,
  Role,
  User,
} from '../models/index.js';
import { environment } from '../config/environment.js';
import {
  createAccessToken,
  createOpaqueToken,
  hashOpaqueToken,
} from '../utils/authTokens.js';
import { httpError } from '../utils/httpError.js';
import { hashPassword, comparePassword } from '../utils/passwords.js';

const accessTokenType = 'Bearer';
const dummyPasswordHash = bcrypt.hash(
  randomBytes(32).toString('hex'),
  environment.bcryptRounds,
);

function publicUser(user, organization, role) {
  const permissionKeys = (role.permissionIds ?? [])
    .map((permission) => typeof permission === 'object' ? permission.key : null)
    .filter(Boolean);
  return {
    id: user._id.toString(),
    displayName: user.displayName,
    email: user.email,
    organization: {
      id: organization._id.toString(),
      name: organization.name,
      slug: organization.slug,
    },
    role: {
      key: role.key,
      name: role.name,
      permissions: permissionKeys,
    },
  };
}

function refreshExpiry(from = new Date()) {
  return new Date(from.getTime() + environment.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}

async function createSession(user, organization, role) {
  const refreshToken = createOpaqueToken();
  const expiresAt = refreshExpiry();
  await RefreshToken.create({
    organizationId: user.organizationId,
    userId: user._id,
    tokenHash: hashOpaqueToken(refreshToken),
    expiresAt,
  });

  return {
    accessToken: createAccessToken(user),
    tokenType: accessTokenType,
    expiresIn: environment.accessTokenTtlSeconds,
    refreshToken,
    refreshTokenExpiresAt: expiresAt,
    user: publicUser(user, organization, role),
  };
}

export async function login({ organizationSlug, email, password }) {
  const organization = await Organization.findOne({
    slug: organizationSlug,
    status: 'active',
  }).select('_id name slug');

  const user = organization
    ? await User.findOne({
      organizationId: organization._id,
      email,
      status: 'active',
    }).select('+passwordHash')
    : null;

  const hashToCompare = user?.passwordHash ?? await dummyPasswordHash;
  const passwordMatches = await comparePassword(password, hashToCompare);
  if (!organization || !user || !passwordMatches) {
    throw httpError(401, 'Invalid organization, email, or password');
  }

  const role = await Role.findOne({
    _id: user.roleId,
    organizationId: organization._id,
  })
    .select('_id key name permissionIds')
    .populate('permissionIds', 'key');
  if (!role) {
    throw httpError(403, 'This account does not have a valid organization role');
  }

  user.lastLoginAt = new Date();
  await user.save();

  return createSession(user, organization, role);
}

export async function createInvitation(auth, { email, roleKey }) {
  if (roleKey === 'super-admin' || roleKey === 'organization-admin') {
    throw httpError(403, 'You cannot assign an administrator role through an invitation');
  }

  const role = await Role.findOne({
    organizationId: auth.organizationId,
    key: roleKey,
  }).select('_id key name');
  if (!role) {
    throw httpError(400, 'The requested role is not available in this organization');
  }

  const existingUser = await User.exists({
    organizationId: auth.organizationId,
    email,
  });
  if (existingUser) {
    throw httpError(409, 'An account with this email already exists in the organization');
  }

  const now = new Date();
  await Invitation.updateMany({
    organizationId: auth.organizationId,
    email,
    acceptedAt: null,
    revokedAt: null,
    expiresAt: { $lte: now },
  }, {
    $set: { revokedAt: now },
  });

  const token = createOpaqueToken();
  const expiresAt = new Date(now.getTime() + environment.invitationTtlHours * 60 * 60 * 1000);
  let invitation;
  try {
    [invitation] = await Invitation.create([{
      organizationId: auth.organizationId,
      invitedByUserId: auth.userId,
      roleId: role._id,
      email,
      tokenHash: hashOpaqueToken(token),
      expiresAt,
    }]);
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, 'A pending invitation already exists for this email');
    }
    throw error;
  }

  const inviteUrl = new URL('/accept-invitation', environment.frontendBaseUrl);
  inviteUrl.searchParams.set('token', token);

  return {
    id: invitation._id.toString(),
    email: invitation.email,
    role: { key: role.key, name: role.name },
    expiresAt: invitation.expiresAt,
    inviteUrl: inviteUrl.toString(),
  };
}

async function releaseInvitationClaim(invitationId, claimId) {
  await Invitation.updateOne({
    _id: invitationId,
    claimId,
    acceptedAt: null,
  }, {
    $set: { claimId: null, claimExpiresAt: null },
  });
}

export async function acceptInvitation({ token, displayName, password }) {
  const now = new Date();
  const tokenHash = hashOpaqueToken(token);
  const claimId = createOpaqueToken();
  const invitation = await Invitation.findOneAndUpdate({
    tokenHash,
    acceptedAt: null,
    revokedAt: null,
    expiresAt: { $gt: now },
    $or: [
      { claimExpiresAt: null },
      { claimExpiresAt: { $lte: now } },
    ],
  }, {
    $set: {
      claimId,
      claimExpiresAt: new Date(now.getTime() + 5 * 60 * 1000),
    },
  }, {
    returnDocument: 'after',
  });

  if (!invitation) {
    throw httpError(400, 'This invitation is invalid, expired, or already used');
  }

  const [organization, role] = await Promise.all([
    Organization.findOne({ _id: invitation.organizationId, status: 'active' }).select('_id name slug'),
    Role.findOne({ _id: invitation.roleId, organizationId: invitation.organizationId }).select('_id key name'),
  ]);
  if (!organization || !role) {
    await releaseInvitationClaim(invitation._id, claimId);
    throw httpError(400, 'This invitation is no longer valid');
  }

  const existingUser = await User.exists({
    organizationId: invitation.organizationId,
    email: invitation.email,
  });
  if (existingUser) {
    await releaseInvitationClaim(invitation._id, claimId);
    throw httpError(409, 'An account with this email already exists in the organization');
  }

  const passwordHash = await hashPassword(password);
  let user;
  try {
    user = await User.create({
      organizationId: invitation.organizationId,
      roleId: role._id,
      email: invitation.email,
      displayName,
      passwordHash,
      status: 'active',
    });

    const acceptedInvitation = await Invitation.findOneAndUpdate({
      _id: invitation._id,
      claimId,
      acceptedAt: null,
      revokedAt: null,
    }, {
      $set: { acceptedAt: new Date() },
      $unset: { claimId: 1, claimExpiresAt: 1 },
    }, {
      returnDocument: 'after',
    });

    if (!acceptedInvitation) {
      throw httpError(409, 'This invitation has already been accepted');
    }
  } catch (error) {
    if (user) {
      await User.deleteOne({ _id: user._id, organizationId: invitation.organizationId });
    }
    await releaseInvitationClaim(invitation._id, claimId);
    if (error.code === 11000) {
      throw httpError(409, 'An account with this email already exists in the organization');
    }
    throw error;
  }

  return createSession(user, organization, role);
}

export async function rotateRefreshToken(rawToken) {
  if (!rawToken) {
    throw httpError(401, 'Refresh token is required');
  }

  const tokenHash = hashOpaqueToken(rawToken);
  const now = new Date();
  const currentToken = await RefreshToken.findOne({ tokenHash });
  if (!currentToken || currentToken.revokedAt || currentToken.expiresAt <= now) {
    throw httpError(401, 'Refresh token is invalid or expired');
  }

  const [organization, user] = await Promise.all([
    Organization.findOne({ _id: currentToken.organizationId, status: 'active' }).select('_id name slug'),
    User.findOne({
      _id: currentToken.userId,
      organizationId: currentToken.organizationId,
      status: 'active',
    }),
  ]);

  if (!organization || !user) {
    await RefreshToken.updateOne({
      _id: currentToken._id,
      revokedAt: null,
    }, {
      $set: { revokedAt: now },
    });
    throw httpError(401, 'Refresh token is invalid or expired');
  }

  const role = await Role.findOne({
    _id: user.roleId,
    organizationId: currentToken.organizationId,
  }).select('_id key name');
  if (!role) {
    throw httpError(403, 'This account does not have a valid organization role');
  }

  const replacementToken = createOpaqueToken();
  const replacementExpiresAt = refreshExpiry(now);
  const [replacement] = await RefreshToken.create([{
    organizationId: currentToken.organizationId,
    userId: user._id,
    tokenHash: hashOpaqueToken(replacementToken),
    expiresAt: replacementExpiresAt,
  }]);

  let rotated;
  try {
    rotated = await RefreshToken.findOneAndUpdate({
      _id: currentToken._id,
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    }, {
      $set: {
        revokedAt: now,
        replacedByTokenId: replacement._id,
      },
    }, {
      returnDocument: 'after',
    });
  } catch (error) {
    await RefreshToken.deleteOne({ _id: replacement._id });
    throw error;
  }

  if (!rotated) {
    await RefreshToken.deleteOne({ _id: replacement._id });
    throw httpError(401, 'Refresh token is invalid or expired');
  }

  return {
    accessToken: createAccessToken(user),
    tokenType: accessTokenType,
    expiresIn: environment.accessTokenTtlSeconds,
    refreshToken: replacementToken,
    refreshTokenExpiresAt: replacementExpiresAt,
    user: publicUser(user, organization, role),
  };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;

  await RefreshToken.updateOne({
    tokenHash: hashOpaqueToken(rawToken),
    revokedAt: null,
  }, {
    $set: { revokedAt: new Date() },
  });
}

export async function getAuthenticatedUser(userId, organizationId) {
  const user = await User.findOne({
    _id: userId,
    organizationId,
    status: 'active',
  });
  if (!user) {
    throw httpError(401, 'Authentication is required');
  }

  const [organization, role] = await Promise.all([
    Organization.findOne({ _id: organizationId, status: 'active' }).select('_id name slug'),
    Role.findOne({ _id: user.roleId, organizationId })
      .select('_id key name permissionIds')
      .populate('permissionIds', 'key'),
  ]);

  if (!organization || !role) {
    throw httpError(403, 'This account does not have a valid organization role');
  }

  const permissions = role.permissionIds.map((permission) => permission.key);

  return {
    auth: {
      userId: user._id,
      organizationId: organization._id,
      email: user.email,
      displayName: user.displayName,
      roleKey: role.key,
      roleName: role.name,
      permissions,
    },
    user: publicUser(user, organization, role),
  };
}
