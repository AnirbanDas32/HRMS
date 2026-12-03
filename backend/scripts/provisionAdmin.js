import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { environment } from '../src/config/environment.js';
import { initialOrganizationRoles } from '../src/constants/roles.js';
import {
  Employee,
  Invitation,
  Organization,
  Permission,
  RefreshToken,
  Role,
  User,
} from '../src/models/index.js';
import { initialPermissions, rolePermissionKeys } from '../src/constants/permissions.js';
import { hashPassword } from '../src/utils/passwords.js';

function askLine(question) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    prompt.question(question, (answer) => {
      prompt.close();
      resolve(answer.trim());
    });
  });
}

function askSecret(question) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run this command in an interactive terminal so the password can be hidden.');
  }

  process.stdout.write(question);
  process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.resume();

  return new Promise((resolve, reject) => {
    let value = '';

    function finish(error) {
      process.stdin.removeListener('data', onData);
      process.stdin.setRawMode(false);
      process.stdout.write('\n');
      if (error) {
        reject(error);
      } else {
        resolve(value);
      }
    }

    function onData(key) {
      if (key === '\u0003') {
        finish(new Error('Provisioning cancelled.'));
        return;
      }
      if (key === '\r' || key === '\n') {
        finish();
        return;
      }
      if (key === '\u0008' || key === '\u007f') {
        value = value.slice(0, -1);
        return;
      }
      value += key;
    }

    process.stdin.on('data', onData);
  });
}

async function promptForSetup() {
  if (process.argv.includes('--demo')) {
    if (environment.nodeEnv === 'production') {
      throw new Error('Demo provisioning is disabled in production.');
    }

    return {
      organizationName: 'RMCS Demo',
      slug: 'rmcs-demo',
      displayName: 'Maya Patel',
      email: 'maya.patel@example.test',
      password: randomBytes(24).toString('base64url'),
    };
  }

  const organizationName = await askLine('Organization name: ');
  const slug = (await askLine('Organization slug (lowercase, hyphen-separated): ')).toLowerCase();
  const displayName = await askLine('Administrator full name: ');
  const email = (await askLine('Administrator email: ')).toLowerCase();
  const password = await askSecret('Administrator password (12+ characters): ');
  const confirmation = await askSecret('Confirm password: ');

  if (organizationName.length < 2 || organizationName.length > 120) {
    throw new Error('Organization name must be between 2 and 120 characters.');
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('Organization slug must contain lowercase letters, digits, and single hyphens.');
  }
  if (displayName.length < 2 || displayName.length > 160) {
    throw new Error('Administrator name must be between 2 and 160 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Enter a valid administrator email address.');
  }
  if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Password must be at least 12 characters and no more than 72 UTF-8 bytes.');
  }
  if (password !== confirmation) {
    throw new Error('Passwords do not match.');
  }

  return { organizationName, slug, displayName, email, password };
}

async function cleanupOrganization(organizationId) {
  await Promise.all([
    Employee.deleteMany({ organizationId }),
    Invitation.deleteMany({ organizationId }),
    RefreshToken.deleteMany({ organizationId }),
    User.deleteMany({ organizationId }),
    Role.deleteMany({ organizationId }),
    Organization.deleteOne({ _id: organizationId }),
  ]);
}

async function provisionAdmin() {
  const setup = await promptForSetup();
  let organization;

  try {
    await connectDatabase();
    organization = await Organization.create({
      name: setup.organizationName,
      slug: setup.slug,
      status: 'active',
    });

    const permissionDocuments = await Promise.all(initialPermissions.map((permission) =>
      Permission.findOneAndUpdate(
        { key: permission.key },
        { $set: permission },
        { upsert: true, returnDocument: 'after', runValidators: true },
      ),
    ));
    const permissionsByKey = new Map(
      permissionDocuments.map((permission) => [permission.key, permission._id]),
    );

    const roles = await Role.insertMany(initialOrganizationRoles.map((role) => ({
      ...role,
      organizationId: organization._id,
      permissionIds: (rolePermissionKeys[role.key] ?? [])
        .map((permissionKey) => permissionsByKey.get(permissionKey))
        .filter(Boolean),
    })));
    const adminRole = roles.find((role) => role.key === 'organization-admin');
    const passwordHash = await hashPassword(setup.password);

    await User.create({
      organizationId: organization._id,
      roleId: adminRole._id,
      displayName: setup.displayName,
      email: setup.email,
      passwordHash,
      status: 'active',
    });

    console.info(`Organization "${organization.name}" and administrator ${setup.email} created.`);
    console.info('No plaintext password or credential file was created.');
    if (process.argv.includes('--demo')) {
      console.info(`One-time demo password: ${setup.password}`);
      console.info('Save this password securely; it will not be displayed again.');
    }
  } catch (error) {
    if (organization) {
      await cleanupOrganization(organization._id);
    }
    throw error;
  } finally {
    await mongoose.disconnect();
  }
}

provisionAdmin().catch((error) => {
  console.error(`Administrator provisioning failed: ${error.message}`);
  process.exitCode = 1;
});
