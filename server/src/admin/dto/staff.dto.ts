import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { STAFF_ROLES, type StaffRole } from '../../auth/staff.js';

const ROLE_MESSAGE = 'Можно пригласить только сборщика или курьера';

// Приглашение сотрудника: почта и имя — как при регистрации, пароль задаёт сам сотрудник по ссылке
export class CreateStaffInviteDto {
  @IsEmail()
  readonly email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  readonly name: string;

  @IsIn(STAFF_ROLES, { message: ROLE_MESSAGE })
  readonly role: StaffRole;
}

export class FindStaffQuery {
  @IsIn(STAFF_ROLES, { message: ROLE_MESSAGE })
  readonly role: StaffRole;
}
