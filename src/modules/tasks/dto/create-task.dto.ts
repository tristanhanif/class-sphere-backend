import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsEnum,
  IsDateString,
} from 'class-validator';
import { TaskSubmissionType } from '../../../common/enums/task-submission-type.enum';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  @IsNotEmpty()
  subject: string;

  @IsArray()
  @IsString({ each: true })
  classIds: string[];

  @IsDateString()
  deadline: string;

  @IsEnum(TaskSubmissionType)
  submissionType: TaskSubmissionType;
}
