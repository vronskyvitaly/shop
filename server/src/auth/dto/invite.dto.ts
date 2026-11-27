import { IsString, MaxLength, MinLength } from 'class-validator';

// Сотрудник по ссылке-приглашению задаёт себе пароль — те же правила, что при регистрации
export class AcceptInviteDto {
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  readonly password: string;
}
