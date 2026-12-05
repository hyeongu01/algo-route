// OpenAPI 스펙(URL)을 읽어 타입 파일을 생성합니다.
// 사용: node --env-file=.env.local scripts/gen-openapi.mjs [api] [cms]  (인자 없으면 전부)
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import openapiTS, { astToString } from "openapi-typescript";

const TARGETS = {
  api: { env: "API_OPENAPI_URL", out: "src/lib/api/api.schema.d.ts" },
  cms: { env: "CMS_OPENAPI_URL", out: "src/lib/api/cms.schema.d.ts" },
};

const names = process.argv.slice(2);
const selected = names.length ? names : Object.keys(TARGETS);

for (const name of selected) {
  const target = TARGETS[name];
  if (!target) {
    console.error(`알 수 없는 대상: ${name} (가능: ${Object.keys(TARGETS).join(", ")})`);
    process.exit(1);
  }

  const url = process.env[target.env];
  if (!url) {
    console.error(`${target.env} 가 설정되지 않았습니다. .env.local 을 확인하세요.`);
    process.exit(1);
  }

  console.log(`[${name}] ${url} → ${target.out}`);
  const ast = await openapiTS(new URL(url));
  await mkdir(path.dirname(target.out), { recursive: true });
  await writeFile(target.out, astToString(ast));
}
