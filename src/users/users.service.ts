import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User, UserResponse } from './entities/user.entity';

const BCRYPT_ROUNDS = 12; // OWASP recommendation; increase to 13-14 for high-value accounts

export interface PaginatedUsers {
  data: UserResponse[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/**
 * In-memory store — swap the private `store` Map for a database repository
 * (TypeORM / Prisma / Mongoose) without touching the public interface.
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly store = new Map<string, User>();

  async create(dto: CreateUserDto): Promise<UserResponse> {
    const existing = [...this.store.values()].find((u) => u.email === dto.email);
    if (existing) {
      throw new ConflictException(`Email ${dto.email} is already registered`);
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const user: User = {
      id: uuidv4(),
      name: dto.name,
      email: dto.email,
      role: dto.role,
      passwordHash,
      createdAt: new Date(),
    };

    this.store.set(user.id, user);
    // Log id only — not email or name (could be PHI-adjacent in healthcare)
    this.logger.log(`[create] user created id=${user.id}`);
    return UserResponse.from(user);
  }

  findAll(page: number, limit: number): PaginatedUsers {
    const all = [...this.store.values()];
    const total = all.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const items = all.slice(start, start + limit).map(UserResponse.from);

    return {
      data: items,
      meta: { total, page, limit, totalPages },
    };
  }

  findOne(id: string): UserResponse {
    const user = this.store.get(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return UserResponse.from(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserResponse> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundException(`User ${id} not found`);

    // Hash a new password only when one is explicitly provided
    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, BCRYPT_ROUNDS)
      : existing.passwordHash;

    const updated: User = {
      ...existing,
      name: dto.name ?? existing.name,
      email: dto.email ?? existing.email,
      role: dto.role ?? existing.role,
      passwordHash,
    };

    this.store.set(id, updated);
    this.logger.log(`[update] user updated id=${id}`);
    return UserResponse.from(updated);
  }

  remove(id: string): void {
    if (!this.store.has(id)) throw new NotFoundException(`User ${id} not found`);
    this.store.delete(id);
    this.logger.log(`[remove] user deleted id=${id}`);
  }
}
