import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a user and returns response without passwordHash', async () => {
    const user = await service.create({
      name: 'Jane',
      email: 'jane@test.com',
      password: 'password123',
    });

    expect(user.id).toBeDefined();
    expect(user.email).toBe('jane@test.com');
    expect((user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('throws ConflictException when email already exists', async () => {
    await service.create({ name: 'A', email: 'dupe@test.com', password: 'password123' });
    await expect(
      service.create({ name: 'B', email: 'dupe@test.com', password: 'password123' }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException for unknown id', () => {
    expect(() => service.findOne('does-not-exist')).toThrow(NotFoundException);
  });

  it('paginates findAll correctly', async () => {
    for (let i = 0; i < 5; i++) {
      await service.create({ name: `User ${i}`, email: `user${i}@test.com`, password: 'password123' });
    }

    const page1 = service.findAll(1, 3);
    expect(page1.data).toHaveLength(3);
    expect(page1.meta.total).toBe(5);
    expect(page1.meta.totalPages).toBe(2);

    const page2 = service.findAll(2, 3);
    expect(page2.data).toHaveLength(2);
  });

  it('updates a user without touching passwordHash when password not provided', async () => {
    const created = await service.create({
      name: 'Bob',
      email: 'bob@test.com',
      password: 'password123',
    });

    const updated = await service.update(created.id, { name: 'Robert' });
    expect(updated.name).toBe('Robert');
    expect((updated as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('removes a user', async () => {
    const user = await service.create({
      name: 'Del',
      email: 'del@test.com',
      password: 'password123',
    });

    service.remove(user.id);
    expect(() => service.findOne(user.id)).toThrow(NotFoundException);
  });
});
