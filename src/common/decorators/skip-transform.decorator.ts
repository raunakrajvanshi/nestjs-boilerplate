import { SetMetadata } from '@nestjs/common';

export const SKIP_TRANSFORM_KEY = 'skipTransform';

/**
 * Opt a route out of the global TransformInterceptor.
 *
 * Use this for endpoints that return raw streams, file downloads, or any
 * response that must NOT be wrapped in { data: ... }.
 *
 * Usage: @SkipTransform()
 */
export const SkipTransform = () => SetMetadata(SKIP_TRANSFORM_KEY, true);
