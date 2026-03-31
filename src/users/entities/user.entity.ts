import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Internal representation — includes passwordHash which must NEVER be sent
 * to clients. Use UserResponse for anything that leaves the service layer.
 */
export class User {
  id: string;
  name: string;
  email: string;
  role?: string;
  passwordHash: string; // bcrypt hash — never expose
  createdAt: Date;
}

/**
 * What clients actually receive. Constructed explicitly so adding a field to
 * User doesn't accidentally expose it over the API.
 */
export class UserResponse {
  @ApiProperty({ example: 'abc-123' })
  id: string;

  @ApiProperty({ example: 'Jane Doe' })
  name: string;

  @ApiProperty({ example: 'jane@example.com' })
  email: string;

  @ApiPropertyOptional({ example: 'admin' })
  role?: string;

  @ApiProperty()
  createdAt: Date;

  static from(user: User): UserResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
