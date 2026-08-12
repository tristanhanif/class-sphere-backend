import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsEnum,
  Min,
  Max,
} from 'class-validator';
import { SubmissionStatus } from '../../../common/enums/submission-status.enum';

export class GradeSubmissionDto {
  @IsNumber()
  @Min(0)
  @Max(100)
  grade: number;

  @IsEnum(SubmissionStatus)
  status: SubmissionStatus;

  @IsOptional()
  @IsString()
  feedback?: string;
}
