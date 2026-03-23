import { Alova } from '@/utils/http/alova/index';

export function callAdminTestApi() {
  return Alova.Get<InResult<string>>('/test/b', {
    meta: {
      isReturnNativeResponse: true,
    },
  });
}

export function callUserTestApi() {
  return Alova.Get<InResult<string>>('/test/c', {
    meta: {
      isReturnNativeResponse: true,
    },
  });
}
