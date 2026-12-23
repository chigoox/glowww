import { Button, Divider } from 'antd';
import { GoogleOutlined } from '@ant-design/icons';
import { signInWithGoogle } from '@/lib/auth';

export default function WithGoogle({ enter, way }) {
  return (
    <div className="flex flex-col gap-4">
      <Button size="large" block icon={<GoogleOutlined />} className="h-11!" loading={way === 'google'} disabled={way === 'form'} onClick={() => enter('google', async () => { await signInWithGoogle(); })}>
        Continue with Google
      </Button>
      <Divider plain className="m-0!">or</Divider>
    </div>
  );
}
