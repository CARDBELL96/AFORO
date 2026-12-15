import { relative } from 'node:path';

export default async function* report(source) {
  for await (const { type, data } of source) {
    if (!['test:pass', 'test:fail'].includes(type) || !data.details || data.details.type === 'suite') continue;
    const status = data.skip ? 'omitida' : data.todo ? 'pendiente' : type === 'test:pass' ? 'aprobada' : 'fallida';
    yield JSON.stringify({
      title: data.name,
      file: relative(process.cwd(), data.file ?? ''),
      status,
      ms: data.details.duration_ms,
      reason: typeof data.skip === 'string' ? data.skip : data.details.error?.code,
    }) + '\n';
  }
}
