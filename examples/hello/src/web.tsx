import { useEffect, useState } from 'react';
import { Button, Card, Typography } from 'antd';
import { defineWebPlugin, type WebPluginContext } from '@comobytes/agent-crew-sdk/web';

type Greeting = { message: string; hasKey: boolean };

const Tab = ({ ctx }: { ctx: WebPluginContext }) => {
  const [greeting, setGreeting] = useState<Greeting | null>(null);
  const [error, setError] = useState('');
  const [pongs, setPongs] = useState<number[]>([]);
  const [lastRun, setLastRun] = useState('');

  useEffect(() => {
    ctx.api<Greeting>('/greeting').then(setGreeting).catch((e: Error) => setError(e.message));
    const offPong = ctx.on('pong', (data) => setPongs((p) => [(data as { at: number }).at, ...p].slice(0, 5)));
    const offRun = ctx.on('run', (d) => setLastRun(`${(d as { title: string }).title}: ${(d as { from?: string }).from ?? 'new'} → ${(d as { to: string }).to}`));
    return () => { offPong(); offRun(); };
  }, [ctx]);

  const ping = () => { ctx.api('/ping', {}).catch((e: Error) => setError(e.message)); };

  return (
    <Card
      size="small"
      title="Hello plugin"
    >
      <Typography.Paragraph>{error || greeting?.message || 'Loading…'}</Typography.Paragraph>
      {greeting && <Typography.Paragraph type="secondary">API key is {greeting.hasKey ? 'set' : 'not set'} (the browser only ever sees that).</Typography.Paragraph>}
      {lastRun && <Typography.Paragraph type="secondary">Last run update: {lastRun}</Typography.Paragraph>}
      <Button
        type="primary"
        onClick={ping}
      >Ping the server</Button>
      {pongs.map((at) => <Typography.Paragraph key={at}>pong at {new Date(at).toLocaleTimeString()}</Typography.Paragraph>)}
    </Card>
  );
};

export default defineWebPlugin({ Tab });
