const { promoteUser } = require('../src/services/adminService');

jest.mock('../src/db');
jest.mock('../src/services/mailer');
jest.mock('../src/services/audit');
jest.mock('../src/logger', () => ({ warn: jest.fn(), error: jest.fn() }));

const db = require('../src/db');
const mailer = require('../src/services/mailer');
const audit = require('../src/services/audit');

describe('adminService.promoteUser', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('promotes existing user, creates audit and sends email', async () => {
    const fakeUser = { id: 'user-1', name: 'Alice', email: 'alice@example.com', role: 'user' };
    // Mock db(table) to return query builder object
    db.mockImplementation((table) => {
      if (table === 'users') {
        return {
          where: (cond) => {
            return {
              first: async () => {
                if (cond.id === fakeUser.id) return fakeUser;
                return null;
              },
              update: async (obj) => {
                // simulate update
                return 1;
              },
              // allow chaining for returning updated row
              returning: () => [{ ...fakeUser, role: 'admin' }]
            };
          }
        };
      }
      // default
      return {
        where: () => ({ first: async () => null })
      };
    });

    // Mock db('users').where(...).first to work for final select after update
    // Simpler: after promoteUser calls update() and then first(), our mock where().first handles both

    audit.createAudit.mockResolvedValue({ id: 'audit-1' });
    mailer.sendEmail.mockResolvedValue(true);

    const actor = { id: 'admin-1', email: 'admin@example.com' };
    const result = await promoteUser(actor, fakeUser.id);

    expect(result).toHaveProperty('id', fakeUser.id);
    expect(result).toHaveProperty('role', 'admin');
    expect(audit.createAudit).toHaveBeenCalledWith(actor.id, 'promote_user', 'user', fakeUser.id, expect.any(Object));
    expect(mailer.sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: fakeUser.email }));
  });

  it('throws if user not found', async () => {
    db.mockImplementation((table) => ({
      where: () => ({ first: async () => null })
    }));
    await expect(promoteUser({ id: 'admin'}, 'nonexistent')).rejects.toThrow('User not found');
  });
});