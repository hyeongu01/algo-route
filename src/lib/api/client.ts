import createClient from "openapi-fetch";
import type {paths as ApiPaths} from './api.schema';
import type {paths as CmsPaths} from './cms.schema';

export const api = createClient<ApiPaths>({
    baseUrl: process.env.NEXT_PUBLIC_API_URL,
});

export const cms = createClient<CmsPaths>({
    baseUrl: process.env.NEXT_PUBLIC_CMS_URL,
});
