import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

export interface Response<T> {
  statusCode: number;
  message: string;
  data: T;
}

@Injectable()
export class TransformResponseInterceptor<T>
  implements NestInterceptor<T, Response<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Response<T>> {
    return next.handle().pipe(
      map((data) => {
        const response = context.switchToHttp().getResponse() as {
          headersSent: boolean;
          statusCode: number;
        };

        // Response yang sudah dikirim langsung oleh handler (mis. download file
        // via @Res()) tidak boleh dibungkus ulang agar tidak double-send.
        if (response.headersSent) {
          return data;
        }

        const statusCode = response.statusCode;

        if (data && typeof data === 'object' && 'message' in data && 'data' in data) {
          return data;
        }

        return {
          statusCode,
          message: 'Success',
          data,
        };
      }),
    );
  }
}
