import { definePlugin } from '@comobytes/agent-crew-sdk';

export default definePlugin({
  setup(ctx) {
    // GET /api/p/hello/greeting
    ctx.router.get('/greeting', () => ({
      message: `${ctx.settings.get().greeting ?? 'Hello'} from the hello plugin!`,
      hasKey: Boolean(ctx.settings.get().apiKey),
    }));

    // POST /api/p/hello/ping → every open window's tab receives `pong`
    ctx.router.post('/ping', () => {
      ctx.emit('pong', { at: Date.now() });
      return { ok: true };
    });

    // Tell every open tab when a run changes status.
    ctx.runs.onStatus((e) => ctx.emit('run', { title: e.run.title, from: e.from, to: e.to }));

    // A function agents can call once the user allows an agent to in Settings → Plugins.
    ctx.agentTools.add({
      name: 'shout',
      description: 'Upper-cases a sentence. Only here to show how agent tools are declared.',
      input: { text: { type: 'string', description: 'What to shout' } },
      handler: (args) => String(args.text).toUpperCase(),
    });

    ctx.log.info('ready');
    return () => ctx.log.info('stopped');
  },
});
