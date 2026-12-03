function requiredUrl(env: NodeJS.ProcessEnv, name: string, protocols: string[]) {
  const value=env[name];
  try {
    const url=new URL(value ?? '');
    if (!protocols.includes(url.protocol) || !url.hostname) throw new Error();
    return value!;
  } catch {
    throw new Error(name+' debe ser una URL válida ('+protocols.join(', ')+').');
  }
}

export function readConfig(env: NodeJS.ProcessEnv=process.env) {
  const production=env.NODE_ENV==='production';
  const databaseUrl=requiredUrl(env,'DATABASE_URL',['postgres:','postgresql:']);
  if (env.REDIS_URL!==undefined) requiredUrl(env,'REDIS_URL',['redis:','rediss:']);
  const port=Number(env.PORT??4310);
  if (!/^\d+$/.test(env.PORT??'4310') || port<1 || port>65535)
    throw new Error('PORT debe ser un entero entre 1 y 65535.');
  const secret=env.AFORO_JWT_SECRET??'';
  const operatorKey=env.AFORO_OPERATOR_KEY;
  const demoAuth=env.AFORO_DEMO_AUTH==='1';
  if (Buffer.byteLength(secret)<32) throw new Error('AFORO_JWT_SECRET requiere al menos 32 bytes.');
  if (production && ((demoAuth && !operatorKey) || (operatorKey && (Buffer.byteLength(operatorKey)<24 || operatorKey===secret))))
    throw new Error('AFORO_OPERATOR_KEY requiere un secreto distinto de al menos 24 bytes en producción.');
  const host=env.AFORO_HOST??(production?'0.0.0.0':'127.0.0.1');
  if (!['127.0.0.1','0.0.0.0','::'].includes(host) || (production && host==='127.0.0.1'))
    throw new Error('AFORO_HOST debe ser una dirección de escucha válida.');
  const origins=new Set<string>();
  const allowed=(env.AFORO_CORS_ORIGINS??'').split(',').map(origin=>origin.trim()).filter(Boolean);
  const publicOrigin=env.AFORO_PUBLIC_ORIGIN??(env.RAILWAY_PUBLIC_DOMAIN?'https://'+env.RAILWAY_PUBLIC_DOMAIN:undefined);
  for (const origin of [...allowed,...(publicOrigin?[publicOrigin]:[])]) {
    try {
      const url=new URL(origin);
      if (url.origin!==origin || !['https:','http:'].includes(url.protocol) || (production && url.protocol!=='https:')) throw new Error();
    } catch { throw new Error('Configura orígenes exactos de CORS, HTTPS en producción, sin rutas ni barra final.'); }
    origins.add(origin);
  }
  if (production && !allowed.length) throw new Error('AFORO_CORS_ORIGINS requiere el origen HTTPS del frontend.');
  const identitySecret=env.AFORO_IDENTITY_SECRET;
  if (env.AFORO_IDENTITY_ENABLED==='1' && !identitySecret)
    throw new Error('Identity requiere AFORO_IDENTITY_SECRET cuando AFORO_IDENTITY_ENABLED=1.');
  const webOrigin=env.AFORO_WEB_ORIGIN;
  const resendKey=env.RESEND_API_KEY;
  const sender=env.AFORO_MAIL_FROM;
  const outbox=env.AFORO_MAIL_OUTBOX;
  if (identitySecret) {
    if (Buffer.byteLength(identitySecret)<32 || identitySecret===secret || identitySecret===operatorKey)
      throw new Error('AFORO_IDENTITY_SECRET requiere un secreto distinto de al menos 32 bytes.');
    let origin: URL;
    try { origin=new URL(webOrigin??''); } catch { throw new Error('Configura AFORO_WEB_ORIGIN.'); }
    if (origin.origin!==webOrigin || (origin.protocol!=='https:' &&
      (production || origin.protocol!=='http:' || !['127.0.0.1','localhost'].includes(origin.hostname))))
      throw new Error('AFORO_WEB_ORIGIN requiere un origen exacto HTTPS o local para desarrollo.');
    if (production && !allowed.includes(origin.origin)) throw new Error('Autoriza AFORO_WEB_ORIGIN en CORS.');
    if ((outbox && (production || resendKey || sender)) || (!outbox && (!resendKey || !sender)))
      throw new Error('Configura Resend o un buzón de archivo exclusivo para desarrollo.');
    origins.add(origin.origin);
  }
  const studioOrigin=env.AFORO_STUDIO_ORIGIN;
  if(studioOrigin && !origins.has(studioOrigin))throw new Error('Autoriza AFORO_STUDIO_ORIGIN en CORS.');
  const account=identitySecret && webOrigin ? { secret:identitySecret, webOrigin,studioOrigin,resendKey,sender,outbox } : undefined;
  const mercadoMode=env.AFORO_MERCADO_PAGO_TEST;
  if(mercadoMode!==undefined && !['0','1'].includes(mercadoMode))throw new Error('AFORO_MERCADO_PAGO_TEST admite 0 o 1.');
  const unverifiedBuyersMode=env.AFORO_ALLOW_UNVERIFIED_BUYERS;
  if(unverifiedBuyersMode!==undefined && !['0','1'].includes(unverifiedBuyersMode))
    throw new Error('AFORO_ALLOW_UNVERIFIED_BUYERS admite 0 o 1.');
  const allowUnverifiedBuyers=unverifiedBuyersMode==='1';
  const token=env.MERCADO_PAGO_TEST_ACCESS_TOKEN??'';
  const sellerId=env.MERCADO_PAGO_TEST_SELLER_ID??'';
  const webhookSecret=env.MERCADO_PAGO_WEBHOOK_SECRET??'';
  if(mercadoMode==='1' && (!account || !webOrigin?.startsWith('https://') ||
    !/^(TEST|APP_USR)-[A-Za-z0-9-]{20,}$/.test(token) || !/^[1-9][0-9]{5,19}$/.test(sellerId) ||
    !/^[A-Za-z0-9_-]{16,256}$/.test(webhookSecret)))throw new Error('Mercado Pago requiere credenciales de prueba, vendedor, firma y origen HTTPS de Web.');
  const mercadoPago=mercadoMode==='1' && webOrigin ? {token,sellerId,webhookSecret,webOrigin} : undefined;
  return { production,databaseUrl,port,host,secret,operatorKey,origins,demoAuth,account,mercadoPago,allowUnverifiedBuyers };
}
