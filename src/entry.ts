import { runOperation, validateRequest, type Request } from './app';
import { writeDataJSON, writeProjectJSON } from './files';

let request: Request | undefined;
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => {
  if (request?.project_root) {
    const result = { status: 'interrupted', message: '操作已取消，抖音窗口仍保留，请自行检查', updated_at: new Date().toISOString() };
    try {
      writeProjectJSON(request.project_root, 'production/douyin/latest.json', result);
      if (process.argv[2] === 'prepare') writeProjectJSON(request.project_root, 'production/douyin/state.json', result);
    } catch {}
  } else if (request?.data_dir && process.argv[2] === 'prepare') {
    const result = { status: 'interrupted', message: '操作已取消，抖音窗口仍保留，请自行检查', mode: 'projectless', operation: 'prepare', updated_at: new Date().toISOString() };
    try { writeDataJSON(request.data_dir, 'standalone-state.json', result); } catch {}
  }
  process.exit(130);
});

async function main(): Promise<void> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 262_144) throw Error('插件输入过大');
    chunks.push(Buffer.from(chunk));
  }
  request = validateRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  const result = await runOperation(process.argv[2] ?? '', request, (fraction, message) => {
    process.stdout.write(`onset-progress ${fraction.toFixed(2)} ${message.replace(/[\r\n]/g, ' ')}\n`);
  });
  // 说明照实给片场：设置里点的账号操作没有插件页面，结果就看这一行。
  process.stdout.write(`${result.message.replace(/[\r\n]/g, ' ')}\n`);
  process.stdout.write(`onset-result ${JSON.stringify(result)}\n`);
}
main().catch(err => { process.stderr.write(`${err instanceof Error ? err.message : '操作失败'}\n`); process.exitCode = 1; });
